"use client";

import Link from "next/link";
import { HandHeart, HeartHandshake, LifeBuoy, PlusCircle } from "lucide-react";
import { useLoginRequired } from "@/components/shared/login-required-dialog";
import { Button } from "@/components/ui/button";
import { FavorNote } from "./FavorNote";

const STEPS = [
  "Chi ne ha bisogno chiede un piccolo favore: una spesa, una commissione, un po' di compagnia o un accompagnamento.",
  "Un volontario si offre e vi scrivete nella chat interna, senza scambiare numeri di telefono.",
  "Chi chiede il favore sceglie chi accogliere. L'indirizzo esatto lo vede solo il volontario accettato.",
];

/**
 * Aiuto for visitors without an account: how it works, never requests, names or neighborhoods
 * (that would expose vulnerable people). Both actions open the "Serve un account" dialog.
 */
export function AiutoGuest() {
  const { askToLogin, loginDialog } = useLoginRequired();

  return (
    <div className="space-y-6">
      <div className="rounded-xl border-2 border-warning bg-warning-soft p-4">
        <p className="text-sm font-medium">
          <strong>Non è un servizio di emergenza né medico:</strong> i volontari offrono supporto pratico e compagnia. In
          caso di urgenza sanitaria o pericolo, chiama subito il 112.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-6">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-sm font-medium text-primary-strong">
              <LifeBuoy className="h-4 w-4" aria-hidden="true" />
              Ti serve un favore?
            </span>
            <h2 className="text-xl font-bold text-foreground">Un piccolo favore dai vicini</h2>
            <p className="text-base text-muted-foreground">
              Una spesa, una commissione, un po&apos; di compagnia o un accompagnamento: chiedi un favore e scegli tu chi
              accogliere.
            </p>
          </div>
          <div>
            <Button size="lg" onClick={() => askToLogin("per chiedere un favore")}>
              <PlusCircle className="mr-2 h-5 w-5" aria-hidden="true" />
              Chiedi un favore
            </Button>
            <FavorNote />
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-6">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary-soft px-3 py-1 text-sm font-medium text-secondary-strong">
              <HandHeart className="h-4 w-4" aria-hidden="true" />
              Voglio aiutare qualcuno
            </span>
            <h2 className="text-xl font-bold text-foreground">Diventa volontario</h2>
            <p className="text-base text-muted-foreground">
              Decidi tu come, quando e dove dare disponibilità. Puoi mettere in pausa o disattivare in qualsiasi momento.
            </p>
          </div>
          <div>
            <Button size="lg" variant="secondary" onClick={() => askToLogin("per fare volontariato")}>
              <HeartHandshake className="mr-2 h-5 w-5" aria-hidden="true" />
              Attiva volontariato
            </Button>
          </div>
        </div>
      </div>

      <section aria-labelledby="come-funziona" className="rounded-xl border border-border bg-card p-6">
        <h2 id="come-funziona" className="text-xl font-bold text-foreground">
          Come funziona
        </h2>
        <ol className="mt-4 space-y-3">
          {STEPS.map((step, i) => (
            <li key={step} className="flex gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft font-bold text-primary-strong">
                {i + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-muted-foreground">
          Per proteggere chi chiede un favore, i favori si vedono solo dopo l&apos;accesso.{" "}
          <Link
            href="/termini"
            className="font-bold text-primary-strong underline decoration-secondary decoration-2 underline-offset-4 hover:text-foreground"
          >
            Termini e Condizioni
          </Link>
        </p>
      </section>

      {loginDialog}
    </div>
  );
}
