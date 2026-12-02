import Link from "next/link";
import { Check, Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ActiveTopic } from "../_lib/matching";

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={cn(
        "inline-flex min-h-11 items-center gap-2 rounded-full border-2 px-4 font-bold",
        active
          ? "border-primary-strong bg-primary-strong text-primary-foreground"
          : "border-input bg-card text-foreground hover:bg-primary-soft",
      )}
    >
      {active && <Check aria-hidden="true" className="size-5" />}
      {children}
    </Link>
  );
}

/** "Your topics" as filter chips, plus the switch to hide what was already read. */
export function TopicFilter({
  topics,
  selectedId,
  hrefFor,
  hideRead,
  toggleReadHref,
}: {
  topics: ActiveTopic[];
  selectedId?: string;
  hrefFor: (topicId?: string) => string;
  hideRead: boolean;
  toggleReadHref: string;
}) {
  return (
    <section aria-labelledby="topics-title" className="mb-8 rounded-xl border border-border bg-card p-6 sm:p-8">
      <h2 id="topics-title" className="text-2xl leading-snug font-bold">
        I tuoi argomenti
      </h2>
      {topics.length > 0 ? (
        <>
          <p className="mt-1 text-muted-foreground">Tocca un argomento per vedere solo quello.</p>
          <nav aria-label="Filtra per argomento" className="mt-4">
            <ul className="flex flex-wrap gap-3">
              <li>
                <Chip href={hrefFor(undefined)} active={!selectedId}>
                  Tutti
                </Chip>
              </li>
              {topics.map((t) => (
                <li key={t.id}>
                  <Chip href={hrefFor(t.id)} active={selectedId === t.id}>
                    {t.kind === "free" ? `«${t.label}»` : t.label}
                  </Chip>
                </li>
              ))}
            </ul>
          </nav>
        </>
      ) : (
        <p className="mt-1 text-muted-foreground">
          Non conosciamo ancora i tuoi argomenti di salute. Intanto ti mostriamo le ultime notizie e qualche
          consiglio utile per tutti.
        </p>
      )}

      <p className="mt-5">
        <Link
          href={toggleReadHref}
          scroll={false}
          className="inline-flex min-h-11 items-center gap-2 font-bold text-primary-strong underline decoration-secondary decoration-2 underline-offset-4 hover:text-foreground hover:decoration-primary-strong"
        >
          {hideRead ? <Eye aria-hidden="true" className="size-5" /> : <EyeOff aria-hidden="true" className="size-5" />}
          {hideRead ? "Mostra anche quello che hai già letto" : "Nascondi quello che hai già letto"}
        </Link>
      </p>
    </section>
  );
}
