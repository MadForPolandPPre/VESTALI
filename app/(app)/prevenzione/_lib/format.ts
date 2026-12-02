import type { YearMonth } from "./schedule";

export const MONTH_NAMES = [
  "gennaio",
  "febbraio",
  "marzo",
  "aprile",
  "maggio",
  "giugno",
  "luglio",
  "agosto",
  "settembre",
  "ottobre",
  "novembre",
  "dicembre",
] as const;

/** { year: 2027, month: 3 } → "marzo 2027". */
export function formatYearMonth({ year, month }: YearMonth) {
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

/** "Marzo" (for select options). */
export function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "2026-12-02" → "2 dicembre 2026". */
export function formatIsoDay(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTH_NAMES[m - 1]} ${y}`;
}
