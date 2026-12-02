import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Bookmark, CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { getOptionalUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { GuestSavedButton, NotizieGuestProvider } from "./_components/guest-context";
import { DemoPersonaPicker } from "./_demo/persona-picker"; // TEMPORARY DEMO: remove with the _demo folder.
import { LatestNews } from "./_components/latest-news";
import { MedicalNote } from "./_components/medical-note";
import { NewsGrid, NewsGridSkeleton } from "./_components/news-grid";
import { TopicFilter } from "./_components/topic-filter";
import { articleToCard, filterCurated, getCuratedItems, tipToCard } from "./_lib/curated";
import { buildHref, firstParam } from "./_lib/format";
import { buildActiveTopics } from "./_lib/matching";
import { getReadingState } from "./_lib/reading-state";
import { STARTER_TOPICS } from "./_lib/topics";
import { NO_TOPICS, getUserTopics } from "./_lib/user-topics";

export const metadata: Metadata = { title: "Notizie" };

const NEWS_LIMIT = 8;
const NEWS_LIMIT_MORE = 30;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function NotiziePage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  // Guests read Notizie too: general news (no personal topics), nothing saved or marked as read.
  const user = await getOptionalUser();
  const supabase = await createClient();

  const [userTopics, curated, reading] = await Promise.all([
    user ? getUserTopics(user.id) : NO_TOPICS,
    getCuratedItems(supabase),
    user ? getReadingState(supabase, user.id) : { saved: new Set<string>(), read: new Set<string>() },
  ]);

  // Query string: ?argomento=<id> filters, ?letti=nascosti hides read items, ?altre=1 shows more news.
  const myTopics = buildActiveTopics(userTopics);
  const selected = myTopics.find((t) => t.id === firstParam(params.argomento));
  const hideRead = firstParam(params.letti) === "nascosti";
  const showMore = firstParam(params.altre) === "1";

  const current = {
    argomento: selected?.id,
    letti: hideRead ? "nascosti" : undefined,
    altre: showMore ? "1" : undefined,
  };
  const hrefFor = (topicId?: string) => buildHref("/notizie", { ...current, argomento: topicId, altre: undefined });
  const toggleReadHref = buildHref("/notizie", { ...current, letti: hideRead ? undefined : "nascosti" });
  const moreHref = showMore ? undefined : buildHref("/notizie", { ...current, altre: "1" });

  const newsTopics = selected ? [selected] : myTopics;
  // With no topics yet, tips and articles fall back to a couple of topics that are useful to everyone.
  const curatedTopics =
    newsTopics.length > 0 ? newsTopics : buildActiveTopics({ codes: STARTER_TOPICS, freeText: [] });
  const notHidden = (key: string) => !(hideRead && reading.read.has(key));

  const matchedCurated = filterCurated(curated.items, curatedTopics);
  const tips = matchedCurated
    .filter((m) => m.item.kind === "consiglio")
    .map((m) => tipToCard(m.item, newsTopics.length > 0 ? m.topicLabels : []))
    .filter((card) => notHidden(card.key));
  const articles = matchedCurated
    .filter((m) => m.item.kind === "approfondimento")
    .map((m) => articleToCard(m.item, newsTopics.length > 0 ? m.topicLabels : []))
    .filter((card) => notHidden(card.key));

  return (
    <NotizieGuestProvider isGuest={!user}>
      <PageHeader
        title="Notizie"
        description="Notizie, consigli e approfondimenti sugli argomenti di salute che ti riguardano."
        actions={
          user ? (
            <Button asChild variant="outline">
              <Link href="/notizie/salvati">
                <Bookmark aria-hidden="true" />
                Da leggere dopo ({reading.saved.size})
              </Link>
            </Button>
          ) : (
            <GuestSavedButton />
          )
        }
      />

      {/* TEMPORARY DEMO: remove the next line with the _demo folder. Members only. */}
      {user && <DemoPersonaPicker />}

      <TopicFilter
        topics={myTopics}
        selectedId={selected?.id}
        hrefFor={hrefFor}
        hideRead={hideRead}
        toggleReadHref={toggleReadHref}
      />

      <MedicalNote className="mb-10" />

      <div className="space-y-12">
        <section aria-labelledby="news-title">
          <h2 id="news-title" className="mb-2 text-2xl leading-snug font-bold sm:text-3xl">
            Ultime notizie
          </h2>
          <p className="mb-6 text-muted-foreground">
            {newsTopics.length > 0
              ? "Ricerca, nuove cure e novità dalle istituzioni sanitarie, dalla più recente."
              : "Le ultime notizie di salute, dalla più recente."}
          </p>
          <Suspense
            key={`${selected?.id ?? "tutti"}-${hideRead}-${showMore}`}
            fallback={<NewsGridSkeleton />}
          >
            <LatestNews
              topics={newsTopics}
              reading={reading}
              hideRead={hideRead}
              limit={showMore ? NEWS_LIMIT_MORE : NEWS_LIMIT}
              moreHref={moreHref}
            />
          </Suspense>
        </section>

        <section aria-labelledby="tips-title">
          <h2 id="tips-title" className="mb-2 text-2xl leading-snug font-bold sm:text-3xl">
            {newsTopics.length > 0 ? "Consigli per ogni giorno" : "Consigli utili per tutti"}
          </h2>
          <p className="mb-6 text-muted-foreground">
            Piccoli gesti per vivere meglio, presi da fonti sanitarie pubbliche. Ogni consiglio ha il link alla sua
            fonte.
          </p>
          {curated.error ? (
            <CuratedUnavailable />
          ) : tips.length > 0 ? (
            <NewsGrid items={tips} reading={reading} />
          ) : (
            <p className="text-muted-foreground">
              {hideRead ? "Hai già letto tutti i consigli su questi argomenti." : "Per ora non ci sono consigli su questo argomento."}
            </p>
          )}
        </section>

        <section aria-labelledby="articles-title">
          <h2 id="articles-title" className="mb-2 text-2xl leading-snug font-bold sm:text-3xl">
            Approfondimenti
          </h2>
          <p className="mb-6 text-muted-foreground">
            Per capire meglio: un riassunto semplice e il link alla pagina completa dell’istituzione sanitaria.
          </p>
          {curated.error ? (
            <CuratedUnavailable />
          ) : articles.length > 0 ? (
            <NewsGrid items={articles} reading={reading} />
          ) : (
            <p className="text-muted-foreground">
              {hideRead
                ? "Hai già letto tutti gli approfondimenti su questi argomenti."
                : "Per ora non ci sono approfondimenti su questo argomento."}
            </p>
          )}
        </section>
      </div>
    </NotizieGuestProvider>
  );
}

function CuratedUnavailable() {
  return (
    <p className="flex items-start gap-2 font-bold text-warning-strong">
      <CircleAlert aria-hidden="true" className="mt-1 size-5 shrink-0" />
      Non riusciamo a caricare questi contenuti in questo momento. Riprova più tardi.
    </p>
  );
}
