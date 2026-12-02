import { createClient } from "@/lib/supabase/server";
import type { StoryTopic } from "./constants";
import { mapConditionsToTopics } from "./topics";

export type AgeGroup = "Young" | "Senior" | null;

export interface StorySignals {
  userId: string;
  conditions: string[];
  conditionTopics: StoryTopic[];
  chosenTopics: StoryTopic[];
  hasSavedTopicPreferences: boolean;
  ageGroup: AgeGroup;
}

/**
 * Safely calls getHealthSignals(userId) in lib/ if present, otherwise returns [].
 */
async function readHealthSignalsSafe(userId: string): Promise<string[]> {
  try {
    // Dynamic lookup so build succeeds even if lib/health.ts or lib/index.ts doesn't export it yet
    const mod = await import("@/lib/health").catch(() => null);
    if (mod && typeof (mod as { getHealthSignals?: unknown }).getHealthSignals === "function") {
      const res = await (mod as { getHealthSignals: (id: string) => Promise<string[]> }).getHealthSignals(userId);
      return Array.isArray(res) ? res : [];
    }
  } catch {
    // Fallback to empty list
  }
  return [];
}

export async function getStorySignals(userId: string): Promise<StorySignals> {
  const supabase = await createClient();

  const [conditions, profileRes, topicsRes] = await Promise.all([
    readHealthSignalsSafe(userId),
    supabase.from("profiles_with_age_group").select("age_group, birth_date").eq("id", userId).maybeSingle(),
    supabase.from("user_story_topics").select("topics").eq("user_id", userId).maybeSingle(),
  ]);

  let ageGroup: AgeGroup = null;
  const profile = profileRes.data as { age_group?: string | null; birth_date?: string | null } | null;

  if (profile?.age_group === "Young" || profile?.age_group === "Senior") {
    ageGroup = profile.age_group;
  } else if (profile?.birth_date) {
    const birth = new Date(profile.birth_date);
    const now = new Date();
    let age = now.getFullYear() - birth.getFullYear();
    const m = now.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) {
      age--;
    }
    ageGroup = age >= 51 ? "Senior" : "Young";
  }

  const chosenTopics = (topicsRes.data?.topics ?? []) as StoryTopic[];

  return {
    userId,
    conditions,
    conditionTopics: mapConditionsToTopics(conditions),
    chosenTopics,
    hasSavedTopicPreferences: Boolean(topicsRes.data),
    ageGroup,
  };
}
