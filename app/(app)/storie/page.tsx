import { getOptionalUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { StoryRecord } from "@/lib/stories/constants";
import { rankStoriesForUser } from "@/lib/stories/ranking";
import { getStorySignals } from "@/lib/stories/signals";
import { StorieClient } from "./storie-client";

const STORY_COLUMNS =
  "id, author_signature, is_over_50, written_on_behalf, behalf_name, behalf_consent, story_type, topics, body, tip, status, moderation_reason, helpful_count, created_at, updated_at";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Published stories, from published_stories(): it never returns author_id, only is_mine for the
 * logged-in user's own stories, so "Anonimo" stays anonymous.
 *
 * If the function is missing (the guest-mode migration 20261202150000_guest_mode.sql has not been
 * run on Supabase), logged-in users read published stories from the table instead, which the
 * older policy allows. author_id is used here on the server only and never sent to the browser.
 * Guests see stories only once the migration has been run.
 */
async function loadPublishedStories(supabase: SupabaseServerClient, userId: string | null): Promise<StoryRecord[]> {
  const rpc = await supabase
    .rpc("published_stories")
    .select(`${STORY_COLUMNS}, is_mine`)
    .order("created_at", { ascending: false });
  if (!rpc.error) return (rpc.data ?? []) as StoryRecord[];

  console.error(
    "[storie] published_stories() failed (has supabase/migrations/20261202150000_guest_mode.sql been run?):",
    rpc.error.message,
  );
  if (!userId) return [];

  const { data, error } = await supabase
    .from("stories")
    .select(`${STORY_COLUMNS}, author_id`)
    .eq("status", "published")
    .order("created_at", { ascending: false });
  if (error) {
    console.error("[storie] Could not load published stories:", error.message);
    return [];
  }
  return ((data ?? []) as Array<Omit<StoryRecord, "is_mine"> & { author_id: string }>).map(
    ({ author_id, ...story }) => ({ ...story, is_mine: author_id === userId }) as StoryRecord,
  );
}

export default async function StoriePage() {
  const user = await getOptionalUser();
  const supabase = await createClient();

  // Guests: read-only "Recenti" feed with filters.
  if (!user) {
    const recentStories = await loadPublishedStories(supabase, null);
    return (
      <StorieClient
        isGuest
        forYouStories={[]}
        recentStories={recentStories}
        myReviewStories={[]}
        savedStoryIds={[]}
        helpfulStoryIds={[]}
        habitStoryIds={[]}
        initialChosenTopics={[]}
        showOnboarding={false}
      />
    );
  }

  const [signals, publishedStories, reviewRes, savesRes, helpfulRes, habitsRes] = await Promise.all([
    getStorySignals(user.id),
    loadPublishedStories(supabase, user.id),
    // The author's own stories under review. The stories table is readable only by its author.
    supabase
      .from("stories")
      .select(STORY_COLUMNS)
      .eq("author_id", user.id)
      .eq("status", "in_revisione")
      .order("created_at", { ascending: false }),
    supabase.from("story_saves").select("story_id").eq("user_id", user.id),
    supabase.from("story_helpful").select("story_id").eq("user_id", user.id),
    supabase.from("habit_suggestions").select("story_id").eq("user_id", user.id),
  ]);

  if (reviewRes.error) console.error("[storie] Could not load stories under review:", reviewRes.error.message);
  const myReviewStories = ((reviewRes.data ?? []) as Omit<StoryRecord, "is_mine">[]).map((story) => ({
    ...story,
    is_mine: true,
  }));

  const forYouStories = rankStoriesForUser(publishedStories, signals);

  const initialTopicSelection = signals.hasSavedTopicPreferences
    ? signals.chosenTopics
    : signals.conditionTopics;

  return (
    <StorieClient
      isGuest={false}
      forYouStories={forYouStories}
      recentStories={publishedStories}
      myReviewStories={myReviewStories}
      savedStoryIds={(savesRes.data ?? []).map((r) => r.story_id)}
      helpfulStoryIds={(helpfulRes.data ?? []).map((r) => r.story_id)}
      habitStoryIds={(habitsRes.data ?? []).map((r) => r.story_id)}
      initialChosenTopics={initialTopicSelection}
      showOnboarding={!signals.hasSavedTopicPreferences}
    />
  );
}
