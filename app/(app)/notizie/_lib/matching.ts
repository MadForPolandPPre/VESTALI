// Decides which news, tips and articles match a person's topics.
// Pure functions only (no Next.js, no database), so they are easy to test.

import { getTopic, type TopicCode } from "./topics";
import type { UserTopics } from "./types";

/**
 * Lowercase, accents removed, everything that is not a letter or digit turned into a space,
 * with a space at both ends so whole-word checks are simple `includes` calls.
 */
export function normalizeText(text: string): string {
  const plain = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return ` ${plain} `;
}

/** `normalized` must come from normalizeText. "abc*" matches words starting with abc; "abc" whole words only. */
export function keywordMatches(normalized: string, keyword: string): boolean {
  if (keyword.endsWith("*")) return normalized.includes(` ${keyword.slice(0, -1)}`);
  return normalized.includes(` ${keyword} `);
}

function anyMatch(normalized: string, keywords: readonly string[] = []) {
  return keywords.some((k) => keywordMatches(normalized, k));
}

export type ActiveTopic = {
  /** The topic code, or "libero-<n>" for words the person wrote. Used in the ?argomento= filter. */
  id: string;
  label: string;
  kind: "fixed" | "free";
  code?: TopicCode;
  test: (normalized: string) => boolean;
};

export function fixedTopicMatches(code: TopicCode, normalized: string): boolean {
  const topic = getTopic(code);
  if (anyMatch(normalized, topic.strong)) return true;
  return anyMatch(normalized, topic.broad) && !anyMatch(normalized, topic.exclude);
}

// Words too common to say anything about a topic.
const STOPWORDS = new Set(
  (
    "alla alle allo agli dalla dalle dallo dagli della delle dello degli nella nelle nello negli " +
    "sulla sulle sullo sugli come cosa sono sempre molto poco anche ancora dopo prima quando " +
    "questo questa quello quella perche senza sotto sopra mio mia miei mie tuo tua suoi " +
    "problema problemi malattia malattie disturbo disturbi salute male dolori"
  ).split(" "),
);

// A few Italian words with their English equivalents, so free text also finds English news.
// Keys are normalised Italian words; values follow the keyword rules above.
const ENGLISH_EQUIVALENTS: Record<string, string[]> = {
  colesterolo: ["cholesterol"],
  sonno: ["sleep*", "insomni*"],
  insonnia: ["insomni*", "sleep*"],
  solitudine: ["loneliness", "social isolation"],
  artrosi: ["osteoarthritis", "arthritis"],
  artrite: ["arthritis"],
  ictus: ["stroke", "strokes"],
  rene: ["kidney*", "renal"],
  reni: ["kidney*", "renal"],
  fegato: ["liver"],
  tiroide: ["thyroid*"],
  emicrania: ["migraine*"],
  parkinson: ["parkinson*"],
  psoriasi: ["psoriasis"],
  celiachia: ["coeliac", "celiac"],
  glicemia: ["blood sugar", "glucose"],
  schiena: ["back pain"],
  fumo: ["smoking", "tobacco"],
  alcol: ["alcohol"],
  vaccino: ["vaccin*"],
  vaccini: ["vaccin*"],
  influenza: ["influenza", "flu"],
  piedi: ["foot", "feet"],
  neuropatia: ["neuropathy"],
  menopausa: ["menopause"],
  prostata: ["prostate"],
  seno: ["breast"],
  pelle: ["skin"],
  denti: ["teeth", "dental", "oral health"],
};

/** Matcher for words someone wrote, e.g. "glicemia la notte" or "colesterolo". */
export function buildFreeTextMatcher(text: string): ((normalized: string) => boolean) | null {
  const phrase = normalizeText(text).trim();
  if (!phrase) return null;

  const words = phrase.split(" ").filter((w) => w.length >= 4 && !STOPWORDS.has(w));
  // Long words are specific enough on their own; we match their stem so plurals also count
  // ("glicemia" → "glicemi*" also finds "glicemie").
  const specific = words.filter((w) => w.length >= 6).map((w) => `${w.replace(/[aeiou]$/, "")}*`);
  const english = words.flatMap((w) => ENGLISH_EQUIVALENTS[w] ?? []);

  return (normalized: string) => {
    if (normalized.includes(` ${phrase} `)) return true;
    if (specific.length > 0 && anyMatch(normalized, specific)) return true;
    if (english.length > 0 && anyMatch(normalized, english)) return true;
    // Only short words (e.g. "asma", "reni"): all of them must appear.
    if (specific.length === 0 && words.length > 0) return words.every((w) => keywordMatches(normalized, w));
    return false;
  };
}

/** The person's topics, in a form ready for matching and for the filter chips. */
export function buildActiveTopics(user: UserTopics): ActiveTopic[] {
  const fixed: ActiveTopic[] = user.codes.map((code) => ({
    id: code,
    label: getTopic(code).label,
    kind: "fixed",
    code,
    test: (normalized) => fixedTopicMatches(code, normalized),
  }));

  const free: ActiveTopic[] = [];
  user.freeText.forEach((text, index) => {
    const test = buildFreeTextMatcher(text);
    if (test) free.push({ id: `libero-${index + 1}`, label: text, kind: "free", test });
  });

  return [...fixed, ...free];
}

/** Which of `topics` this text is about. */
export function matchTopics(text: string, topics: readonly ActiveTopic[]): ActiveTopic[] {
  const normalized = normalizeText(text);
  return topics.filter((t) => t.test(normalized));
}
