"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { LOGIN_REQUIRED, requireUser } from "@/lib/auth";
import { getHealthSignals } from "@/lib/health";
import { getActivityAdvice, hasAiKey, type Advice, type AdviceContext } from "@/lib/home/advice";
import { getActiveAlerts } from "@/lib/home/alerts";
import { addDays, romeDate } from "@/lib/home/dates";
import { fallbackAdvice } from "@/lib/home/fallback";
import { BUILT_IN_HABITS, CUSTOM_PREFIX, MAX_CUSTOM_LABEL, builtInHabit } from "@/lib/home/habits";
import { REMIND_LATER_DAYS } from "@/lib/home/nudges";
import { hasWarningSigns } from "@/lib/home/symptoms";
import { parseDayFromText, parseDayWithoutAi } from "@/lib/home/voice";
import { STANDARD_HABIT_KEYS, cleanValue, habitLabel, type DayItem } from "@/lib/home/voice-shared";
import { getTodayWeather } from "@/lib/home/weather";
import { readStoryTips } from "./story-tips";

type Result = { ok: true } | { ok: false; error: string; loginRequired?: true };
const GENERIC_ERROR = "Non è stato possibile salvare. Riprova tra qualche minuto.";

/* ---------- "Cosa fai oggi?" ---------- */

export type PlanResult =
  | { kind: "symptoms" }
  | { kind: "advice"; plan: string; advice: Advice; source: "ai" | "fallback"; limitReached: boolean }
  | { kind: "error"; error: string; loginRequired?: true };

const planSchema = z
  .string()
  .trim()
  .min(2, { error: "Scrivi cosa vuoi fare oggi, per esempio «camminata»." })
  .max(200, { error: "Massimo 200 caratteri." });

export async function askAdvice(input: unknown): Promise<PlanResult> {
  const parsed = planSchema.safeParse(input);
  if (!parsed.success) return { kind: "error", error: parsed.error.issues[0].message };
  const plan = parsed.data;

  // Warning signs: no activity advice, no AI call, nothing saved.
  if (hasWarningSigns(plan)) return { kind: "symptoms" };

  const auth = await requireUser();
  if (!auth) return { kind: "error", error: LOGIN_REQUIRED.error, loginRequired: true };
  return adviseAndSavePlan(auth.supabase, auth.user.id, plan);
}

type Supabase = NonNullable<Awaited<ReturnType<typeof requireUser>>>["supabase"];

/** Advice for today's plan (AI within the daily limit, otherwise rules), saved as today's plan. */
async function adviseAndSavePlan(supabase: Supabase, userId: string, plan: string): Promise<PlanResult> {
  const user = { id: userId };
  const { data: profile } = await supabase
    .from("profiles_with_age_group")
    .select("city, age_group")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile) return { kind: "error", error: GENERIC_ERROR };

  const [conditions, weather, alerts] = await Promise.all([
    getHealthSignals(user.id),
    getTodayWeather(profile.city),
    getActiveAlerts(profile.city),
  ]);
  const context: AdviceContext = {
    ageGroup: profile.age_group === "senior" ? "senior" : "young",
    conditions,
    weather: weather && { maxTemp: weather.maxTemp, aqi: weather.aqi, aqiLabel: weather.aqiLabel },
    alerts: alerts.map((a) => ({ kind: a.kind, title: a.title })),
  };

  // At most 20 AI requests per user per day (counted in the database).
  let limitReached = false;
  let result: { advice: Advice; source: "ai" | "fallback" } = { advice: fallbackAdvice(plan, context), source: "fallback" };
  if (hasAiKey()) {
    const { data: allowed, error } = await supabase.rpc("consume_ai_request");
    if (!error && allowed === true) result = await getActivityAdvice(plan, context);
    else limitReached = !error && allowed === false;
  }

  // Saved so that reloading the page shows the same advice without calling the AI again.
  await supabase.from("daily_plans").upsert(
    { user_id: user.id, plan_date: romeDate(), plan_text: plan, advice: { ...result.advice, source: result.source, limitReached } },
    { onConflict: "user_id,plan_date" },
  );

  return { kind: "advice", plan, advice: result.advice, source: result.source, limitReached };
}

