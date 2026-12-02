import { CircleAlert, ExternalLink, Info, MapPin, RefreshCw, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Source } from "../_lib/catalog";
import { formatIsoDay } from "../_lib/format";

function Note({
  icon: Icon,
  label,
  tone = "neutral",
  className,
  children,
}: {
  icon: LucideIcon;
  label: string;
  tone?: "neutral" | "secondary" | "warning";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <aside
      aria-label={label}
      className={cn(
        "flex gap-3 rounded-xl border p-5",
        tone === "neutral" && "border-border bg-card",
        tone === "secondary" && "border-secondary bg-primary-soft",
        tone === "warning" && "border-warning-strong bg-warning-soft",
        className,
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          "mt-1 size-6 shrink-0",
          tone === "secondary" && "text-secondary-strong",
          tone === "warning" && "text-warning-strong",
          tone === "neutral" && "text-primary-strong",
        )}
      />
      <div className="space-y-2">{children}</div>
    </aside>
  );
}

/** Required by the hackathon rules: information, not medical advice. */
export function MedicalNote({ className }: { className?: string }) {
  return (
    <Note icon={Info} label="Avvertenza" tone="secondary" className={className}>
      <p>
        Queste informazioni non sostituiscono il medico. Gli screening sono pensati per chi non ha disturbi: se
        noti un sintomo che ti preoccupa, non aspettare l’invito e parlane subito con il tuo medico.
      </p>
    </Note>
  );
}

export function RegionNote() {
  return (
    <Note icon={MapPin} label="Differenze tra Regioni">
      <p>
        Le età indicate sono quelle previste in tutta Italia. Alcune Regioni invitano anche prima o più a lungo.
        Se hai dubbi, o se non ricevi la lettera di invito, chiedi alla tua ASL o al medico di famiglia.
      </p>
    </Note>
  );
}

export function VaccineNote() {
  return (
    <Note icon={RefreshCw} label="Aggiornamenti sui vaccini">
      <p>
        Se hai una malattia cronica, alcuni di questi vaccini sono offerti gratis anche prima di queste età: chiedi
        al tuo medico.
      </p>
      <p>
        Il calendario nazionale dei vaccini è in corso di aggiornamento, quindi alcune indicazioni potrebbero
        cambiare. Il tuo medico ha sempre le informazioni più recenti.
      </p>
    </Note>
  );
}

export function UnavailableNote({ children }: { children: React.ReactNode }) {
  return (
    <Note icon={CircleAlert} label="Contenuti non disponibili" tone="warning">
      <p className="font-bold text-warning-strong">{children}</p>
    </Note>
  );
}

/** Link to the official page an item comes from, with the date it was checked. */
export function SourceLink({ source }: { source: Source }) {
  return (
    <p className="mt-4">
      <a
        href={source.url}
        target="_blank"
        rel="noopener noreferrer"
        className="font-bold text-primary-strong underline decoration-secondary decoration-2 underline-offset-4 hover:text-foreground hover:decoration-primary-strong"
      >
        Fonte: {source.name}
        <ExternalLink aria-hidden="true" className="ml-1.5 inline size-5 align-text-bottom" />
        <span className="sr-only"> (si apre in una nuova scheda)</span>
      </a>
      <span className="mt-1 block text-muted-foreground">Controllata il {formatIsoDay(source.checkedOn)}</span>
    </p>
  );
}
