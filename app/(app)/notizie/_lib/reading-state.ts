// What the person has saved for later and what they have already read.

import type { createClient } from "@/lib/supabase/server";
import type { ItemKind, Lang } from "./types";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

export type ReadingState = {
  saved: Set<string>;
  read: Set<string>;
};

export type SavedItem = {
  key: string;
  kind: ItemKind;
  title: string;
  url: string;
  sourceName: string;
  lang: Lang;
  savedAt: string;
};

// Plenty for one person; keeps the query bounded.
const MAX_ROWS = 2000;

/** RLS limits both tables to the person's own rows; the user_id filter is a second safety net. */
export async function getReadingState(supabase: SupabaseServerClient, userId: string): Promise<ReadingState> {
  const [saved, read] = await Promise.all([
    supabase.from("news_saved").select("item_key").eq("user_id", userId).limit(MAX_ROWS),
    supabase.from("news_read").select("item_key").eq("user_id", userId).limit(MAX_ROWS),
  ]);
  if (saved.error) console.error("[notizie] Could not load saved items:", saved.error.message);
  if (read.error) console.error("[notizie] Could not load read items:", read.error.message);
  return {
    saved: new Set(((saved.data ?? []) as { item_key: string }[]).map((r) => r.item_key)),
    read: new Set(((read.data ?? []) as { item_key: string }[]).map((r) => r.item_key)),
  };
}

export async function getSavedItems(
  supabase: SupabaseServerClient,
  userId: string,
): Promise<{ items: SavedItem[]; error: boolean }> {
  const { data, error } = await supabase
    .from("news_saved")
    .select("item_key, kind, title, url, source_name, lang, saved_at")
    .eq("user_id", userId)
    .order("saved_at", { ascending: false })
    .limit(MAX_ROWS);
  if (error) {
    console.error("[notizie] Could not load saved items:", error.message);
    return { items: [], error: true };
  }
  type Row = { item_key: string; kind: ItemKind; title: string; url: string; source_name: string; lang: Lang; saved_at: string };
  return {
    items: ((data ?? []) as Row[]).map((r) => ({
      key: r.item_key,
      kind: r.kind,
      title: r.title,
      url: r.url,
      sourceName: r.source_name,
      lang: r.lang,
      savedAt: r.saved_at,
    })),
    error: false,
  };
}