/** Guests: same symptom check, then rule-based advice only. No AI call, nothing saved. */
export async function askGuestAdvice(input: unknown): Promise<PlanResult> {
  const parsed = planSchema.safeParse(input);
  if (!parsed.success) return { kind: "error", error: parsed.error.issues[0].message };
  const plan = parsed.data;
  if (hasWarningSigns(plan)) return { kind: "symptoms" };

  const advice = fallbackAdvice(plan, { ageGroup: "young", conditions: [], weather: null, alerts: [] });
  return { kind: "advice", plan, advice, source: "fallback", limitReached: false };
}

/* ---------- Voice check-in ("Raccontami la tua giornata") ---------- */

export type UnderstandResult =
  | { kind: "symptoms" }
  | { kind: "understood"; items: DayItem[]; plan: string | null; unclear: string[]; newHabits: string[] }
  | { kind: "error"; error: string; loginRequired?: true };

const textSchema = z.string().trim().min(2, { error: "Non ho sentito niente. Riprova." }).max(1000);

/**
 * Understands what the person said. Nothing is saved here: the text is not stored anywhere,
 * only shown back as sentences to confirm.
 */
export async function understandDay(input: unknown): Promise<UnderstandResult> {
  const parsedText = textSchema.safeParse(input);
  if (!parsedText.success) return { kind: "error", error: parsedText.error.issues[0].message };
  const text = parsedText.data;

  // Warning signs first: no logging, no AI call.
  if (hasWarningSigns(text)) return { kind: "symptoms" };

  const auth = await requireUser();
  if (!auth) return { kind: "error", error: LOGIN_REQUIRED.error, loginRequired: true };
  const { supabase, user } = auth;

  // Same daily limit as the advice: 20 AI requests per user per day.
  let result = parseDayWithoutAi(text);
  if (hasAiKey()) {
    const { data: allowed, error } = await supabase.rpc("consume_ai_request");
    if (!error && allowed === true) result = await parseDayFromText(text, STANDARD_HABIT_KEYS);
  }
  const { habits, plan, unclear } = result.parsed;

  // Standard habits mentioned but not tracked yet are added when saving.
  const { data: rows } = await supabase.from("user_habits").select("habit_key, active").eq("user_id", user.id);
  const tracked = new Set((rows ?? []).filter((r) => r.active).map((r) => String(r.habit_key)));
  const newHabits = [...new Set(habits.map((h) => h.habit))].filter((k) => !tracked.has(k)).map(habitLabel);

  return { kind: "understood", items: habits, plan, unclear, newHabits };
}

const saveDaySchema = z.object({
  items: z
    .array(z.object({ habit: z.enum(STANDARD_HABIT_KEYS as [string, ...string[]]), value: z.number(), day: z.enum(["today", "yesterday"]) }))
    .max(20),
  plan: z.string().trim().min(2).max(80).nullable(),
});

export type SaveDayResult =
  | { ok: true; advice: Extract<PlanResult, { kind: "advice" }> | null }
  | { ok: false; error: string; loginRequired?: true };

/** Saves the confirmed values only (never the audio or the transcript), then advice for the plan. */
export async function saveDay(input: unknown): Promise<SaveDayResult> {
  const parsed = saveDaySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: GENERIC_ERROR };

  const auth = await requireUser();
  if (!auth) return LOGIN_REQUIRED;
  const { supabase, user } = auth;

  const today = romeDate();
  const dates = { today, yesterday: addDays(today, -1) };
  const logs = parsed.data.items.flatMap((item) => {
    const value = cleanValue(item.habit, item.value);
    return value === null ? [] : [{ user_id: user.id, habit_key: item.habit, log_date: dates[item.day], value }];
  });

  if (logs.length > 0) {
    // Untracked standard habits are switched on ("Da oggi seguo anche: …").
    const habitRows = [...new Set(logs.map((l) => l.habit_key))].map((key) => ({
      user_id: user.id,
      habit_key: key,
      kind: builtInHabit(key)!.kind,
      label: null,
      active: true,
    }));
    const { error: habitError } = await supabase.from("user_habits").upsert(habitRows, { onConflict: "user_id,habit_key" });
    if (habitError) return { ok: false, error: GENERIC_ERROR };
    const { error } = await supabase.from("habit_logs").upsert(logs, { onConflict: "user_id,habit_key,log_date" });
    if (error) return { ok: false, error: GENERIC_ERROR };
  }

  let advice: Extract<PlanResult, { kind: "advice" }> | null = null;
  const plan = parsed.data.plan;
  if (plan && !hasWarningSigns(plan)) {
    const result = await adviseAndSavePlan(supabase, user.id, plan);
    if (result.kind === "advice") advice = result;
  }

  revalidatePath("/home");
  return { ok: true, advice };
}

