import { getOptionalUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { StoryRecord } from "@/lib/stories/constants";
import { rankStoriesForUser } from "@/lib/stories/ranking";
import { getStorySignals } from "@/lib/stories/signals";
import { StorieClient } from "./storie-client";

const STORY_COLUMNS =
  "id, author_signature, is_over_50, written_on_behalf, behalf_name, behalf_consent, story_type, topics, body, tip, status, moderation_reason, helpful_count, created_at, updated_at";

export default async function StoriePage() {
  const user = await getOptionalUser();
  const supabase = await createClient();

  // Published stories for everyone, from published_stories(): it never returns author_id,
  // only is_mine for the logged-in user's own stories, so "Anonimo" stays anonymous.
  const publishedQuery = supabase
    .rpc("published_stories")
    .select(`${STORY_COLUMNS}, is_mine`)
    .order("created_at", { ascending: false });

  // Guests: read-only "Recenti" feed with filters.
  if (!user) {
    const { data } = await publishedQuery;
    return (
      <StorieClient
        isGuest
        forYouStories={[]}
        recentStories={(data ?? []) as StoryRecord[]}
        myReviewStories={[]}
        savedStoryIds={[]}
        helpfulStoryIds={[]}
        habitStoryIds={[]}
        initialChosenTopics={[]}
        showOnboarding={false}
      />
    );
  }

  const [signals, storiesRes, reviewRes, savesRes, helpfulRes, habitsRes] = await Promise.all([
    getStorySignals(user.id),
    publishedQuery,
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

  const publishedStories = (storiesRes.data ?? []) as StoryRecord[];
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
