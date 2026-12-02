import { createClient } from "@/lib/supabase/server";

/**
 * Condition names the logged-in user chose to share, for personalization in later phases.
 * Returns an empty list if `userId` is not the logged-in user, if there is no consent, or on any error.
 * Server-only. Never use the result for diagnosis or risk scores, and never show it to other users.
 */
export async function getHealthSignals(userId: string): Promise<string[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.id !== userId) return [];

  const { data, error } = await supabase.from("health_info").select("entries").eq("user_id", user.id).maybeSingle();
  if (error || !data || !Array.isArray(data.entries)) return [];

  const names = (data.entries as unknown[])
    .map((entry) =>
      entry && typeof entry === "object" && "condition" in entry && typeof entry.condition === "string"
        ? entry.condition.trim()
        : "",
    )
    .filter((name) => name.length > 0);
  return [...new Set(names)];
}
