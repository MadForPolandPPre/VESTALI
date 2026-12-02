import { Info } from "lucide-react";
import { cn } from "@/lib/utils";

/** Reminder required by the hackathon rules: this is information, not medical advice. */
export function MedicalNote({ className }: { className?: string }) {
  return (
    <aside
      aria-label="Avvertenza"
      className={cn("flex gap-3 rounded-xl border-2 border-secondary bg-secondary-soft p-5", className)}
    >
      <Info aria-hidden="true" className="mt-1 size-6 shrink-0 text-secondary-strong" />
      <p>
        Queste informazioni servono a restare aggiornati e non sostituiscono il medico. Prima di cambiare cure,
        alimentazione o attività fisica, parlane con il tuo medico o farmacista.
      </p>
    </aside>
  );
}
