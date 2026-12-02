// Optional machine translation of English news into Italian, using the DeepL API.
// Turned on by setting DEEPL_API_KEY in .env.local (a free key works). Without it,
// English news is shown in English with a clear label.
// Server-only: the key never reaches the browser because it has no NEXT_PUBLIC_ prefix.

const MAX_CACHE_ENTRIES = 2000;
// Translations are kept in memory so the same headline is translated only once per server.
const cache = new Map<string, string>();

export function isTranslationEnabled(): boolean {
  return Boolean(process.env.DEEPL_API_KEY?.trim());
}

/**
 * Translates English texts into Italian, in the same order.
 * Returns null if translation is off or fails, so callers can fall back to the original.
 */
export async function translateToItalian(texts: string[]): Promise<string[] | null> {
  const key = process.env.DEEPL_API_KEY?.trim();
  if (!key) return null;

  const missing = [...new Set(texts.filter((t) => t && !cache.has(t)))];
  if (missing.length > 0) {
    // Free-plan keys end in ":fx" and use a different host.
    const host = key.endsWith(":fx") ? "https://api-free.deepl.com" : "https://api.deepl.com";
    try {
      const response = await fetch(`${host}/v2/translate`, {
        method: "POST",
        headers: { Authorization: `DeepL-Auth-Key ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ text: missing, source_lang: "EN", target_lang: "IT" }),
        signal: AbortSignal.timeout(8000),
        cache: "no-store",
      });
      if (!response.ok) {
        console.error(`[notizie] Translation failed: HTTP ${response.status}`);
        return null;
      }
      const data = (await response.json()) as { translations?: { text?: string }[] };
      const translated = data.translations ?? [];
      if (translated.length !== missing.length) return null;

      if (cache.size + missing.length > MAX_CACHE_ENTRIES) cache.clear();
      missing.forEach((original, i) => {
        const text = translated[i]?.text?.trim();
        if (text) cache.set(original, text);
      });
    } catch (error) {
      console.error("[notizie] Translation failed:", error);
      return null;
    }
  }

  if (texts.some((t) => t && !cache.has(t))) return null;
  return texts.map((t) => (t ? (cache.get(t) as string) : t));
}
