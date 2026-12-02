// Curated tips and in-depth articles, stored in the news_curated table.
// Every row points to a real page of a public health source (ISS / ISSalute, WHO).

import type { createClient } from "@/lib/supabase/server";
import { formatItalianDate } from "./format";
import { normalizeText, type ActiveTopic } from "./matching";
import { isTopicCode, type TopicCode } from "./topics";
import type { CardItem, Lang } from "./types";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

export type CuratedItem = {
  slug: string;
  kind: "consiglio" | "approfondimento";
  topics: TopicCode[];
  title: string;
  summary: string;
  body: string | null;
  keyPoints: string[];
  sourceName: string;
  sourceUrl: string;
  sourceLang: Lang;
  checkedOn: string;
};

type CuratedRow = {
  slug: string;
  kind: "consiglio" | "approfondimento";
  topics: string[];
  title: string;
  summary: string;
  body: string | null;
  key_points: string[] | null;
  source_name: string;
  source_url: string;
  source_lang: Lang;
  checked_on: string;
};

const COLUMNS = "slug, kind, topics, title, summary, body, key_points, source_name, source_url, source_lang, checked_on";

function fromRow(row: CuratedRow): CuratedItem {
  return {
    slug: row.slug,
    kind: row.kind,
    topics: row.topics.filter(isTopicCode),
    title: row.title,
    summary: row.summary,
    body: row.body,
    keyPoints: row.key_points ?? [],
    sourceName: row.source_name,
    sourceUrl: row.source_url,
    sourceLang: row.source_lang,
    checkedOn: row.checked_on,
  };
}

export async function getCuratedItems(supabase: SupabaseServerClient): Promise<{ items: CuratedItem[]; error: boolean }> {
  const { data, error } = await supabase
    .from("news_curated")
    .select(COLUMNS)
    .order("sort_order", { ascending: true })
    .order("slug", { ascending: true });
  if (error) {
    console.error("[notizie] Could not load news_curated (has the Notizie migration been run?):", error.message);
    return { items: [], error: true };
  }
  return { items: ((data ?? []) as CuratedRow[]).map(fromRow), error: false };
}

export async function getCuratedArticle(supabase: SupabaseServerClient, slug: string): Promise<CuratedItem | null> {
  const { data, error } = await supabase
    .from("news_curated")
    .select(COLUMNS)
    .eq("slug", slug)
    .eq("kind", "approfondimento")
    .maybeSingle<CuratedRow>();
  if (error) console.error("[notizie] Could not load article:", error.message);
  return data ? fromRow(data) : null;
}

/** Curated items about at least one of `topics`, with the labels of the topics they match. */
export function filterCurated(items: readonly CuratedItem[], topics: readonly ActiveTopic[]) {
  return items
    .map((item) => {
      let normalized: string | undefined;
      const matched = topics.filter((t) => {
        if (t.kind === "fixed") return t.code !== undefined && item.topics.includes(t.code);
        normalized ??= normalizeText(`${item.title} ${item.summary} ${item.body ?? ""}`);
        return t.test(normalized);
      });
      return { item, topicLabels: matched.map((t) => t.label) };
    })
    .filter((m) => m.topicLabels.length > 0);
}

export function curatedKey(slug: string) {
  return `curated:${slug}`;
}

export function articlePath(slug: string) {
  return `/notizie/approfondimenti/${slug}`;
}

/** A tip shows its whole text on the card; its link goes to the source page. */
export function tipToCard(item: CuratedItem, topicLabels: string[]): CardItem {
  return {
    key: curatedKey(item.slug),
    kind: "consiglio",
    title: item.title,
    summary: item.summary,
    href: item.sourceUrl,
    external: true,
    linkLabel: `Fonte: ${item.sourceName}`,
    sourceName: item.sourceName,
    sourceLang: item.sourceLang,
    textLang: "it",
    translated: false,
    topicLabels,
  };
}

/** An in-depth article card links to its page inside the app, which links on to the source. */
export function articleToCard(item: CuratedItem, topicLabels: string[]): CardItem {
  return {
    key: curatedKey(item.slug),
    kind: "approfondimento",
    title: item.title,
    summary: item.summary,
    href: articlePath(item.slug),
    external: false,
    linkLabel: "Leggi l’approfondimento",
    sourceName: item.sourceName,
    sourceLang: item.sourceLang,
    textLang: "it",
    translated: false,
    dateLabel: `Fonte verificata il ${formatItalianDate(item.checkedOn)}`,
    dateTime: item.checkedOn,
    topicLabels,
  };
}
