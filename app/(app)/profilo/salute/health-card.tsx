"use client";

import { useRef, useState, useTransition } from "react";
import { FormAlert } from "@/app/(auth)/form-message";
import { Card } from "@/components/shared/card";
import { Button } from "@/components/ui/button";
import { withdrawHealthConsent } from "./actions";
import { EntrySummary, HealthEditor } from "./health-editor";
import { HealthIntro } from "./health-intro";
import type { HealthEntry } from "./schema";

export type HealthView = {
  consentDate: string;
  updatedDate: string;
  noRelevantConditions: boolean;
  entries: HealthEntry[];
} | null;

export function HealthCard({ health }: { health: HealthView }) {
  const [mode, setMode] = useState<"view" | "edit" | "confirm">("view");
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const confirmRef = useRef<HTMLParagraphElement>(null);

  function finishEditing(message: string) {
    setMode("view");
    setStatus(message);
  }

  function askWithdraw() {
    setError(undefined);
    setStatus("");
    setMode("confirm");
    requestAnimationFrame(() => confirmRef.current?.focus());
  }

  function withdraw() {
    startTransition(async () => {
      const result = await withdrawHealthConsent();
      if (result?.ok) finishEditing("Hai ritirato il consenso: abbiamo cancellato le tue informazioni sulla salute.");
      else setError(result?.error);
    });
  }

  const statusLine = (
    <p role="status" className="mt-4 font-bold text-secondary-strong empty:hidden">
      {status}
    </p>
  );

  // Nothing saved yet (skipped at registration, or consent withdrawn).
  if (!health) {
    return (
      <Card title="La tua salute">
        {mode === "edit" ? (
          <>
            <HealthIntro />
            <HealthEditor
              hasConsent={false}
              submitLabel="Salva"
              onSaved={() => finishEditing("Informazioni sulla salute salvate.")}
              secondaryAction={
                <Button type="button" variant="outline" size="lg" className="sm:flex-1" onClick={() => setMode("view")}>
                  Annulla
                </Button>
              }
            />
          </>
        ) : (
          <>
            <p className="mb-4">
              Se vuoi, puoi aggiungere qualche informazione sulla tua salute. È facoltativo.
            </p>
            <HealthIntro />
            <Button
              className="mt-6"
              onClick={() => {
                setStatus("");
                setMode("edit");
              }}
            >
              Aggiungi informazioni sulla salute
            </Button>
            {statusLine}
          </>
        )}
      </Card>
    );
  }

  if (mode === "edit") {
    return (
      <Card title="La tua salute">
        <HealthEditor
          hasConsent
          initialChoice={health.noRelevantConditions ? "none" : "entries"}
          initialEntries={health.entries}
          submitLabel="Salva le modifiche"
          onSaved={() => finishEditing("Modifiche salvate.")}
          secondaryAction={
            <Button type="button" variant="outline" size="lg" className="sm:flex-1" onClick={() => setMode("view")}>
              Annulla
            </Button>
          }
        />
      </Card>
    );
  }

  return (
    <Card title="La tua salute">
      <p className="text-muted-foreground">
        Visibile solo a te. Consenso dato il {health.consentDate}, ultimo aggiornamento il {health.updatedDate}.
      </p>

      {health.noRelevantConditions ? (
        <p className="mt-4 text-lg font-bold">Hai indicato che non hai condizioni rilevanti.</p>
      ) : (
        <ul className="mt-4 grid gap-3">
          {health.entries.map((entry, index) => (
            <li key={`${entry.condition}-${index}`} className="rounded-lg border-2 border-border bg-background p-4">
              <EntrySummary entry={entry} />
            </li>
          ))}
        </ul>
      )}

      {mode === "confirm" ? (
        <div className="mt-6 rounded-lg border-2 border-warning bg-warning-soft p-4">
          <p ref={confirmRef} tabIndex={-1} className="font-bold focus:outline-none">
            Vuoi ritirare il consenso?
          </p>
          <p className="mt-1">
            Cancelleremo subito tutte le informazioni sulla tua salute e non si potranno recuperare. Potrai
            aggiungerle di nuovo quando vuoi.
          </p>
          {error && (
            <div className="mt-4">
              <FormAlert>{error}</FormAlert>
            </div>
          )}
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <Button onClick={withdraw} disabled={pending}>
              {pending ? "Cancellazione…" : "Sì, ritira e cancella"}
            </Button>
            <Button variant="outline" onClick={() => setMode("view")}>
              No, tienile
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Button
            onClick={() => {
              setStatus("");
              setMode("edit");
            }}
          >
            Modifica
          </Button>
          <Button variant="outline" onClick={askWithdraw}>
            Ritira il consenso
          </Button>
        </div>
      )}
      {statusLine}
    </Card>
  );
}
