import { ageInYears } from "@/lib/validation";
import type { PreventionItem } from "./catalog";

/** A calendar month. `month` is 1 (January) to 12 (December). Reminders are kept to the month. */
export type YearMonth = { year: number; month: number };

/**
 * - now: it is time (the date has passed, or the autumn campaign is open).
 * - soon: due within the next two months.
 * - ok: due later.
 * - done: one-off vaccine, no fixed repeat.
 * - aged-out: the next date falls after the age covered by the national program.
 */
export type ReminderStatus = "now" | "soon" | "ok" | "done" | "aged-out";

export type ReminderView = {
  lastDone: YearMonth;
  /** Next due month; null for one-off vaccines. */
  next: YearMonth | null;
  status: ReminderStatus;
  /** Autumn vaccines only: the campaign for the current season is open and not yet done. */
  campaignOpen: boolean;
  /** Extra sentence: one-off note, or what happens after the program's age range. */
  note: string | null;
};

const SOON_MONTHS = 2;
const AUTUMN_CAMPAIGN_MONTH = 10; // campaigns start in early October
// Campaign months in which an autumn vaccine still counts as "now" (October to February).
const CAMPAIGN_OPEN_MONTHS = new Set([10, 11, 12, 1, 2]);

export function monthIndex({ year, month }: YearMonth) {
  return year * 12 + (month - 1);
}

export function fromMonthIndex(index: number): YearMonth {
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function addMonths(ym: YearMonth, months: number): YearMonth {
  return fromMonthIndex(monthIndex(ym) + months);
}

/** "2025-03-01" or "2025-03" → { year: 2025, month: 3 }. */
export function parseYearMonth(value: string): YearMonth | null {
  const match = /^(\d{4})-(\d{2})(?:-\d{2})?$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return { year, month };
}

/** { year: 2025, month: 3 } → "2025-03-01" (the database keeps the first day of the month). */
export function toIsoDate({ year, month }: YearMonth) {
  return `${year}-${String(month).padStart(2, "0")}-01`;
}

/** The current month in Italy. */
export function currentYearMonth(now = new Date()): YearMonth {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit" })
    .formatToParts(now)
    .reduce<Record<string, string>>((acc, p) => ({ ...acc, [p.type]: p.value }), {});
  return { year: Number(parts.year), month: Number(parts.month) };
}

export function isFutureMonth(ym: YearMonth, today: YearMonth) {
  return monthIndex(ym) > monthIndex(today);
}

/** October of the season after the one in which the last dose was given. */
function nextAutumnCampaign(lastDone: YearMonth): YearMonth {
  // A dose given from July onwards belongs to the season that starts that autumn.
  const year = lastDone.month >= 7 ? lastDone.year + 1 : lastDone.year;
  return { year, month: AUTUMN_CAMPAIGN_MONTH };
}

function statusFor(next: YearMonth, today: YearMonth): ReminderStatus {
  const diff = monthIndex(next) - monthIndex(today);
  if (diff <= 0) return "now";
  if (diff <= SOON_MONTHS) return "soon";
  return "ok";
}

/**
 * Works out the next date and the status of a reminder.
 * `birthDate` (YYYY-MM-DD, from the profile) is used only to notice when the next date falls
 * after the age range of a screening program; pass null if unknown.
 */
export function computeReminder(
  item: PreventionItem,
  lastDone: YearMonth,
  today: YearMonth,
  birthDate: string | null,
): ReminderView {
  const schedule = item.schedule;

  if (schedule.kind === "once") {
    return { lastDone, next: null, status: "done", campaignOpen: false, note: schedule.note };
  }

  if (schedule.kind === "autumn") {
    let next = nextAutumnCampaign(lastDone);
    if (monthIndex(next) <= monthIndex(today)) {
      if (CAMPAIGN_OPEN_MONTHS.has(today.month)) {
        // This season's campaign is running and there is no dose recorded for it.
        const seasonYear = today.month >= AUTUMN_CAMPAIGN_MONTH ? today.year : today.year - 1;
        return {
          lastDone,
          next: { year: seasonYear, month: AUTUMN_CAMPAIGN_MONTH },
          status: "now",
          campaignOpen: true,
          note: null,
        };
      }
      // Between March and September: the next campaign starts this October.
      next = { year: today.year, month: AUTUMN_CAMPAIGN_MONTH };
    }
    return { lastDone, next, status: statusFor(next, today), campaignOpen: false, note: null };
  }

  const next = addMonths(lastDone, schedule.months);

  if (birthDate && item.ages.max !== null) {
    const ageAtNext = ageInYears(birthDate, new Date(Date.UTC(next.year, next.month - 1, 1)));
    if (ageAtNext > item.ages.max) {
      return {
        lastDone,
        next,
        status: "aged-out",
        campaignOpen: false,
        note:
          item.continuesAs?.message ??
          "Alla tua età il programma nazionale di solito non invia più l’invito: chiedi al medico se continuare i controlli.",
      };
    }
  }

  return { lastDone, next, status: statusFor(next, today), campaignOpen: false, note: null };
}

/** A calendar file makes sense only for a future date the program still covers. */
export function canAddToCalendar(view: ReminderView): view is ReminderView & { next: YearMonth } {
  return view.next !== null && (view.status === "soon" || view.status === "ok");
}

const STATUS_ORDER: Record<ReminderStatus, number> = { now: 0, soon: 1, ok: 2, done: 3, "aged-out": 4 };

/** Most urgent first, then by date. */
export function compareReminders(a: ReminderView, b: ReminderView) {
  const byStatus = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
  if (byStatus !== 0) return byStatus;
  const an = a.next ? monthIndex(a.next) : Number.MAX_SAFE_INTEGER;
  const bn = b.next ? monthIndex(b.next) : Number.MAX_SAFE_INTEGER;
  return an - bn;
}
