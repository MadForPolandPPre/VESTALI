import type { TopicCode } from "./topics";

/**
 * What Notizie needs to know about a person: topics from the fixed list,
 * plus optional words they wrote themselves (for anything not in the list).
 * Where this comes from is decided in one place only: `user-topics.ts`.
 */
export type UserTopics = {
  codes: TopicCode[];
  freeText: string[];
};

export type ItemKind = "notizia" | "consiglio" | "approfondimento";
export type Lang = "it" | "en";

/** Everything a card needs. Plain data, so it can be passed to client components. */
export type CardItem = {
  /** Stable id used for "saved" and "read": the article URL, or "curated:<slug>". */
  key: string;
  kind: ItemKind;
  title: string;
  summary: string;
  /** External URL (opens in a new tab) or an internal path. */
  href: string;
  external: boolean;
  /** Visible text of the main link, e.g. "Leggi su ANSA". */
  linkLabel: string;
  sourceName: string;
  /** Language of the original page behind the link. */
  sourceLang: Lang;
  /** Language of the title and summary shown on the card. */
  textLang: Lang;
  /** True when title and summary were machine-translated from English. */
  translated: boolean;
  /** Already formatted on the server, e.g. "Pubblicata il 1 dicembre 2026". */
  dateLabel?: string;
  dateTime?: string;
  topicLabels: string[];
  /** Link stored when the item is saved, if different from `href` (e.g. our article page, not its source). */
  savedHref?: string;
};

/** The part of an item stored when someone saves it, so it stays readable after it leaves the feeds. */
export type ItemSnapshot = {
  key: string;
  kind: ItemKind;
  title: string;
  url: string;
  sourceName: string;
  lang: Lang;
};

export function toSnapshot(item: CardItem): ItemSnapshot {
  return {
    key: item.key,
    kind: item.kind,
    title: item.title,
    url: item.savedHref ?? item.href,
    sourceName: item.sourceName,
    lang: item.sourceLang,
  };
}
