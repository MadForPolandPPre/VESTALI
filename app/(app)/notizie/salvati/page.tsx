import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Bookmark, CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { createClient } from "@/lib/supabase/server";
import { NewsGrid } from "../_components/news-grid";
import { articleToCard, curatedKey, getCuratedItems, tipToCard, type CuratedItem } from "../_lib/curated";
import { formatItalianDate } from "../_lib/format";
import { getReadingState, getSavedItems, type SavedItem } from "../_lib/reading-state";
import type { CardItem } from "../_lib/types";

export const metadata: Metadata = { title: "Da leggere dopo" };

const LINK_LABELS: Record<SavedItem["kind"], string> = {
  notizia: "Leggi la notizia",
  consiglio: "Vai alla fonte",
  approfondimento: "Leggi l’approfondimento",
};

function toCard(item: SavedItem, curated: Map<string, CuratedItem>): CardItem {
  const savedLabel = { dateLabel: `Salvato il ${formatItalianDate(item.savedAt)}`, dateTime: item.savedAt };

  // Our own tips and articles: show their current text, not just the saved title.
  const current = curated.get(item.key);
  if (current) {
    const card = current.kind === "consiglio" ? tipToCard(current, []) : articleToCard(current, []);
    return { ...card, ...savedLabel };
  }

  const external = !item.url.startsWith("/");
  return {
    key: item.key,
    kind: item.kind,
    title: item.title,
    summary: "",
    href: item.url,
    external,
    linkLabel: LINK_LABELS[item.kind],
    sourceName: item.sourceName,
    sourceLang: item.lang,
    // Saved news keeps the title as it was shown; for English sources it may be in English.
    textLang: item.kind === "notizia" ? item.lang : "it",
    translated: false,
    topicLabels: [],
    ...savedLabel,
  };
}

export default async function SalvatiPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/accedi");

  const [{ items, error }, reading, curated] = await Promise.all([
    getSavedItems(supabase, user.id),
    getReadingState(supabase, user.id),
    getCuratedItems(supabase),
  ]);
  const curatedByKey = new Map(curated.items.map((c) => [curatedKey(c.slug), c]));

  return (
    <>
      <p className="mb-4">
        <Link
          href="/notizie"
          className="inline-flex min-h-11 items-center gap-2 font-bold text-primary-strong underline decoration-secondary decoration-2 underline-offset-4 hover:text-foreground hover:decoration-primary-strong"
        >
          <ArrowLeft aria-hidden="true" className="size-5" />
          Torna alle notizie
        </Link>
      </p>
      <PageHeader title="Da leggere dopo" description="Le notizie, i consigli e gli approfondimenti che hai salvato." />

      {error ? (
        <p className="flex items-start gap-2 font-bold text-warning-strong">
          <CircleAlert aria-hidden="true" className="mt-1 size-5 shrink-0" />
          Non riusciamo a caricare i tuoi salvataggi in questo momento. Riprova più tardi.
        </p>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="Non hai ancora salvato nulla"
          description="Premi «Salva per dopo» su una notizia, un consiglio o un approfondimento per ritrovarlo qui."
          action={
            <Button asChild>
              <Link href="/notizie">Vai alle notizie</Link>
            </Button>
          }
        />
      ) : (
        <NewsGrid items={items.map((i) => toCard(i, curatedByKey))} reading={reading} />
      )}
    </>
  );
}
