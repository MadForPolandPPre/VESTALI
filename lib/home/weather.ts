// Today's weather and air quality from Open-Meteo (free for non-commercial use, no API key).
const CACHE_SECONDS = 60 * 60 * 3;

export type TodayWeather = {
  place: string;
  maxTemp: number;
  /** European Air Quality Index, worst value today. */
  aqi: number | null;
  aqiLabel: string | null;
};

async function getJson(url: string) {
  const response = await fetch(url, { next: { revalidate: CACHE_SECONDS }, signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(`Open-Meteo ${response.status}`);
  return response.json();
}

export function aqiLabel(aqi: number): string {
  if (aqi <= 20) return "Buona";
  if (aqi <= 40) return "Discreta";
  if (aqi <= 60) return "Moderata";
  if (aqi <= 80) return "Scadente";
  if (aqi <= 100) return "Molto scadente";
  return "Estremamente scadente";
}

/** Returns null if anything fails, so the page can hide the card. */
export async function getTodayWeather(city: string): Promise<TodayWeather | null> {
  try {
    const geo = await getJson(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=it&format=json&countryCode=IT`,
    );
    const place = geo?.results?.[0];
    if (!place || typeof place.latitude !== "number" || typeof place.longitude !== "number") return null;
    const coords = `latitude=${place.latitude}&longitude=${place.longitude}&timezone=Europe%2FRome&forecast_days=1`;

    const [forecast, air] = await Promise.all([
      getJson(`https://api.open-meteo.com/v1/forecast?${coords}&daily=temperature_2m_max`),
      getJson(`https://air-quality-api.open-meteo.com/v1/air-quality?${coords}&hourly=european_aqi`).catch(() => null),
    ]);

    const maxTemp = forecast?.daily?.temperature_2m_max?.[0];
    if (typeof maxTemp !== "number") return null;
    const values: number[] = (air?.hourly?.european_aqi ?? []).filter((v: unknown) => typeof v === "number");
    const aqi = values.length > 0 ? Math.max(...values) : null;

    return { place: String(place.name ?? city), maxTemp: Math.round(maxTemp), aqi, aqiLabel: aqi === null ? null : aqiLabel(aqi) };
  } catch {
    return null;
  }
}
