import { STORY_TOPICS, type StoryTopic } from "./constants";

const CONDITION_TO_TOPICS: Array<{ keywords: string[]; topics: StoryTopic[] }> = [
  { keywords: ["obesità", "obesita", "sovrappeso"], topics: ["Peso e alimentazione"] },
  { keywords: ["diabete", "glicemia"], topics: ["Diabete"] },
  {
    keywords: ["ipertensione", "pressione alta", "malattie cardiache", "cardiopatia", "cuore"],
    topics: ["Cuore e pressione"],
  },
  {
    keywords: ["artrosi", "osteoporosi", "artrite"],
    topics: ["Movimento", "Cadute e incidenti"],
  },
  {
    keywords: ["asma", "bpco", "broncopneumopatia"],
    topics: ["Fumo", "Movimento"],
  },
  { keywords: ["insonnia", "apnee notturne"], topics: ["Sonno"] },
  { keywords: ["ansia", "depressione", "stress"], topics: ["Stress e umore"] },
];

export function mapConditionsToTopics(conditions: string[]): StoryTopic[] {
  const matched = new Set<StoryTopic>();

  for (const rawCondition of conditions) {
    const normalized = rawCondition.trim().toLowerCase();
    if (!normalized) continue;

    for (const entry of CONDITION_TO_TOPICS) {
      if (entry.keywords.some((kw) => normalized.includes(kw))) {
        for (const topic of entry.topics) {
          matched.add(topic);
        }
      }
    }
  }

  return STORY_TOPICS.filter((topic) => matched.has(topic));
}
