import Link from "next/link";
import { SearchX, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { FEEDS } from "../_lib/feeds";
import type { ActiveTopic } from "../_lib/matching";
import { getLatestNews } from "../_lib/news";
import type { ReadingState } from "../_lib/reading-state";
import { isTranslationEnabled } from "../_lib/translate";
import { NewsGrid } from "./news-grid";

/** Live news from the RSS sources. Rendered inside <Suspense> so the rest of the page does not wait. */
export async function LatestNews({
  topics,
  reading,
  hideRead,
  limit,
  moreHref,
}: {
  topics: ActiveTopic[];
  reading: ReadingState;
  hideRead: boolean;
  limit: number;
  /** Link that shows more news; omitted when already showing more. */
  moreHref?: string;
}) {
  const { items, total, failedSources, sourceCount } = await getLatestNews({
    topics,
    limit,
    skipKeys: hideRead ? reading.read : undefined,
  });

  const allFailed = failedSources.length === sourceCount;
  const sourceNames = FEEDS.map((f) => f.shortName).join(", ");

  return (
    <>
      {items.length > 0 ? (
        <NewsGrid items={items} reading={reading} />
      ) : allFailed ? (
        <EmptyState
          icon={WifiOff}
          title="Non riusciamo a caricare le notizie"
          description="Le fonti non rispondono in questo momento. Riprova più tardi: intanto trovi consigli e approfondimenti qui sotto."
        />
      ) : (
        <EmptyState
          icon={SearchX}
          title={hideRead ? "Hai letto tutte le notizie recenti" : "Nessuna notizia recente su questi argomenti"}
          description={
            hideRead
              ? "Non ci sono notizie nuove da leggere. Torna nei prossimi giorni."
              : "Le fonti pubblicano spesso: torna nei prossimi giorni. Intanto trovi consigli e approfondimenti qui sotto."
          }
        />
      )}

      {moreHref && total > items.length && (
        <div className="mt-6">
          <Button asChild variant="outline">
            <Link href={moreHref} scroll={false}>
              Mostra altre notizie ({total - items.length})
            </Link>
          </Button>
        </div>
      )}

      <p className="mt-6 text-muted-foreground">
        Fonti: {sourceNames}. Aggiornate ogni 30 minuti.
        {!isTranslationEnabled() && " Le notizie delle fonti internazionali sono in inglese."}
        {failedSources.length > 0 && !allFailed && ` Al momento non rispondono: ${failedSources.join(", ")}.`}
      </p>
    </>
  );
}
