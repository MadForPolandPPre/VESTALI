export const STORY_TYPES = [
  "Il mio percorso",
  "Convivere con...",
  "Cosa avrei voluto sapere",
  "Prevenzione",
  "Accanto a chi amo",
] as const;

export type StoryType = (typeof STORY_TYPES)[number];

export const STORY_TOPICS = [
  "Movimento",
  "Peso e alimentazione",
  "Sonno",
  "Fumo",
  "Alcol",
  "Stress e umore",
  "Cuore e pressione",
  "Diabete",
  "Cadute e incidenti",
  "Caldo",
  "Solitudine",
  "Screening e controlli",
  "Caregiving",
] as const;

export type StoryTopic = (typeof STORY_TOPICS)[number];

export const REPORT_REASONS = [
  "falsi consigli medici",
  "pubblicità",
  "offensivo",
  "altro",
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export type StoryStatus = "published" | "in_revisione" | "hidden";

export interface StoryRecord {
  id: string;
  /** True for the logged-in user's own stories. Stories never carry author_id (see published_stories()). */
  is_mine: boolean;
  author_signature: string;
  is_over_50: boolean;
  written_on_behalf: boolean;
  behalf_name: string | null;
  behalf_consent: boolean;
  story_type: StoryType;
  topics: StoryTopic[];
  body: string;
  tip: string | null;
  status: StoryStatus;
  moderation_reason: string | null;
  helpful_count: number;
  created_at: string;
  updated_at: string;
}
