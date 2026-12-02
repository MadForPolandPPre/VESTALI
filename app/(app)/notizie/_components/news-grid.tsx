import type { ReadingState } from "../_lib/reading-state";
import type { CardItem } from "../_lib/types";
import { NewsCard } from "./news-card";

export function NewsGrid({ items, reading }: { items: CardItem[]; reading: ReadingState }) {
  return (
    <ul className="grid gap-6 md:grid-cols-2">
      {items.map((item) => (
        <li key={item.key}>
          <NewsCard item={item} initialSaved={reading.saved.has(item.key)} initialRead={reading.read.has(item.key)} />
        </li>
      ))}
    </ul>
  );
}

export function NewsGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div>
      <p role="status" className="mb-4 text-muted-foreground">
        Caricamento delle notizie…
      </p>
      <ul aria-hidden="true" className="grid gap-6 md:grid-cols-2">
        {Array.from({ length: count }, (_, i) => (
          <li key={i} className="h-64 animate-pulse rounded-xl border-2 border-border bg-card" />
        ))}
      </ul>
    </div>
  );
}
