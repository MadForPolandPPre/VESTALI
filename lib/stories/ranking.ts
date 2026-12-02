import type { StoryRecord, StoryTopic } from "./constants";
import type { StorySignals } from "./signals";

export interface RankedStory extends StoryRecord {
  score: number;
  whyReason: string | null;
  isOutsideMatches: boolean;
}

const YOUNG_TYPES = new Set(["Cosa avrei voluto sapere", "Prevenzione"]);
const SENIOR_TYPES = new Set(["Il mio percorso", "Convivere con...", "Accanto a chi amo"]);
const LIVED_EXPERIENCE_TYPES = new Set(["Il mio percorso", "Convivere con..."]);

export function rankStoriesForUser(
  stories: StoryRecord[],
  signals: StorySignals,
  now: Date = new Date()
): RankedStory[] {
  const conditionTopicSet = new Set<StoryTopic>(signals.conditionTopics);
  const chosenTopicSet = new Set<StoryTopic>(signals.chosenTopics);
  const hasNoConditions = signals.conditions.length === 0;

  const scored: RankedStory[] = stories.map((story) => {
    let score = 0;

    // Track contribution per reason to pick the primary "Perché la vedi"
    let conditionPoints = 0;
    let chosenPoints = 0;
    let matchedChosenTopic: StoryTopic | null = null;
    let agePoints = 0;

    const matchesConditionTopic = story.topics.some((t) => conditionTopicSet.has(t));
    if (matchesConditionTopic) {
      conditionPoints += 4;
      if (LIVED_EXPERIENCE_TYPES.has(story.story_type)) {
        conditionPoints += 1;
      }
      score += conditionPoints;
    }

    const chosenTopic = story.topics.find((t) => chosenTopicSet.has(t)) ?? null;
    if (chosenTopic) {
      chosenPoints += 3;
      matchedChosenTopic = chosenTopic;
      score += chosenPoints;
    }

    if (signals.ageGroup === "Young" && YOUNG_TYPES.has(story.story_type)) {
      agePoints += 2;
      score += 2;
    } else if (signals.ageGroup === "Senior" && SENIOR_TYPES.has(story.story_type)) {
      agePoints += 2;
      score += 2;
    }

    if (hasNoConditions && YOUNG_TYPES.has(story.story_type)) {
      agePoints += 2;
      score += 2;
    }

    // Small boost for "Mi è stata utile" (capped at +1.5)
    score += Math.min(1.5, story.helpful_count * 0.15);

    // Gentle time decay (-0.05 per day, up to -2.5)
    const ageDays = Math.max(
      0,
      (now.getTime() - new Date(story.created_at).getTime()) / (1000 * 60 * 60 * 24)
    );
    score -= Math.min(2.5, ageDays * 0.05);

    let whyReason: string | null = null;
    if (conditionPoints > 0 && conditionPoints >= chosenPoints && conditionPoints >= agePoints) {
      whyReason = "In base al tuo profilo";
    } else if (chosenPoints > 0 && chosenPoints >= agePoints && matchedChosenTopic) {
      whyReason = `Segui: ${matchedChosenTopic}`;
    } else if (agePoints > 0) {
      whyReason = "Da chi ci è passato";
    }

    const isOutsideMatches = !matchesConditionTopic && !chosenTopic;

    return {
      ...story,
      score,
      whyReason,
      isOutsideMatches,
    };
  });

  // Sort highest score first, tie-break by newest
  scored.sort((a, b) => {
    if (Math.abs(b.score - a.score) > 0.001) return b.score - a.score;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  // Diversity pass:
  // 1) No more than 2 stories in a row sharing a primary topic
  // 2) Roughly 1 in 5 stories from outside the user's matched topics
  const remaining = [...scored];
  const result: RankedStory[] = [];
  let recentPrimaryTopics: StoryTopic[] = [];

  while (remaining.length > 0) {
    const wantOutsideSlot = (result.length + 1) % 5 === 0;

    let chosenIndex = -1;

    if (wantOutsideSlot) {
      chosenIndex = remaining.findIndex(
        (item) => item.isOutsideMatches && !violatesTopicStreak(item.topics[0], recentPrimaryTopics)
      );
    }

    if (chosenIndex === -1) {
      chosenIndex = remaining.findIndex(
        (item) => !violatesTopicStreak(item.topics[0], recentPrimaryTopics)
      );
    }

    if (chosenIndex === -1) {
      chosenIndex = 0;
    }

    const [picked] = remaining.splice(chosenIndex, 1);
    result.push({
      ...picked,
      whyReason: picked.whyReason ?? "Spunto dalla comunità",
    });

    recentPrimaryTopics = [...recentPrimaryTopics.slice(-1), picked.topics[0]];
  }

  return result;
}

function violatesTopicStreak(topic: StoryTopic, recent: StoryTopic[]): boolean {
  return recent.length === 2 && recent[0] === topic && recent[1] === topic;
}
