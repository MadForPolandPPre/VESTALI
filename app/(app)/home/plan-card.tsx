"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Backpack, Ban, CloudSun, HeartPulse, Sparkles, Stethoscope } from "lucide-react";
import { FieldError } from "@/app/(auth)/form-message";
import { Card } from "@/components/shared/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Advice } from "@/lib/home/advice";
import { cn } from "@/lib/utils";
import { askAdvice, askGuestAdvice, type PlanResult } from "./actions";
import { Call112 } from "./call-112";
import { ListenButton } from "./listen-button";
import { useVoiceBusy } from "./voice-context";

const CHIPS = ["camminata", "escursione", "giardinaggio", "nuoto", "bicicletta", "palestra", "spesa", "visita a parenti"];

export type SavedPlan = { plan: string; advice: Advice; source: "ai" | "fallback"; limitReached: boolean } | null;

/** `guest`: rule-based advice only, nothing saved, with an invitation to sign up. */
export function PlanCard({ saved, guest = false }: { saved: SavedPlan; guest?: boolean }) {
  const [text, setText] = useState("");
  const [result, setResult] = useState<PlanResult | null>(saved ? { kind: "advice", ...saved } : null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function ask(plan: string) {
    setError(undefined);
    startTransition(async () => {
      const answer = await (guest ? askGuestAdvice : askAdvice)(plan);
      if (answer?.kind === "error") setError(answer.error);
      else if (answer) setResult(answer);
    });
  }

  return (
    <Card title="Cosa fai oggi?">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(text);
        }}
        noValidate
      >
        <Label htmlFor="plan">Scrivi cosa vuoi fare, o scegli qui sotto</Label>
        <Input
          id="plan"
          className="mt-2"
          maxLength={200}
          placeholder="Per esempio: camminata al parco"
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? "plan-error" : undefined}
        />
        <FieldError id="plan-error" message={error} />
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Attività frequenti">
          {CHIPS.map((chip) => (
            <li key={chip}>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setText(chip);
                  ask(chip);
                }}
                className="min-h-11 rounded-full border-2 border-input bg-background px-4 font-bold hover:bg-primary-soft disabled:opacity-60"
              >
                {chip}
              </button>
            </li>
          ))}
        </ul>
        <Button type="submit" size="lg" className="mt-6 w-full sm:w-auto" disabled={pending}>
          {pending ? "Sto preparando i consigli…" : "Chiedi consigli"}
        </Button>
      </form>

      <div aria-live="polite">
        {result?.kind === "symptoms" && (
          <div role="alert" className="mt-8 rounded-xl border-2 border-danger bg-card p-6">
            <h3 className="flex items-center gap-2 text-2xl font-bold">
              <HeartPulse aria-hidden="true" className="size-7 shrink-0 text-danger" />
              Prima di tutto, la tua salute
            </h3>
            <p className="mt-3">
              Quello che descrivi merita attenzione, quindi oggi non ti diamo consigli sull&apos;attività. Contatta il
              tuo medico o la guardia medica.
            </p>
            <p className="mt-2 font-bold">Se il malessere è forte o improvviso, chiama subito il 112.</p>
            <Call112 size="lg" className="mt-6 w-full" />
          </div>
        )}
        {result?.kind === "advice" && <AdviceView {...result} guest={guest} />}
      </div>
    </Card>
  );
}

/** Text read aloud by "Ascolta". */
function adviceToSpeech(plan: string, advice: Advice) {
  return [
    `Consigli per: ${plan}.`,
    `Benefici: ${advice.benefits.join(" ")}`,
    `Precauzioni: ${advice.precautions.join(" ")}`,
    `Da evitare: ${advice.avoid.join(" ")}`,
    advice.conditions ? `Condizioni di oggi: ${advice.conditions}` : "",
    advice.doctorNote ?? "",
  ].join(" ");
}

/** The advice for a plan. `standalone`: its own card (simple view) instead of inside "Cosa fai oggi?". */
export function AdviceView({
  plan,
  advice,
  source,
  limitReached,
  guest,
  standalone = false,
}: {
  plan: string;
  advice: Advice;
  source: "ai" | "fallback";
  limitReached: boolean;
  guest: boolean;
  standalone?: boolean;
}) {
  // While the voice card shows its own "Ascolta" (confirmation), this one steps aside.
  const { busy } = useVoiceBusy();
  return (
    <section className={standalone ? "" : "mt-8 border-t-2 border-border pt-6"} aria-labelledby="advice-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="advice-title" className="text-2xl font-bold">
          Consigli per: {plan}
        </h3>
        {!busy && <ListenButton text={adviceToSpeech(plan, advice)} />}
      </div>
      <div className="mt-4 grid gap-5 sm:grid-cols-2">
        <AdviceList icon={Sparkles} title="Benefici" items={advice.benefits} />
        <AdviceList icon={Backpack} title="Precauzioni" items={advice.precautions} />
        <AdviceList icon={Ban} title="Da evitare" items={advice.avoid} />
        <div>
          <h4 className="flex items-center gap-2 text-lg font-bold">
            <CloudSun aria-hidden="true" className="size-6 shrink-0 text-primary-strong" />
            Condizioni di oggi
          </h4>
          <p className="mt-2">{advice.conditions ?? "Non abbiamo i dati del meteo di oggi."}</p>
        </div>
      </div>
      {advice.doctorNote && (
        <p className="mt-5 flex gap-3 rounded-lg bg-primary-soft p-4">
          <Stethoscope aria-hidden="true" className="mt-1 size-6 shrink-0 text-secondary-strong" />
          <span>{advice.doctorNote}</span>
        </p>
      )}
      <p className="mt-5 text-muted-foreground">
        {limitReached && "Hai usato tutte le richieste di oggi: questi sono consigli generali. "}
        {source === "ai" ? "Scritti con l'aiuto dell'intelligenza artificiale. " : ""}
        Sono consigli generali di benessere, non consigli medici.
      </p>
      {guest && (
        <p className="mt-3">
          <Link
            href="/registrati?next=%2Fhome"
            className="font-bold text-primary-strong underline decoration-secondary decoration-2 underline-offset-4 hover:text-foreground"
          >
            Registrati per consigli su misura per te
          </Link>
        </p>
      )}
    </section>
  );
}

function AdviceList({ icon: Icon, title, items }: { icon: typeof Sparkles; title: string; items: string[] }) {
  return (
    <div>
      <h4 className="flex items-center gap-2 text-lg font-bold">
        <Icon aria-hidden="true" className={cn("size-6 shrink-0 text-primary-strong")} />
        {title}
      </h4>
      <ul className="mt-2 list-disc space-y-1 pl-6">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
