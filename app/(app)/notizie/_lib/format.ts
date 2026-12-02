const DATE_FORMAT = new Intl.DateTimeFormat("it-IT", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Rome",
});

/** "1 dicembre 2026". Formatted on the server so it is the same for every visitor. */
export function formatItalianDate(date: Date | string): string {
  return DATE_FORMAT.format(typeof date === "string" ? new Date(date) : date);
}

/** First value of a search param that may be repeated. */
export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Builds "/notizie?x=1" from a base path and params, dropping empty ones. */
export function buildHref(path: string, params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}
