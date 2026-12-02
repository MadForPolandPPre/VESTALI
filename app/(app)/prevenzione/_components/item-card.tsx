import { MapPin, UserRoundCheck } from "lucide-react";
import { isForAge, type PreventionItem } from "../_lib/catalog";
import type { ReminderView, YearMonth } from "../_lib/schedule";
import { Badge } from "./badges";
import { SourceLink } from "./notes";
import { ReminderPanel } from "./reminder-panel";

/** One screening test or vaccine: who it is for, how often, how it works, the source and the user's reminder. */
export function ItemCard({
  item,
  age,
  view,
  today,
  showReminder,
  isGuest,
}: {
  item: PreventionItem;
  age: number | null;
  view: ReminderView | null;
  today: YearMonth;
  /** False when reminders can't be loaded: the card then shows only the information. */
  showReminder: boolean;
  /** Guests see the reminder button; tapping it opens "Serve un account". */
  isGuest: boolean;
}) {
  const titleId = `${item.code}-titolo`;
  const forAge = age !== null && isForAge(item, age);

  return (
    <article
      id={item.code}
      aria-labelledby={titleId}
      // A little space above the card when the page jumps to it from "I tuoi promemoria".
      className="scroll-mt-6 rounded-xl border border-border bg-card p-6 sm:p-8"
    >
      {(forAge || item.womenOnly) && (
        <div className="mb-3 flex flex-wrap gap-2">
          {forAge && (
            <Badge tone="primary">
              <UserRoundCheck aria-hidden="true" />
              Previsto alla tua età
            </Badge>
          )}
          {item.womenOnly && <Badge tone="neutral">Solo per le donne</Badge>}
        </div>
      )}

      <h3 id={titleId} className="text-2xl leading-snug font-bold">
        {item.title}
      </h3>
      <p className="mt-1 text-lg text-muted-foreground">{item.purpose}</p>

      <dl className="mt-4 grid gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr]">
        <dt className="font-bold">Per chi:</dt>
        <dd>{item.whoLabel}</dd>
        <dt className="font-bold">Quando:</dt>
        <dd>{item.frequencyLabel}</dd>
      </dl>

      <p className="mt-4">{item.how}</p>

      {item.regionalNote && (
        <p className="mt-3 flex gap-2 text-muted-foreground">
          <MapPin aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          {item.regionalNote}
        </p>
      )}

      <SourceLink source={item.source} />

      {showReminder && (
        <ReminderPanel code={item.code} title={item.title} group={item.group} view={view} today={today} isGuest={isGuest} />
      )}
    </article>
  );
}
