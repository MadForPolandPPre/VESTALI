// Voice check-in: shapes, checks and the sentences shown back to the person.
// Safe in client components (no AI, no database).
import { z } from "zod";
import { BUILT_IN_HABITS, builtInHabit } from "./habits";

export const STANDARD_HABIT_KEYS = BUILT_IN_HABITS.map((h) => h.key);

export type Day = "today" | "yesterday";
export type DayItem = { habit: string; value: number; day: Day };
export type ParsedDay = { habits: DayItem[]; plan: string | null; unclear: string[] };

export const MAX_PLAN = 80;
export const MAX_UNCLEAR = 3;

/** Medicines and supplements are ignored: never logged, never commented, never shown. */
export const MEDICINE_WORDS =
  /farmac|medicin|pillol|pastigli|compress|capsul|integrator|vitamin|antibiotic|antidolorific|aspirin|tachipirin|paracetamol|ibuprofen|insulin|gocce|sciroppo|\bdos[ei]\b|\bmg\b/i;

const dayItemSchema = z.object({
  habit: z.string(),
  value: z.number().finite(),
  day: z.enum(["today", "yesterday"]),
});

export const parsedDaySchema = z.object({
  habits: z.array(dayItemSchema).max(20),
  plan: z.string().nullable(),
  unclear: z.array(z.string()).max(10),
});

/** Keeps a value only if it makes sense for the habit (range, half hours for sleep, yes/no as 1/0). */
export function cleanValue(habit: string, value: number): number | null {
  const def = builtInHabit(habit);
  if (!def || !Number.isFinite(value) || value < 0) return null;
  if (def.kind === "yesno") return value === 0 || value === 1 ? value : null;
  const rounded = habit === "sonno" ? Math.round(value * 2) / 2 : Math.round(value);
  return rounded <= (def.max ?? 1000) ? rounded : null;
}

/** What to ask again when an amount was missing, vague or impossible. */
export const QUESTIONS: Record<string, string> = {
  acqua: "quanta acqua hai bevuto",
  sonno: "quante ore hai dormito",
  movimento: "per quanto tempo ti sei mosso",
  frutta_verdura: "quante porzioni di frutta e verdura hai mangiato",
  aperto: "se sei stato all'aperto",
  parlato: "se hai parlato con qualcuno",
  sigarette: "quante sigarette hai fumato",
  alcol: "quanti bicchieri di alcolici hai bevuto",
  schermi_sera: "se hai usato schermi la sera",
};

/** Final check on anything that will be shown or saved, whether it came from the AI or the rules. */
export function sanitizeParsedDay(raw: ParsedDay): ParsedDay {
  const byKey = new Map<string, DayItem>();
  const askAgain: string[] = [];
  for (const item of raw.habits) {
    if (!STANDARD_HABIT_KEYS.includes(item.habit)) continue;
    const value = cleanValue(item.habit, item.value);
    if (value === null) {
      askAgain.push(QUESTIONS[item.habit]); // probably misheard: ask, never guess
      continue;
    }
    byKey.set(`${item.day}|${item.habit}`, { habit: item.habit, value, day: item.day });
  }
  const plan = raw.plan?.replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "").slice(0, MAX_PLAN) || null;
  return {
    habits: [...byKey.values()],
    plan: plan && !MEDICINE_WORDS.test(plan) ? plan : null,
    unclear: [...new Set([...raw.unclear, ...askAgain])]
      .map((u) => u.replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "").slice(0, 80))
      .filter((u) => u.length > 0 && !MEDICINE_WORDS.test(u))
      .slice(0, MAX_UNCLEAR),
  };
}

function hours(value: number) {
  if (value === 0.5) return "mezz'ora";
  if (value === 1) return "un'ora";
  if (value === 1.5) return "un'ora e mezza";
  const whole = Math.floor(value);
  return value % 1 === 0.5 ? `${whole} ore e mezza` : `${value} ore`;
}

const plural = (n: number, one: string, other: string) => `${n} ${n === 1 ? one : other}`;

function sentenceToday(habit: string, v: number): string | null {
  switch (habit) {
    case "acqua":
      return v === 0 ? "Non hai bevuto acqua." : `Hai bevuto ${plural(v, "bicchiere", "bicchieri")} d'acqua.`;
    case "sonno":
      return v === 0 ? "Non hai dormito." : `Hai dormito ${hours(v)}.`;
    case "movimento":
      return v === 0 ? "Non hai fatto movimento." : `Hai fatto ${plural(v, "minuto", "minuti")} di movimento.`;
    case "frutta_verdura":
      return v === 0
        ? "Non hai mangiato frutta e verdura."
        : `Hai mangiato ${plural(v, "porzione", "porzioni")} di frutta e verdura.`;
    case "aperto":
      return v === 1 ? "Hai passato del tempo all'aperto." : "Non hai passato tempo all'aperto.";
    case "parlato":
      return v === 1 ? "Hai parlato con qualcuno." : "Non hai parlato con nessuno.";
    case "sigarette":
      return v === 0 ? "Non hai fumato." : `Hai fumato ${plural(v, "sigaretta", "sigarette")}.`;
    case "alcol":
      return v === 0 ? "Non hai bevuto alcolici." : `Hai bevuto ${plural(v, "bicchiere", "bicchieri")} di alcolici.`;
    case "schermi_sera":
      return v === 1 ? "Hai usato schermi la sera." : "Non hai usato schermi la sera.";
    default:
      return null;
  }
}

/** "Hai dormito 7 ore." / "Ieri hai bevuto 4 bicchieri d'acqua." */
export function itemSentence(item: DayItem): string {
  const s = sentenceToday(item.habit, item.value) ?? "";
  return item.day === "yesterday" ? `Ieri ${s.charAt(0).toLowerCase()}${s.slice(1)}` : s;
}

/** "Oggi vuoi andare a camminare." */
export function planSentence(plan: string) {
  return `Oggi vuoi ${plan}.`;
}

export function habitLabel(habit: string) {
  return builtInHabit(habit)?.label ?? habit;
}