/** "Vista semplice" on or off (stored in home_settings). */
export async function setSimpleView(input: unknown): Promise<Result> {
  const parsed = z.boolean().safeParse(input);
  if (!parsed.success) return { ok: false, error: GENERIC_ERROR };

  const auth = await requireUser();
  if (!auth) return LOGIN_REQUIRED;
  const { supabase, user } = auth;

  const { error } = await supabase
    .from("home_settings")
    .upsert({ user_id: user.id, simple_view: parsed.data }, { onConflict: "user_id" });
  if (error) return { ok: false, error: GENERIC_ERROR };
  revalidatePath("/home");
  return { ok: true };
}

/* ---------- Habits ---------- */

const selectionSchema = z.object({ keys: z.array(z.string().max(60)).max(40) });

/** Saves which habits the user tracks. Unselected habits are switched off, never deleted. */
export async function saveHabitSelection(input: unknown): Promise<Result> {
  const parsed = selectionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: GENERIC_ERROR };
  const selected = new Set(parsed.data.keys);
  if (selected.size === 0) return { ok: false, error: "Scegli almeno un'abitudine." };

  const auth = await requireUser();
  if (!auth) return LOGIN_REQUIRED;
  const { supabase, user } = auth;

  const { data: existing } = await supabase.from("user_habits").select("habit_key, kind, label").eq("user_id", user.id);
  const known = new Map((existing ?? []).map((h) => [h.habit_key as string, h]));

  const rows = [
    ...BUILT_IN_HABITS.filter((h) => selected.has(h.key) || known.has(h.key)).map((h) => ({
      user_id: user.id,
      habit_key: h.key,
      kind: h.kind,
      label: null,
      active: selected.has(h.key),
    })),
    ...(existing ?? [])
      .filter((h) => String(h.habit_key).startsWith(CUSTOM_PREFIX))
      .map((h) => ({ user_id: user.id, habit_key: h.habit_key, kind: h.kind, label: h.label, active: selected.has(h.habit_key) })),
  ];

  const { error } = await supabase.from("user_habits").upsert(rows, { onConflict: "user_id,habit_key" });
  if (error) return { ok: false, error: GENERIC_ERROR };
  revalidatePath("/home");
  return { ok: true };
}

const logSchema = z.object({
  habitKey: z.string().max(60),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  value: z.number().min(0).max(1000),
});

/** Check-in for today or yesterday. */
export async function logHabit(input: unknown): Promise<Result> {
  const parsed = logSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: GENERIC_ERROR };
  const { habitKey, date, value } = parsed.data;

  const today = romeDate();
  if (date !== today && date !== addDays(today, -1)) {
    return { ok: false, error: "Puoi modificare solo oggi e ieri." };
  }

  const auth = await requireUser();
  if (!auth) return LOGIN_REQUIRED;
  const { supabase, user } = auth;

  const { data: habit } = await supabase
    .from("user_habits")
    .select("kind, active")
    .eq("user_id", user.id)
    .eq("habit_key", habitKey)
    .maybeSingle();
  if (!habit?.active) return { ok: false, error: GENERIC_ERROR };

  const def = builtInHabit(habitKey);
  const valid =
    habit.kind === "yesno"
      ? value === 0 || value === 1
      : value <= (def?.max ?? 1000) && Number.isInteger(value / (def?.step ?? 1));
  if (!valid) return { ok: false, error: GENERIC_ERROR };

  const { error } = await supabase
    .from("habit_logs")
    .upsert({ user_id: user.id, habit_key: habitKey, log_date: date, value }, { onConflict: "user_id,habit_key,log_date" });
  if (error) return { ok: false, error: GENERIC_ERROR };
  revalidatePath("/home");
  return { ok: true };
}

