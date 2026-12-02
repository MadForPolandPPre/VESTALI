import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { StoryRecord } from "@/lib/stories/constants";
import { rankStoriesForUser } from "@/lib/stories/ranking";
import { getStorySignals } from "@/lib/stories/signals";
import { StorieClient } from "./storie-client";

export default async function StoriePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/accedi");
  }

  const [signals, storiesRes, savesRes, helpfulRes, habitsRes] = await Promise.all([
    getStorySignals(user.id),
    supabase
      .from("stories")
      .select(
        "id, author_id, author_signature, is_over_50, written_on_behalf, behalf_name, behalf_consent, story_type, topics, body, tip, status, moderation_reason, helpful_count, created_at, updated_at"
      )
      .order("created_at", { ascending: false }),
    supabase.from("story_saves").select("story_id").eq("user_id", user.id),
    supabase.from("story_helpful").select("story_id").eq("user_id", user.id),
    supabase.from("habit_suggestions").select("story_id").eq("user_id", user.id),
  ]);

  const allVisibleStories = (storiesRes.data ?? []) as StoryRecord[];

  const publishedStories = allVisibleStories.filter((s) => s.status === "published");
  const myReviewStories = allVisibleStories.filter(
    (s) => s.status === "in_revisione" && s.author_id === user.id
  );

  const forYouStories = rankStoriesForUser(publishedStories, signals);

  const initialTopicSelection = signals.hasSavedTopicPreferences
    ? signals.chosenTopics
    : signals.conditionTopics;

  return (
    <StorieClient
      currentUserId={user.id}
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
