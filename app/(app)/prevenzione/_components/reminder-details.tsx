import { CalendarPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ItemCode, ItemGroup } from "../_lib/catalog";
import { formatYearMonth } from "../_lib/format";
import { canAddToCalendar, type ReminderView } from "../_lib/schedule";
import { StatusBadge } from "./badges";

/** The facts of one reminder: status, last time, next time, and what to do. Used in the list and in each card. */
export function ReminderFacts({ view, group }: { view: ReminderView; group: ItemGroup }) {
  let nextLabel: string | null = null;
  let nextValue: string | null = null;
  if (view.next) {
    if (view.campaignOpen) {
      nextLabel = "Questa stagione:";
      nextValue = `la campagna è in corso da ${formatYearMonth(view.next)}`;
    } else if (view.status === "now") {
      nextLabel = "Prossima volta:";
      nextValue = `era prevista per ${formatYearMonth(view.next)}`;
    } else {
      nextLabel = "Prossima volta:";
      nextValue = formatYearMonth(view.next);
    }
  }

  return (
    <div className="space-y-2">
      <StatusBadge status={view.status} />
      <dl className="grid gap-1 sm:grid-cols-[auto_1fr] sm:gap-x-4">
        <dt className="font-bold">Ultima volta:</dt>
        <dd>{formatYearMonth(view.lastDone)}</dd>
        {nextLabel && (
          <>
            <dt className="font-bold">{nextLabel}</dt>
            <dd>{nextValue}</dd>
          </>
        )}
      </dl>
      {view.note && <p className="text-muted-foreground">{view.note}</p>}
      {view.status === "now" && (
        <p className="text-muted-foreground">
          {group === "screening"
            ? "Se non hai ricevuto la lettera di invito, chiedi alla tua ASL o al medico di famiglia."
            : "Chiedi al medico di famiglia, in farmacia o alla ASL dove farlo."}
        </p>
      )}
    </div>
  );
}

/** Downloads a calendar file for the next date. A plain link: it points to a file, not a page. */
export function CalendarLink({ code, view, title }: { code: ItemCode; view: ReminderView; title: string }) {
  if (!canAddToCalendar(view)) return null;
  return (
    <Button asChild variant="secondary">
      <a href={`/prevenzione/calendario/${code}`}>
        <CalendarPlus aria-hidden="true" />
        Aggiungi al calendario
        <span className="sr-only">
          : {title}, {formatYearMonth(view.next)} (scarica un file per il calendario)
        </span>
      </a>
    </Button>
  );
}
