// Habit definitions. Safe to import in client components.

export type HabitKind = "count" | "yesno";
export type HabitDef = {
  key: string;
  label: string;
  kind: HabitKind;
  /** Count habits only. */
  unit?: { one: string; other: string };
  step?: number;
  max?: number;
};

export const BUILT_IN_HABITS: HabitDef[] = [
  { key: "acqua", label: "Acqua", kind: "count", unit: { one: "bicchiere", other: "bicchieri" }, step: 1, max: 20 },
  { key: "sonno", label: "Sonno", kind: "count", unit: { one: "ora", other: "ore" }, step: 0.5, max: 16 },
  { key: "movimento", label: "Movimento", kind: "count", unit: { one: "minuto", other: "minuti" }, step: 10, max: 600 },
  { key: "frutta_verdura", label: "Frutta e verdura", kind: "count", unit: { one: "porzione", other: "porzioni" }, step: 1, max: 15 },
  { key: "aperto", label: "Tempo all'aperto", kind: "yesno" },
  { key: "parlato", label: "Ho parlato con qualcuno", kind: "yesno" },
  { key: "sigarette", label: "Sigarette", kind: "count", unit: { one: "sigaretta", other: "sigarette" }, step: 1, max: 80 },
  { key: "alcol", label: "Alcol", kind: "count", unit: { one: "bicchiere", other: "bicchieri" }, step: 1, max: 20 },
  { key: "schermi_sera", label: "Schermi la sera", kind: "yesno" },
];

/** Preselected on the first visit. */
export const DEFAULT_HABIT_KEYS = BUILT_IN_HABITS.slice(0, 6).map((h) => h.key);

export const CUSTOM_PREFIX = "custom_";
export const MAX_CUSTOM_LABEL = 120;

/** A habit the user has chosen (built-in or created from a story tip). */
export type TrackedHabit = HabitDef & { active: boolean; custom: boolean; createdAt: string };

export function builtInHabit(key: string): HabitDef | undefined {
  return BUILT_IN_HABITS.find((h) => h.key === key);
}

/** Values logged by day: key is `${date}|${habitKey}`. Yes/no habits store 1 or 0. */
export type LogMap = Record<string, number>;
export const logKey = (date: string, habitKey: string) => `${date}|${habitKey}`;

export function formatValue(habit: HabitDef, value: number): string {
  if (habit.kind === "yesno") return value === 1 ? "Sì" : "No";
  const number = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 }).format(value);
  return habit.unit ? `${number} ${value === 1 ? habit.unit.one : habit.unit.other}` : number;
}
