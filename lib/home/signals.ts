import { createClient } from "@/lib/supabase/server";
import { addDays, romeDate } from "./dates";
import { logKey, type LogMap } from "./habits";
import { detectPatterns, topicFor } from "./nudges";

/**
 * Story topics related to the logged-in user's habits (e.g. little sleep → "Sonno"), for the Storie section.
 * Returns an empty list unless the user switched on "Usa le mie abitudini per suggerirmi storie",
 * or if `userId` is not the logged-in user. Server-only.
 */
export async function getHabitSignals(userId: string): Promise<string[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.id !== userId) return [];

  const { data: settings } = await supabase
    .from("home_settings")
    .select("use_habits_for_stories")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!settings?.use_habits_for_stories) return [];

  const today = romeDate();
  const [{ data: habits }, { data: rows }] = await Promise.all([
    supabase.from("user_habits").select("habit_key, created_at").eq("user_id", user.id).eq("active", true),
    supabase
      .from("habit_logs")
      .select("habit_key, log_date, value")
      .eq("user_id", user.id)
      .gte("log_date", addDays(today, -6))
      .lte("log_date", today),
  ]);

  const logs: LogMap = {};
  for (const row of rows ?? []) logs[logKey(row.log_date, row.habit_key)] = Number(row.value);
  const tracked = (habits ?? []).map((h) => ({ key: h.habit_key as string, since: romeDate(new Date(h.created_at)) }));

  const ids = detectPatterns({ today, logs, tracked, heatAlert: false });
  return [...new Set(ids.map(topicFor))];
}