/* ---------- "Dalle storie" ---------- */

const tipSchema = z.object({ tipId: z.union([z.string().max(100), z.number()]) });

/** Creates a custom yes/no habit from a tip the user saved in Storie. */
export async function addTipAsHabit(input: unknown): Promise<Result> {
  const parsed = tipSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: GENERIC_ERROR };

  const auth = await requireUser();
  if (!auth) return LOGIN_REQUIRED;
  const { supabase, user } = auth;

  const tips = await readStoryTips(supabase, user.id);
  const tip = tips?.find((t) => String(t.id) === String(parsed.data.tipId));
  if (!tip) return { ok: false, error: GENERIC_ERROR };
  const label = tip.text.trim().slice(0, MAX_CUSTOM_LABEL);

  // Same text already tracked: switch it back on instead of creating a duplicate.
  const { data: same } = await supabase
    .from("user_habits")
    .select("habit_key")
    .eq("user_id", user.id)
    .eq("label", label)
    .maybeSingle();
  const habitKey = same?.habit_key ?? `${CUSTOM_PREFIX}${randomBytes(6).toString("hex")}`;

  const { error } = await supabase
    .from("user_habits")
    .upsert({ user_id: user.id, habit_key: habitKey, kind: "yesno", label, active: true }, { onConflict: "user_id,habit_key" });
  if (error) return { ok: false, error: GENERIC_ERROR };
  revalidatePath("/home");
  return { ok: true };
}

/** Removes a saved tip (a row of the Storie section's habit_suggestions table). */
export async function removeTip(input: unknown): Promise<Result> {
  const parsed = tipSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: GENERIC_ERROR };

  const auth = await requireUser();
  if (!auth) return LOGIN_REQUIRED;
  const { supabase, user } = auth;

  const { error } = await supabase.from("habit_suggestions").delete().eq("id", parsed.data.tipId).eq("user_id", user.id);
  if (error) return { ok: false, error: "Non è stato possibile rimuovere il consiglio. Riprova." };
  revalidatePath("/home");
  return { ok: true };
}

/* ---------- Nudges and settings ---------- */

const dismissSchema = z.object({
  id: z.enum(["caldo", "sonno", "movimento", "relazioni", "fumo", "alcol"]),
  mode: z.enum(["never", "later"]),
});

export async function dismissNudge(input: unknown): Promise<Result> {
  const parsed = dismissSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: GENERIC_ERROR };

  const auth = await requireUser();
  if (!auth) return LOGIN_REQUIRED;
  const { supabase, user } = auth;

  const { data: settings } = await supabase
    .from("home_settings")
    .select("dismissed_nudges")
    .eq("user_id", user.id)
    .maybeSingle();
  const dismissed = { ...((settings?.dismissed_nudges as Record<string, string>) ?? {}) };
  dismissed[parsed.data.id] = parsed.data.mode === "never" ? "never" : addDays(romeDate(), REMIND_LATER_DAYS);

  const { error } = await supabase
    .from("home_settings")
    .upsert({ user_id: user.id, dismissed_nudges: dismissed }, { onConflict: "user_id" });
  if (error) return { ok: false, error: GENERIC_ERROR };
  revalidatePath("/home");
  return { ok: true };
}

export async function setStoriesFromHabits(input: unknown): Promise<Result> {
  const parsed = z.boolean().safeParse(input);
  if (!parsed.success) return { ok: false, error: GENERIC_ERROR };

  const auth = await requireUser();
  if (!auth) return LOGIN_REQUIRED;
  const { supabase, user } = auth;

  const { error } = await supabase
    .from("home_settings")
    .upsert({ user_id: user.id, use_habits_for_stories: parsed.data }, { onConflict: "user_id" });
  if (error) return { ok: false, error: GENERIC_ERROR };
  revalidatePath("/home");
  return { ok: true };
}
