// Dates for the Home section, always in Italian time.
const TZ = "Europe/Rome";

/** Today (or the given moment) as YYYY-MM-DD in Italy. */
export function romeDate(moment = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    moment,
  );
}

export function romeHour(moment = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" }).format(moment));
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** The last `n` days ending with `today`, oldest first. */
export function lastDays(n: number, today: string): string[] {
  return Array.from({ length: n }, (_, i) => addDays(today, i - (n - 1)));
}

function fromIso(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** "lun", "mar"… for a YYYY-MM-DD date. */
export function weekdayShort(date: string): string {
  return new Intl.DateTimeFormat("it-IT", { weekday: "short", timeZone: "UTC" }).format(fromIso(date)).replace(".", "");
}

/** "lunedì 1 dicembre" for a YYYY-MM-DD date. */
export function dayLong(date: string): string {
  return new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(
    fromIso(date),
  );
}

/** "martedì 2 dicembre 2026" for now, in Italy. */
export function todayLong(moment = new Date()): string {
  return new Intl.DateTimeFormat("it-IT", { dateStyle: "full", timeZone: TZ }).format(moment);
}
