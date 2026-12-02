import type { createClient } from "@/lib/supabase/server";
import { isItemCode, type ItemCode } from "./catalog";
import { parseYearMonth, type YearMonth } from "./schedule";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

type ReminderRow = { item_code: string; last_done: string };

/** The user's reminders: item → month of the last test or vaccine. RLS: only the user's own rows. */
export async function getReminders(
  supabase: SupabaseServerClient,
  userId: string,
): Promise<{ reminders: Map<ItemCode, YearMonth>; error: boolean }> {
  const { data, error } = await supabase
    .from("prevention_reminders")
    .select("item_code, last_done")
    .eq("user_id", userId);

  if (error) {
    console.error(
      "[prevenzione] Could not load prevention_reminders (has the Prevenzione migration been run?):",
      error.message,
    );
    return { reminders: new Map(), error: true };
  }

  const reminders = new Map<ItemCode, YearMonth>();
  for (const row of (data ?? []) as ReminderRow[]) {
    const lastDone = parseYearMonth(row.last_done);
    // Codes no longer in the catalog are ignored, not shown.
    if (lastDone && isItemCode(row.item_code)) reminders.set(row.item_code, lastDone);
  }
  return { reminders, error: false };
}

export async function getReminder(
  supabase: SupabaseServerClient,
  userId: string,
  code: ItemCode,
): Promise<YearMonth | null> {
  const { data, error } = await supabase
    .from("prevention_reminders")
    .select("item_code, last_done")
    .eq("user_id", userId)
    .eq("item_code", code)
    .maybeSingle();
  if (error) {
    console.error("[prevenzione] Could not load reminder:", error.message);
    return null;
  }
  return data ? parseYearMonth((data as ReminderRow).last_done) : null;
}

/** Birth date (YYYY-MM-DD) from the user's own profile, or null if it can't be read. */
export async function getBirthDate(supabase: SupabaseServerClient, userId: string): Promise<string | null> {
  const { data, error } = await supabase.from("profiles").select("birth_date").eq("id", userId).maybeSingle();
  if (error) console.error("[prevenzione] Could not load the profile:", error.message);
  const birthDate = (data as { birth_date?: unknown } | null)?.birth_date;
  return typeof birthDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(birthDate) ? birthDate : null;
}
