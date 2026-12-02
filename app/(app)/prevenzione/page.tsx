import type { Metadata } from "next";
import { ChevronDown } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { getOptionalUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ageInYears } from "@/lib/validation";
import { CONTENT_CHECKED_ON, ITEMS, isForAge, type ItemCode, type PreventionItem } from "./_lib/catalog";
import { formatIsoDay } from "./_lib/format";
import { getBirthDate, getReminders } from "./_lib/reminders";
import {
  compareReminders,
  computeReminder,
  currentYearMonth,
  type ReminderView,
  type YearMonth,
} from "./_lib/schedule";
import { ItemCard } from "./_components/item-card";
import { MyReminders, type ReminderEntry } from "./_components/my-reminders";
import { MedicalNote, RegionNote, VaccineNote } from "./_components/notes";

export const metadata: Metadata = { title: "Prevenzione" };

export default async function PrevenzionePage() {
  // Guests can read everything; reminders need an account (guest mode, see AGENTS.md).
  const user = await getOptionalUser();
  const isGuest = !user;

  let birthDate: string | null = null;
  let reminders = new Map<ItemCode, YearMonth>();
  let remindersError = false;
  if (user) {
    const supabase = await createClient();
    [birthDate, { reminders, error: remindersError }] = await Promise.all([
      getBirthDate(supabase, user.id),
      getReminders(supabase, user.id),
    ]);
  }
  const today = currentYearMonth();
  const age = birthDate ? ageInYears(birthDate) : null;

  const views = new Map<ItemCode, ReminderView>();
  for (const item of ITEMS) {
    const lastDone = reminders.get(item.code);
    if (lastDone) views.set(item.code, computeReminder(item, lastDone, today, birthDate));
  }
  const entries: ReminderEntry[] = ITEMS.flatMap((item) => {
    const view = views.get(item.code);
    return view ? [{ item, view }] : [];
  }).sort((a, b) => compareReminders(a.view, b.view));

  const shared = { age, views, today, showReminder: !remindersError, isGuest };

  return (
    <>
      <PageHeader
        title="Prevenzione"
        description="Gli esami gratuiti e i vaccini previsti per la tua età, con i promemoria che decidi tu."
      />

      <div className="space-y-12">
        <div className="max-w-3xl space-y-4">
          <p className="text-lg">
            {isGuest
              ? "Qui trovi gli esami gratuiti e i vaccini che il Servizio sanitario nazionale prevede per ogni età. Con un account vedi subito quelli per la tua età e puoi salvare i promemoria."
              : age !== null
              ? `Hai ${age} anni. Le schede con la scritta «Previsto alla tua età» sono quelle che il Servizio sanitario nazionale prevede per te.`
              : "Non riusciamo a leggere la tua data di nascita, quindi ti mostriamo tutti gli esami e i vaccini."}
          </p>
          <MedicalNote />
        </div>

        <MyReminders entries={entries} unavailable={remindersError} isGuest={isGuest} />

        <ItemSection
          id="screening-titolo"
          title="Screening gratuiti"
          intro="Esami gratuiti per scoprire presto alcuni tumori, quando si curano meglio. Di solito è la tua ASL a invitarti con una lettera."
          note={<RegionNote />}
          items={ITEMS.filter((i) => i.group === "screening")}
          emptyText="Alla tua età non sono previsti screening nazionali. Chiedi al tuo medico quali controlli sono utili per te."
          othersLabel="Altri screening, previsti per altre età"
          {...shared}
        />

        <ItemSection
          id="vaccini-titolo"
          title="Vaccini per adulti"
          intro="Alcuni vaccini servono anche da adulti. Questi sono quelli previsti in tutta Italia per gli adulti e per chi ha più di 60 anni."
          note={<VaccineNote />}
          items={ITEMS.filter((i) => i.group === "vaccino")}
          emptyText="Alla tua età non ci sono altri vaccini previsti per tutti. Chiedi al tuo medico se te ne servono."
          othersLabel="Altri vaccini, previsti per altre età"
          {...shared}
        />

        <footer className="max-w-3xl border-t border-border pt-6 text-muted-foreground">
          <p>
            Fonti: Istituto Superiore di Sanità (EpiCentro) e circolari del Ministero della Salute. Ogni scheda ha il
            link alla sua fonte. Contenuti controllati il {formatIsoDay(CONTENT_CHECKED_ON)}.
          </p>
        </footer>
      </div>
    </>
  );
}

function ItemSection({
  id,
  title,
  intro,
  note,
  items,
  emptyText,
  othersLabel,
  age,
  views,
  today,
  showReminder,
  isGuest,
}: {
  id: string;
  title: string;
  intro: string;
  note: React.ReactNode;
  items: PreventionItem[];
  emptyText: string;
  othersLabel: string;
  age: number | null;
  views: Map<ItemCode, ReminderView>;
  today: YearMonth;
  showReminder: boolean;
  isGuest: boolean;
}) {
  // First what applies at this age, plus anything the user keeps a reminder for. The rest is folded away.
  const main = age === null ? items : items.filter((item) => isForAge(item, age) || views.has(item.code));
  const others = items.filter((item) => !main.includes(item));

  const card = (item: PreventionItem) => (
    <li key={item.code}>
      <ItemCard
        item={item}
        age={age}
        view={views.get(item.code) ?? null}
        today={today}
        showReminder={showReminder}
        isGuest={isGuest}
      />
    </li>
  );

  return (
    <section aria-labelledby={id} className="space-y-6">
      <div className="max-w-3xl space-y-2">
        <h2 id={id} className="text-2xl leading-snug font-bold sm:text-3xl">
          {title}
        </h2>
        <p className="text-lg">{intro}</p>
      </div>
      <div className="max-w-3xl">{note}</div>

      {main.length > 0 ? (
        <ul className="grid gap-6 lg:grid-cols-2">{main.map(card)}</ul>
      ) : (
        <p className="max-w-3xl rounded-xl border border-border bg-card p-6">{emptyText}</p>
      )}

      {others.length > 0 && (
        <details className="group rounded-xl border border-border bg-card">
          <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-xl px-5 py-3 text-lg font-bold hover:bg-primary-soft sm:px-6 [&::-webkit-details-marker]:hidden">
            <ChevronDown aria-hidden="true" className="size-7 shrink-0 text-primary-strong transition-transform duration-300 group-open:rotate-180 motion-reduce:transition-none" />
            {othersLabel} ({others.length})
          </summary>
          <ul className="grid gap-6 p-5 pt-2 lg:grid-cols-2">{others.map(card)}</ul>
        </details>
      )}
    </section>
  );
}
