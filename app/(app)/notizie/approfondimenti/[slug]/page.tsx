import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Card } from "@/components/shared/card";
import { PageHeader } from "@/components/shared/page-header";
import { getOptionalUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { NotizieGuestProvider } from "../../_components/guest-context";
import { MedicalNote } from "../../_components/medical-note";
import { LanguageNote } from "../../_components/news-card";
import { NewsGrid } from "../../_components/news-grid";
import { articlePath, curatedKey, getCuratedArticle, getCuratedItems, tipToCard } from "../../_lib/curated";
import { formatItalianDate } from "../../_lib/format";
import { getReadingState } from "../../_lib/reading-state";
import { getTopic } from "../../_lib/topics";
import type { CardItem } from "../../_lib/types";
import { ArticleActions } from "./article-actions";

type Params = Promise<{ slug: string }>;

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  if (!SLUG.test(slug)) return { title: "Approfondimento" };
  const supabase = await createClient();
  const article = await getCuratedArticle(supabase, slug);
  return { title: article?.title ?? "Approfondimento" };
}

export default async function ApprofondimentoPage({ params }: { params: Params }) {
  const { slug } = await params;
  if (!SLUG.test(slug)) notFound();

  // Guests can read articles; saving and read marks open the login dialog.
  const user = await getOptionalUser();
  const supabase = await createClient();

  const [article, curated, reading] = await Promise.all([
    getCuratedArticle(supabase, slug),
    getCuratedItems(supabase),
    user ? getReadingState(supabase, user.id) : { saved: new Set<string>(), read: new Set<string>() },
  ]);
  if (!article) notFound();

  const topicLabels = article.topics.map((code) => getTopic(code).label);
  const english = article.sourceLang === "en";

  // Same key as the card on the list, so "saved" and "read" are shared between the two.
  const item: CardItem = {
    key: curatedKey(article.slug),
    kind: "approfondimento",
    title: article.title,
    summary: article.summary,
    href: article.sourceUrl,
    external: true,
    linkLabel: `Leggi la pagina completa su ${article.sourceName}`,
    sourceName: article.sourceName,
    sourceLang: article.sourceLang,
    textLang: "it",
    translated: false,
    topicLabels,
    savedHref: articlePath(article.slug),
  };

  const relatedTips = curated.items
    .filter((c) => c.kind === "consiglio" && c.topics.some((t) => article.topics.includes(t)))
    .slice(0, 4)
    .map((c) => tipToCard(c, c.topics.filter((t) => article.topics.includes(t)).map((t) => getTopic(t).label)));

  const paragraphs = (article.body ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <NotizieGuestProvider isGuest={!user}>
      <p className="mb-4">
        <Link
          href="/notizie"
          className="inline-flex min-h-11 items-center gap-2 font-bold text-primary-strong underline decoration-secondary decoration-2 underline-offset-4 hover:text-foreground hover:decoration-primary-strong"
        >
          <ArrowLeft aria-hidden="true" className="size-5" />
          Torna alle notizie
        </Link>
      </p>

      <PageHeader title={article.title} description={article.summary} />

      <div className="grid max-w-3xl gap-8">
        <div>
          <p className="text-muted-foreground">
            Argomenti: {topicLabels.join(", ")} · Fonte: {article.sourceName} · Pagina verificata il{" "}
            <time dateTime={article.checkedOn}>{formatItalianDate(article.checkedOn)}</time>
          </p>
          <LanguageNote item={item} />
        </div>

        {paragraphs.length > 0 && (
          <Card title="In parole semplici">
            <div className="space-y-4">
              {paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </Card>
        )}

        {article.keyPoints.length > 0 && (
          <Card title="Da ricordare">
            <ul className="list-disc space-y-2 pl-6">
              {article.keyPoints.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </Card>
        )}

        <section aria-labelledby="source-title">
          <h2 id="source-title" className="mb-2 text-2xl leading-snug font-bold">
            La fonte completa
          </h2>
          <p className="mb-4 text-muted-foreground">
            Questo è un nostro riassunto. Per tutti i dettagli leggi la pagina originale
            {english ? ", che è in inglese." : "."}
          </p>
          <ArticleActions
            item={item}
            initialSaved={reading.saved.has(item.key)}
            initialRead={reading.read.has(item.key)}
          />
        </section>

        <MedicalNote />
      </div>

      {relatedTips.length > 0 && (
        <section aria-labelledby="related-title" className="mt-12">
          <h2 id="related-title" className="mb-6 text-2xl leading-snug font-bold sm:text-3xl">
            Consigli sullo stesso argomento
          </h2>
          <NewsGrid items={relatedTips} reading={reading} />
        </section>
      )}
    </NotizieGuestProvider>
  );
}
