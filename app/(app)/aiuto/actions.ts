"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { resolveApproxCoordinates } from "./lib/matching";
import { CURRENT_TERMS_VERSION } from "./lib/terms";

export async function acceptTermsAndConditions(version: string) {
  if (version !== CURRENT_TERMS_VERSION) {
    return { error: "Versione dei Termini e Condizioni non aggiornata. Ricarica la pagina." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Devi accedere per accettare i Termini e Condizioni." };

  const { error } = await supabase
    .from("profiles")
    .update({
      terms_accepted_version: CURRENT_TERMS_VERSION,
      terms_accepted_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (error) {
    return { error: "Impossibile registrare l'accettazione dei Termini. Riprova." };
  }

  revalidatePath("/aiuto");
  return { ok: true };
}

const createRequestSchema = z.object({
  title: z.string().trim().min(4, "Inserisci un titolo di almeno 4 caratteri.").max(140),
  description: z.string().trim().min(10, "Descrivi meglio di cosa hai bisogno (minimo 10 caratteri).").max(2000),
  category: z.enum(["everyday", "companionship", "health_support"]),
  required_tags: z.array(z.string()).default([]),
  urgency: z.enum(["immediate", "soon", "scheduled"]),
  schedule_mode: z.enum(["immediate", "scheduled"]),
  scheduled_for: z.string().min(1, "Indica data e ora."),
  expires_hours: z.coerce.number().int().min(1).max(720).default(48),
  visibility_scope: z.enum(["local", "intercity", "remote", "international"]),
  city: z.string().trim().min(2, "Indica la città.").max(100),
  country_code: z.string().trim().length(2).default("IT"),
  timezone: z.string().trim().min(3).default("Europe/Rome"),
  approximate_area: z.string().trim().min(2, "Indica la zona o il quartiere.").max(120),
  private_address: z.string().trim().max(200).optional(),
  approx_lat: z.coerce.number().optional(),
  approx_lng: z.coerce.number().optional(),
  additional_notes: z.string().trim().max(1000).optional(),
  allow_multiple_volunteers: z.boolean().default(false),
  accept_terms: z.boolean().optional(),
});

export async function createAssistanceRequest(rawInput: unknown) {
  const parsed = createRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Dati non validi." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Devi accedere per creare una richiesta." };

  const data = parsed.data;

  const { data: userProfile } = await supabase
    .from("profiles")
    .select("terms_accepted_version")
    .eq("id", user.id)
    .single();

  const alreadyAccepted = userProfile?.terms_accepted_version === CURRENT_TERMS_VERSION;
  if (!alreadyAccepted && !data.accept_terms) {
    return { error: "Devi accettare i Termini e Condizioni prima di pubblicare una richiesta." };
  }

  if (!alreadyAccepted && data.accept_terms) {
    const { error: termsError } = await supabase
      .from("profiles")
      .update({
        terms_accepted_version: CURRENT_TERMS_VERSION,
        terms_accepted_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    if (termsError) {
      return { error: "Impossibile registrare l'accettazione dei Termini. Riprova." };
    }
  }

  const scheduledDate =
    data.schedule_mode === "immediate" ? new Date() : new Date(data.scheduled_for);
  if (Number.isNaN(scheduledDate.getTime())) {
    return { error: "Data o ora non valida." };
  }

  const expiresAt = new Date(
    Math.max(Date.now(), scheduledDate.getTime()) + data.expires_hours * 3600 * 1000
  );

  const coords = resolveApproxCoordinates(data.city, data.approx_lat, data.approx_lng);

  const { error } = await supabase.from("assistance_requests").insert({
    requester_id: user.id,
    title: data.title,
    description: data.description,
    category: data.category,
    required_tags: data.required_tags,
    urgency: data.urgency,
    schedule_mode: data.schedule_mode,
    scheduled_for: scheduledDate.toISOString(),
    expires_at: expiresAt.toISOString(),
    visibility_scope: data.visibility_scope,
    city: data.city,
    country_code: data.country_code.toUpperCase(),
    timezone: data.timezone,
    approximate_area: data.approximate_area,
    private_address: data.private_address || null,
    approx_lat: coords?.lat ?? null,
    approx_lng: coords?.lng ?? null,
    additional_notes: data.additional_notes || null,
    allow_multiple_volunteers: data.allow_multiple_volunteers,
  });

  if (error) return { error: "Impossibile pubblicare la richiesta. Riprova." };

  revalidatePath("/aiuto");
  return { ok: true };
}

const updateRequestSchema = z.object({
  request_id: z.string().uuid(),
  title: z.string().trim().min(4).max(140),
  description: z.string().trim().min(10).max(2000),
  approximate_area: z.string().trim().min(2).max(120),
  additional_notes: z.string().trim().max(1000).optional(),
});

export async function updateOpenRequest(rawInput: unknown) {
  const parsed = updateRequestSchema.safeParse(rawInput);
  if (!parsed.success) return { error: "Campi non validi." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Non autenticato." };

  const { error } = await supabase
    .from("assistance_requests")
    .update({
      title: parsed.data.title,
      description: parsed.data.description,
      approximate_area: parsed.data.approximate_area,
      additional_notes: parsed.data.additional_notes || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.request_id)
    .eq("requester_id", user.id)
    .in("status", ["open", "offer_received"]);

  if (error) return { error: "Puoi modificare solo le tue richieste ancora aperte." };
  revalidatePath("/aiuto");
  return { ok: true };
}

export async function transitionRequestStatus(
  requestId: string,
  nextStatus: "in_progress" | "completed" | "cancelled"
) {
  const idParsed = z.string().uuid().safeParse(requestId);
  if (!idParsed.success) return { error: "Richiesta non valida." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Non autenticato." };

  const { data: req } = await supabase
    .from("assistance_requests")
    .select("id, requester_id, title, status")
    .eq("id", requestId)
    .single();

  if (!req || req.requester_id !== user.id) {
    return { error: "Non sei autorizzato a modificare questa richiesta." };
  }

  const { error } = await supabase
    .from("assistance_requests")
    .update({ status: nextStatus, updated_at: new Date().toISOString() })
    .eq("id", requestId)
    .eq("requester_id", user.id);

  if (error) return { error: "Aggiornamento non riuscito." };

  if (nextStatus === "completed") {
    await supabase
      .from("volunteer_offers")
      .update({ status: "completed", updated_at: new Date().toISOString() })
      .eq("request_id", requestId)
      .eq("status", "accepted");
  }

  const { data: offers } = await supabase
    .from("volunteer_offers")
    .select("volunteer_id")
    .eq("request_id", requestId)
    .in("status", ["accepted", "completed", "pending"]);

  if (offers && offers.length > 0) {
    await supabase.from("notifications").insert(
      offers.map((o) => ({
        user_id: o.volunteer_id,
        kind: "status_changed",
        title: "Aggiornamento richiesta",
        body: `La richiesta "${req.title}" è ora nello stato: ${nextStatus}.`,
        request_id: requestId,
      }))
    );
  }

  revalidatePath("/aiuto");
  return { ok: true };
}

const volunteerConfigSchema = z.object({
  is_active: z.boolean(),
  is_paused: z.boolean().default(false),
  categories: z.array(z.enum(["everyday", "companionship", "health_support"])).default([]),
  exclusions: z.array(z.string()).default([]),
  exclusion_notes: z.string().trim().max(500).optional(),
  preferred_city: z.string().trim().max(100).optional(),
  preferred_country: z.string().trim().length(2).default("IT"),
  preferred_lat: z.coerce.number().optional(),
  preferred_lng: z.coerce.number().optional(),
  max_radius_km: z.coerce.number().int().min(1).max(500).default(10),
  allow_intercity: z.boolean().default(false),
  allow_remote: z.boolean().default(true),
  allow_international_remote: z.boolean().default(false),
  preferred_days: z.array(z.enum(["mon", "tue", "wed", "thu", "fri", "sat", "sun"])).default([]),
  preferred_time_slots: z.array(z.enum(["morning", "afternoon", "evening"])).default([]),
  availability_notes: z.string().trim().max(500).optional(),
  accept_terms: z.boolean().optional(),
});

export async function saveVolunteerProfile(rawInput: unknown) {
  const parsed = volunteerConfigSchema.safeParse(rawInput);
  if (!parsed.success) return { error: "Configurazione volontario non valida." };

  const data = parsed.data;
  if (data.is_active && data.categories.length === 0) {
    return { error: "Seleziona almeno un tipo di aiuto che sei disponibile a offrire." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Non autenticato." };

  if (data.is_active) {
    const { data: userProfile } = await supabase
      .from("profiles")
      .select("terms_accepted_version")
      .eq("id", user.id)
      .single();

    const alreadyAccepted = userProfile?.terms_accepted_version === CURRENT_TERMS_VERSION;
    if (!alreadyAccepted && !data.accept_terms) {
      return { error: "Devi accettare i Termini e Condizioni per attivare il profilo volontario." };
    }

    if (!alreadyAccepted && data.accept_terms) {
      const { error: termsError } = await supabase
        .from("profiles")
        .update({
          terms_accepted_version: CURRENT_TERMS_VERSION,
          terms_accepted_at: new Date().toISOString(),
        })
        .eq("id", user.id);

      if (termsError) {
        return { error: "Impossibile registrare l'accettazione dei Termini. Riprova." };
      }
    }
  }

  const coords = resolveApproxCoordinates(
    data.preferred_city,
    data.preferred_lat,
    data.preferred_lng
  );

  const { error } = await supabase.from("volunteer_profiles").upsert({
    user_id: user.id,
    is_active: data.is_active,
    is_paused: data.is_paused,
    categories: data.categories,
    exclusions: data.exclusions,
    exclusion_notes: data.exclusion_notes || null,
    preferred_city: data.preferred_city || null,
    preferred_country: data.preferred_country.toUpperCase(),
    preferred_lat: coords?.lat ?? null,
    preferred_lng: coords?.lng ?? null,
    max_radius_km: data.max_radius_km,
    allow_intercity: data.allow_intercity,
    allow_remote: data.allow_remote,
    allow_international_remote: data.allow_international_remote,
    preferred_days: data.preferred_days,
    preferred_time_slots: data.preferred_time_slots,
    availability_notes: data.availability_notes || null,
    updated_at: new Date().toISOString(),
  });

  if (error) return { error: "Salvataggio preferenze non riuscito." };
  revalidatePath("/aiuto");
  return { ok: true };
}

export async function submitVolunteerOffer(requestId: string, message: string) {
  const parsed = z
    .object({
      requestId: z.string().uuid(),
      message: z.string().trim().min(5, "Scrivi un breve messaggio di presentazione.").max(1000),
    })
    .safeParse({ requestId, message });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Offerta non valida." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Non autenticato." };

  await supabase.rpc("sync_expired_requests");

  const { data: req } = await supabase
    .from("assistance_requests")
    .select("id, requester_id, title, status, expires_at, scheduled_for, allow_multiple_volunteers")
    .eq("id", requestId)
    .single();

  if (!req) return { error: "Richiesta non trovata." };
  if (req.requester_id === user.id) return { error: "Non puoi offrirti per una tua richiesta." };
  if (new Date(req.expires_at) <= new Date() || !["open", "offer_received"].includes(req.status)) {
    return { error: "Questa richiesta non accetta più offerte." };
  }

  // Prevent conflicting overlapping commitments (within +/- 2 hours of an already accepted request)
  const targetTime = new Date(req.scheduled_for).getTime();
  const { data: acceptedOffers } = await supabase
    .from("volunteer_offers")
    .select("request_id, assistance_requests(scheduled_for)")
    .eq("volunteer_id", user.id)
    .eq("status", "accepted");

  const hasTimeConflict = (acceptedOffers ?? []).some((row) => {
    const linked = Array.isArray(row.assistance_requests)
      ? row.assistance_requests[0]
      : row.assistance_requests;
    if (!linked?.scheduled_for) return false;
    return Math.abs(new Date(linked.scheduled_for).getTime() - targetTime) < 2 * 3600 * 1000;
  });

  if (hasTimeConflict) {
    return {
      error: "Hai già un impegno confermato nello stesso orario (entro 2 ore). Evita sovrapposizioni.",
    };
  }

  const { data: offer, error: offerError } = await supabase
    .from("volunteer_offers")
    .insert({
      request_id: requestId,
      volunteer_id: user.id,
      message: parsed.data.message,
      status: "pending",
    })
    .select("id")
    .single();

  if (offerError || !offer) {
    return { error: "Hai già inviato un'offerta o non puoi candidarti a questa richiesta." };
  }

  // Ensure a conversation thread exists immediately upon offer submission
  const { data: conv } = await supabase
    .from("conversations")
    .insert({
      request_id: requestId,
      offer_id: offer.id,
      requester_id: req.requester_id,
      volunteer_id: user.id,
    })
    .select("id")
    .single();

  if (conv) {
    await supabase.from("messages").insert({
      conversation_id: conv.id,
      sender_id: user.id,
      body: parsed.data.message,
    });
  }

  if (req.status === "open") {
    await supabase
      .from("assistance_requests")
      .update({ status: "offer_received", updated_at: new Date().toISOString() })
      .eq("id", requestId);
  }

  await supabase.from("notifications").insert({
    user_id: req.requester_id,
    kind: "offer_received",
    title: "Nuova offerta di aiuto",
    body: `Un volontario si è offerto per "${req.title}".`,
    request_id: requestId,
    conversation_id: conv?.id ?? null,
  });

  revalidatePath("/aiuto");
  return { ok: true };
}

export async function respondToOffer(
  offerId: string,
  decision: "accepted" | "declined" | "withdrawn"
) {
  const idParsed = z.string().uuid().safeParse(offerId);
  if (!idParsed.success) return { error: "Offerta non valida." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Non autenticato." };

  const { data: offer } = await supabase
    .from("volunteer_offers")
    .select("id, request_id, volunteer_id, status")
    .eq("id", offerId)
    .single();
  if (!offer) return { error: "Offerta non trovata." };

  const { data: req } = await supabase
    .from("assistance_requests")
    .select("id, requester_id, title, status, expires_at, allow_multiple_volunteers")
    .eq("id", offer.request_id)
    .single();
  if (!req) return { error: "Richiesta non trovata." };

  if (decision === "withdrawn") {
    if (offer.volunteer_id !== user.id) return { error: "Non autorizzato." };
    await supabase
      .from("volunteer_offers")
      .update({ status: "withdrawn", updated_at: new Date().toISOString() })
      .eq("id", offerId);
    revalidatePath("/aiuto");
    return { ok: true };
  }

  // Only requester can accept or decline
  if (req.requester_id !== user.id) return { error: "Solo chi ha creato la richiesta può decidere." };

  if (decision === "accepted") {
    if (new Date(req.expires_at) <= new Date()) {
      return { error: "La richiesta è scaduta e non può più essere accettata." };
    }
    if (!req.allow_multiple_volunteers && ["accepted", "in_progress", "completed"].includes(req.status)) {
      return { error: "Hai già accettato un volontario per questa richiesta." };
    }

    await supabase
      .from("volunteer_offers")
      .update({ status: "accepted", updated_at: new Date().toISOString() })
      .eq("id", offerId);

    await supabase
      .from("assistance_requests")
      .update({ status: "accepted", updated_at: new Date().toISOString() })
      .eq("id", req.id);

    // Decline competing pending offers if single-volunteer request
    if (!req.allow_multiple_volunteers) {
      await supabase
        .from("volunteer_offers")
        .update({ status: "declined", updated_at: new Date().toISOString() })
        .eq("request_id", req.id)
        .eq("status", "pending")
        .neq("id", offerId);
    }

    await supabase.from("notifications").insert({
      user_id: offer.volunteer_id,
      kind: "offer_accepted",
      title: "Offerta accettata",
      body: `La tua disponibilità per "${req.title}" è stata accettata!`,
      request_id: req.id,
    });
  } else {
    await supabase
      .from("volunteer_offers")
      .update({ status: "declined", updated_at: new Date().toISOString() })
      .eq("id", offerId);

    await supabase.from("notifications").insert({
      user_id: offer.volunteer_id,
      kind: "offer_declined",
      title: "Offerta non selezionata",
      body: `La richiesta "${req.title}" ha preso un'altra direzione.`,
      request_id: req.id,
    });
  }

  revalidatePath("/aiuto");
  return { ok: true };
}

export async function sendChatMessage(conversationId: string, body: string) {
  const parsed = z
    .object({
      conversationId: z.string().uuid(),
      body: z.string().trim().min(1, "Scrivi un messaggio.").max(2000),
    })
    .safeParse({ conversationId, body });
  if (!parsed.success) return { error: "Messaggio non valido." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Non autenticato." };

  const { data: conv } = await supabase
    .from("conversations")
    .select("id, request_id, requester_id, volunteer_id")
    .eq("id", conversationId)
    .single();

  if (!conv || ![conv.requester_id, conv.volunteer_id].includes(user.id)) {
    return { error: "Conversazione non accessibile." };
  }

  const recipientId = conv.requester_id === user.id ? conv.volunteer_id : conv.requester_id;

  const { error } = await supabase.from("messages").insert({
    conversation_id: conversationId,
    sender_id: user.id,
    body: parsed.data.body,
  });

  if (error) return { error: "Invio messaggio non riuscito (utente bloccato o errore di rete)." };

  await supabase
    .from("conversations")
    .update({ last_message_at: new Date().toISOString() })
    .eq("id", conversationId);

  await supabase.from("notifications").insert({
    user_id: recipientId,
    kind: "new_message",
    title: "Nuovo messaggio",
    body: parsed.data.body.slice(0, 90),
    request_id: conv.request_id,
    conversation_id: conversationId,
  });

  revalidatePath("/aiuto");
  return { ok: true };
}

export async function dismissNotification(notificationId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Non autenticato." };

  await supabase
    .from("notifications")
    .update({ is_read: true, dismissed_at: new Date().toISOString() })
    .eq("id", notificationId)
    .eq("user_id", user.id);

  revalidatePath("/aiuto");
  return { ok: true };
}

export async function blockCommunityUser(targetUserId: string, reason?: string) {
  const parsed = z.string().uuid().safeParse(targetUserId);
  if (!parsed.success) return { error: "Utente non valido." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.id === targetUserId) return { error: "Operazione non consentita." };

  const { error } = await supabase.from("user_blocks").upsert({
    blocker_id: user.id,
    blocked_id: targetUserId,
    reason: reason?.trim().slice(0, 300) || null,
  });

  if (error) return { error: "Impossibile bloccare l'utente." };
  revalidatePath("/aiuto");
  return { ok: true };
}

export async function unblockCommunityUser(targetUserId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Non autenticato." };

  await supabase
    .from("user_blocks")
    .delete()
    .eq("blocker_id", user.id)
    .eq("blocked_id", targetUserId);

  revalidatePath("/aiuto");
  return { ok: true };
}

export async function submitModerationReport(rawInput: unknown) {
  const parsed = z
    .object({
      target_type: z.enum(["user", "request", "conversation"]),
      target_user_id: z.string().uuid().optional(),
      target_request_id: z.string().uuid().optional(),
      target_conversation_id: z.string().uuid().optional(),
      reason: z.enum([
        "inappropriate_behavior",
        "harassment",
        "fraudulent_activity",
        "unsafe_conduct",
        "misleading_request",
        "medical_boundary_violation",
        "other",
      ]),
      details: z.string().trim().min(10, "Descrivi brevemente il problema (minimo 10 caratteri).").max(2000),
    })
    .safeParse(rawInput);

  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Segnalazione non valida." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Non autenticato." };

  const { error } = await supabase.from("moderation_reports").insert({
    reporter_id: user.id,
    ...parsed.data,
  });

  if (error) return { error: "Invio segnalazione non riuscito." };
  revalidatePath("/aiuto");
  return { ok: true };
}

export async function resolveModerationReport(
  reportId: string,
  action: "resolve_hide_request" | "resolve_suspend_user" | "dismiss",
  notes: string
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Non autenticato." };

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_moderator")
    .eq("id", user.id)
    .single();
  if (!profile?.is_moderator) return { error: "Accesso riservato ai moderatori." };

  const { data: report } = await supabase
    .from("moderation_reports")
    .select("*")
    .eq("id", reportId)
    .single();
  if (!report) return { error: "Segnalazione non trovata." };

  if (action === "resolve_hide_request" && report.target_request_id) {
    await supabase
      .from("assistance_requests")
      .update({ is_hidden_by_mod: true, status: "cancelled" })
      .eq("id", report.target_request_id);
  }
  if (action === "resolve_suspend_user" && report.target_user_id) {
    await supabase
      .from("profiles")
      .update({ is_suspended: true, suspended_reason: notes || "Violazione regole comunità" })
      .eq("id", report.target_user_id);
  }

  await supabase
    .from("moderation_reports")
    .update({
      status: action === "dismiss" ? "dismissed" : "resolved",
      resolution_notes: notes,
      resolved_by: user.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", reportId);

  revalidatePath("/aiuto");
  return { ok: true };
}
