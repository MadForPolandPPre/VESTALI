import type {
  DiscoverableRequest,
  VolunteerProfile,
} from "./types";

// Reference city coordinates fallback (supports Italy + international hubs; browser geolocation overrides)
const CITY_CENTROIDS: Record<string, { lat: number; lng: number }> = {
  roma: { lat: 41.9028, lng: 12.4964 },
  milano: { lat: 45.4642, lng: 9.19 },
  napoli: { lat: 40.8518, lng: 14.2681 },
  torino: { lat: 45.0703, lng: 7.6869 },
  firenze: { lat: 43.7696, lng: 11.2558 },
  bologna: { lat: 44.4949, lng: 11.3426 },
  palermo: { lat: 38.1157, lng: 13.3615 },
  genova: { lat: 44.4056, lng: 8.9463 },
  bari: { lat: 41.1171, lng: 16.8719 },
  venezia: { lat: 45.4408, lng: 12.3155 },
  london: { lat: 51.5072, lng: -0.1276 },
  paris: { lat: 48.8566, lng: 2.3522 },
  berlin: { lat: 52.52, lng: 13.405 },
  madrid: { lat: 40.4168, lng: -3.7038 },
  "new york": { lat: 40.7128, lng: -74.006 },
};

export function resolveApproxCoordinates(
  city?: string | null,
  explicitLat?: number | null,
  explicitLng?: number | null
): { lat: number; lng: number } | null {
  if (typeof explicitLat === "number" && typeof explicitLng === "number") {
    return { lat: explicitLat, lng: explicitLng };
  }
  if (!city) return null;
  const normalized = city.trim().toLowerCase();
  return CITY_CENTROIDS[normalized] ?? null;
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

function getDayAndSlot(isoDate: string, timezone: string): { day: string; slot: string } {
  try {
    const date = new Date(isoDate);
    const weekday = new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      timeZone: timezone || "Europe/Rome",
    })
      .format(date)
      .toLowerCase()
      .slice(0, 3);
    const hourStr = new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: timezone || "Europe/Rome",
    }).format(date);
    const hour = Number(hourStr);
    const slot = hour < 13 ? "morning" : hour < 18 ? "afternoon" : "evening";
    return { day: weekday, slot };
  } catch {
    return { day: "mon", slot: "morning" };
  }
}

export interface MatchEvaluation {
  eligible: boolean;
  score: number;
  distanceKm: number | null;
  reasons: string[];
}

export function evaluateRequestForVolunteer(
  request: DiscoverableRequest,
  volunteer: VolunteerProfile | null,
  referenceCenter: { lat: number; lng: number; city?: string | null; radiusKm: number }
): MatchEvaluation {
  const reqCoords = resolveApproxCoordinates(
    request.city,
    request.approx_lat,
    request.approx_lng
  );
  const distanceKm =
    reqCoords && referenceCenter
      ? haversineKm(referenceCenter.lat, referenceCenter.lng, reqCoords.lat, reqCoords.lng)
      : null;

  // If user is not configured as a volunteer, evaluate purely by discovery radius & scope
  if (!volunteer || !volunteer.is_active) {
    if (request.visibility_scope === "remote" || request.visibility_scope === "international") {
      return { eligible: true, score: 50, distanceKm, reasons: ["Richiesta a distanza"] };
    }
    if (request.visibility_scope === "intercity") {
      return { eligible: true, score: 55, distanceKm, reasons: ["Visibilità tra città"] };
    }
    if (distanceKm !== null && distanceKm <= referenceCenter.radiusKm) {
      return {
        eligible: true,
        score: 70,
        distanceKm,
        reasons: [`Entro ${referenceCenter.radiusKm} km`],
      };
    }
    const sameCity =
      referenceCenter.city &&
      request.city.trim().toLowerCase() === referenceCenter.city.trim().toLowerCase();
    return {
      eligible: Boolean(sameCity),
      score: sameCity ? 65 : 0,
      distanceKm,
      reasons: sameCity ? ["Nella tua città"] : [],
    };
  }

  // 1. Category check
  if (!volunteer.categories.includes(request.category)) {
    return { eligible: false, score: 0, distanceKm, reasons: [] };
  }

  // 2. Explicit exclusion check (hard filter)
  const reqTags = request.required_tags ?? [];
  const hasConflict = reqTags.some((tag) => volunteer.exclusions.includes(tag));
  if (hasConflict) {
    return { eligible: false, score: 0, distanceKm, reasons: [] };
  }

  const { day, slot } = getDayAndSlot(request.scheduled_for, request.timezone);
  if (volunteer.exclusions.includes("no_night") && slot === "evening") {
    return { eligible: false, score: 0, distanceKm, reasons: [] };
  }
  if (
    volunteer.exclusions.includes("remote_only") &&
    request.visibility_scope !== "remote" &&
    request.visibility_scope !== "international"
  ) {
    return { eligible: false, score: 0, distanceKm, reasons: [] };
  }

  // 3. Scope & geographical compatibility
  let score = 40;
  const reasons: string[] = ["Categoria compatibile"];

  if (request.visibility_scope === "remote") {
    if (!volunteer.allow_remote) return { eligible: false, score: 0, distanceKm, reasons: [] };
    score += 25;
    reasons.push("Supporto a distanza attivo");
  } else if (request.visibility_scope === "international") {
    if (!volunteer.allow_international_remote) {
      return { eligible: false, score: 0, distanceKm, reasons: [] };
    }
    score += 25;
    reasons.push("Supporto internazionale attivo");
  } else if (request.visibility_scope === "intercity") {
    const withinLocal = distanceKm !== null && distanceKm <= volunteer.max_radius_km;
    if (!withinLocal && !volunteer.allow_intercity) {
      return { eligible: false, score: 0, distanceKm, reasons: [] };
    }
    score += withinLocal ? 30 : 20;
    reasons.push(withinLocal ? "Nel tuo raggio" : "Disponibile tra città");
  } else {
    // local
    const maxKm = Math.min(referenceCenter.radiusKm, volunteer.max_radius_km);
    const sameCity =
      (volunteer.preferred_city ?? referenceCenter.city ?? "").trim().toLowerCase() ===
      request.city.trim().toLowerCase();
    if (distanceKm !== null) {
      if (distanceKm > maxKm && !sameCity) {
        return { eligible: false, score: 0, distanceKm, reasons: [] };
      }
      score += Math.max(5, Math.round(35 - (distanceKm / Math.max(maxKm, 1)) * 20));
      reasons.push(`A circa ${distanceKm} km`);
    } else if (!sameCity) {
      return { eligible: false, score: 0, distanceKm, reasons: [] };
    } else {
      score += 25;
      reasons.push("Nella tua città");
    }
  }

  // 4. Availability bonus
  if (volunteer.preferred_days.length === 0 || volunteer.preferred_days.includes(day)) {
    score += 10;
  }
  if (
    volunteer.preferred_time_slots.length === 0 ||
    volunteer.preferred_time_slots.includes(slot)
  ) {
    score += 10;
    reasons.push("Orario compatibile");
  }

  // 5. Urgency boost
  if (request.urgency === "immediate") score += 10;
  if (request.urgency === "soon") score += 5;

  return { eligible: true, score, distanceKm, reasons };
}
