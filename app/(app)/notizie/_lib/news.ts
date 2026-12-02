// Live news from the RSS sources in feeds.ts, filtered by the person's topics.

import { FEEDS, FEED_REVALIDATE_SECONDS, MAX_NEWS_AGE_DAYS, type FeedSource } from "./feeds";
import { formatItalianDate } from "./format";
import { matchTopics, type ActiveTopic } from "./matching";
import { decodeFeedBytes, parseFeed, type FeedEntry } from "./rss";
import { isTranslationEnabled, translateToItalian } from "./translate";
import type { CardItem } from "./types";

const MAX_FEED_BYTES = 3 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 8000;

type SourcedEntry = FeedEntry & { source: FeedSource };

async function loadFeed(source: FeedSource): Promise<SourcedEntry[]> {
  const response = await fetch(source.url, {
    headers: {
      Accept: "application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.5",
      "User-Agent": "Mozilla/5.0 (compatible; NotizieSalute/0.1; non-commercial hackathon prototype)",
    },
    // Reuse the downloaded feed for 30 minutes, for everyone: sources are not asked on every visit.
    next: { revalidate: FEED_REVALIDATE_SECONDS },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const length = Number(response.headers.get("content-length") ?? 0);
  if (length > MAX_FEED_BYTES) throw new Error("feed too large");

  const bytes = await response.arrayBuffer();
  if (bytes.byteLength > MAX_FEED_BYTES) throw new Error("feed too large");
  const xml = decodeFeedBytes(bytes, response.headers.get("content-type"));
  return parseFeed(xml).map((entry) => ({ ...entry, source }));
}

export type LatestNewsResult = {
  items: CardItem[];
  /** Matching items in total, before the limit. */
  total: number;
  failedSources: string[];
  sourceCount: number;
};

/**
 * The most recent news about `topics`, newest first.
 * With no topics, returns the latest health news without filtering.
 * Never throws: a source that fails is listed in `failedSources` and the others are still used.
 */
export async function getLatestNews(options: {
  topics: readonly ActiveTopic[];
  limit: number;
  /** Items to leave out (e.g. already read), applied before the limit. */
  skipKeys?: ReadonlySet<string>;
}): Promise<LatestNewsResult> {
  const results = await Promise.allSettled(FEEDS.map(loadFeed));
  const failedSources: string[] = [];
  const entries: SourcedEntry[] = [];
  results.forEach((result, i) => {
    if (result.status === "fulfilled") entries.push(...result.value);
    else {
      failedSources.push(FEEDS[i].shortName);
      console.error(`[notizie] Feed ${FEEDS[i].id} failed:`, result.reason);
    }
  });

  const oldest = Date.now() - MAX_NEWS_AGE_DAYS * 86_400_000;
  const latest = Date.now() + 2 * 86_400_000; // tolerate small clock differences, drop nonsense future dates
  const seen = new Set<string>();

  const matched = entries
    .filter((e) => e.published && e.published.getTime() >= oldest && e.published.getTime() <= latest)
    .filter((e) => {
      if (seen.has(e.link) || options.skipKeys?.has(e.link)) return false;
      seen.add(e.link);
      return true;
    })
    .map((e) => ({ entry: e, topics: options.topics.length ? matchTopics(`${e.title} ${e.summary}`, options.topics) : [] }))
    .filter((m) => options.topics.length === 0 || m.topics.length > 0)
    .sort((a, b) => (b.entry.published as Date).getTime() - (a.entry.published as Date).getTime());

  const page = matched.slice(0, options.limit);
  const items = await toCards(page);

  return { items, total: matched.length, failedSources, sourceCount: FEEDS.length };
}

async function toCards(page: { entry: SourcedEntry; topics: ActiveTopic[] }[]): Promise<CardItem[]> {
  // Translate only what will be shown, in one request.
  const english = page.filter((m) => m.entry.source.lang === "en");
  const translations =
    english.length > 0 && isTranslationEnabled()
      ? await translateToItalian(english.flatMap((m) => [m.entry.title, m.entry.summary]))
      : null;
  const translatedByLink = new Map<string, { title: string; summary: string }>();
  if (translations) {
    english.forEach((m, i) => {
      translatedByLink.set(m.entry.link, { title: translations[2 * i], summary: translations[2 * i + 1] });
    });
  }

  return page.map(({ entry, topics }) => {
    const translated = translatedByLink.get(entry.link);
    const published = entry.published as Date;
    return {
      key: entry.link,
      kind: "notizia",
      title: translated?.title ?? entry.title,
      summary: translated?.summary ?? entry.summary,
      href: entry.link,
      external: true,
      linkLabel: `Leggi su ${entry.source.shortName}`,
      sourceName: entry.source.name,
      sourceLang: entry.source.lang,
      textLang: translated ? "it" : entry.source.lang,
      translated: Boolean(translated),
      dateLabel: `Pubblicata il ${formatItalianDate(published)}`,
      dateTime: published.toISOString(),
      topicLabels: topics.map((t) => t.label),
    } satisfies CardItem;
  });
}
