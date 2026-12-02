import type { createClient } from "@/lib/supabase/server";

export type StoryTip = { id: string | number; text: string };
type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Tips the user saved from stories (the Storie section's habit_suggestions table).
 * Returns null if the table doesn't exist yet (or can't be read), so the card is hidden.
 * Expects an `id`, a `user_id` and the tip text (`tip_text` in the Storie migration).
 */
export async function readStoryTips(supabase: Supabase, userId: string): Promise<StoryTip[] | null> {
  const { data, error } = await supabase.from("habit_suggestions").select("*").eq("user_id", userId).limit(20);
  if (error || !Array.isArray(data)) return null;
  return data.flatMap((row: Record<string, unknown>) => {
    const text = [row.tip_text, row.text, row.tip, row.suggestion, row.content, row.title].find(
      (value): value is string => typeof value === "string" && value.trim().length > 0,
    );
    const id = row.id;
    return text && (typeof id === "string" || typeof id === "number") ? [{ id, text: text.trim() }] : [];
  });
}
