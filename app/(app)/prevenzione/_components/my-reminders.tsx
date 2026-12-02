import Link from "next/link";
import { ArrowDown, CalendarPlus, LockKeyhole } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { withReturnTo } from "@/lib/return-to";
import type { PreventionItem } from "../_lib/catalog";
import { canAddToCalendar, type ReminderView } from "../_lib/schedule";
import { UnavailableNote } from "./notes";
import { CalendarLink, ReminderFacts } from "./reminder-details";

export type ReminderEntry = { item: PreventionItem; view: ReminderView };

/** Summary of the user's reminders, most urgent first. Editing happens in each card below. */
export function MyReminders({
  entries,
  unavailable,
  isGuest,
}: {
  entries: ReminderEntry[];
  unavailable: boolean;
  isGuest: boolean;
}) {
  return (
    <section aria-labelledby="promemoria-titolo" className="space-y-4">
      <h2 id="promemoria-titolo" className="text-2xl leading-snug font-bold sm:text-3xl">
        I tuoi promemoria
      </h2>
      <p className="flex items-start gap-2 text-muted-foreground">
        <LockKeyhole aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
        Solo tu puoi vedere i tuoi promemoria.
      </p>

      {isGuest ? (
        <EmptyState
          icon={CalendarPlus}
          title="Salva i tuoi promemoria"
          description="Con un account puoi segnare quando hai fatto l’ultimo esame o vaccino e sapere quando è prevista la prossima volta. È gratuito."
          action={
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link href={withReturnTo("/registrati", "/prevenzione")}>Registrati</Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href={withReturnTo("/accedi", "/prevenzione")}>Ho già un account</Link>
              </Button>
            </div>
          }
        />
      ) : unavailable ? (
        <UnavailableNote>Non riusciamo a caricare i tuoi promemoria in questo momento. Riprova più tardi.</UnavailableNote>
      ) : entries.length === 0 ? (
        <EmptyState
          icon={CalendarPlus}
          title="Nessun promemoria per ora"
          description="In ogni scheda qui sotto puoi segnare quando hai fatto l’ultimo esame o vaccino. Ti diremo quando è prevista la prossima volta."
          action={
            <Button asChild size="lg">
              <a href="#screening-titolo">
                <ArrowDown aria-hidden="true" />
                Vedi esami e vaccini
              </a>
            </Button>
          }
        />
      ) : (
        <>
          <ul className="grid gap-4 md:grid-cols-2">
            {entries.map(({ item, view }) => (
              <li key={item.code} className="space-y-4 rounded-xl border border-border bg-card p-5 sm:p-6">
                <h3 className="text-xl leading-snug font-bold">{item.title}</h3>
                <ReminderFacts view={view} group={item.group} />
                <div className="flex flex-wrap gap-3">
                  <CalendarLink code={item.code} view={view} title={item.title} />
                  <Button asChild variant="outline">
                    <a href={`#${item.code}`}>
                      <ArrowDown aria-hidden="true" />
                      Cambia o elimina
                      <span className="sr-only">: {item.title}</span>
                    </a>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          {entries.some(({ view }) => canAddToCalendar(view)) && (
            <p className="text-muted-foreground">
              «Aggiungi al calendario» scarica un file: aprilo per salvare il promemoria nel calendario del
              telefono o del computer.
            </p>
          )}
        </>
      )}
    </section>
  );
}
