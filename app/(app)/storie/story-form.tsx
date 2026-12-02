"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, CheckCircle2, PhoneCall } from "lucide-react";
import { Card } from "@/components/shared/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  STORY_TOPICS,
  STORY_TYPES,
  type StoryRecord,
  type StoryTopic,
  type StoryType,
} from "@/lib/stories/constants";
import { createOrUpdateStoryAction, type StoryActionResult } from "./actions";

interface StoryFormProps {
  existingStory?: StoryRecord | null;
  onCancel: () => void;
  onSuccess: () => void;
}

export function StoryForm({ existingStory, onCancel, onSuccess }: StoryFormProps) {
  const [body, setBody] = useState(existingStory?.body ?? "");
  const [storyType, setStoryType] = useState<StoryType>(
    existingStory?.story_type ?? STORY_TYPES[0]
  );
  const [topics, setTopics] = useState<StoryTopic[]>(existingStory?.topics ?? []);
  const [tip, setTip] = useState(existingStory?.tip ?? "");
  const [signatureMode, setSignatureMode] = useState<"first_name" | "anonymous">(
    existingStory?.author_signature === "Anonimo" ? "anonymous" : "first_name"
  );
  const [isOver50, setIsOver50] = useState(existingStory?.is_over_50 ?? false);
  const [writtenOnBehalf, setWrittenOnBehalf] = useState(
    existingStory?.written_on_behalf ?? false
  );
  const [behalfName, setBehalfName] = useState(existingStory?.behalf_name ?? "");
  const [behalfConsent, setBehalfConsent] = useState(
    existingStory?.behalf_consent ?? false
  );

  const [result, setResult] = useState<StoryActionResult | null>(null);
  const [isPending, startTransition] = useTransition();

  function toggleTopic(topic: StoryTopic) {
    setTopics((prev) => {
      if (prev.includes(topic)) return prev.filter((t) => t !== topic);
      if (prev.length >= 3) return prev;
      return [...prev, topic];
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setResult(null);

    startTransition(async () => {
      const res = await createOrUpdateStoryAction(existingStory?.id ?? null, {
        body,
        story_type: storyType,
        topics,
        tip,
        signature_mode: signatureMode,
        is_over_50: isOver50,
        written_on_behalf: writtenOnBehalf,
        behalf_name: behalfName,
        behalf_consent: behalfConsent,
      });

      setResult(res);
      if (res.ok && !res.flagged) {
        onSuccess();
      }
    });
  }

  return (
    <Card title={existingStory ? "Modifica la tua storia" : "Racconta la tua storia"}>
      <form onSubmit={handleSubmit} className="space-y-6">
        <p className="rounded-lg bg-primary-soft px-4 py-3 text-sm font-medium text-secondary-strong">
          Esperienza personale · non è un consiglio medico. Non inserire nomi di farmaci, dosaggi o dati personali sensibili.
        </p>

        {result?.error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-lg bg-warning-soft p-4 text-warning-strong"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <p className="text-base font-medium">{result.error}</p>
          </div>
        )}

        {result?.flagged && (
          <div className="space-y-4">
            <div
              role="status"
              className="flex items-start gap-3 rounded-lg bg-warning-soft p-4 text-warning-strong"
            >
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-base font-semibold">Storia salvata come &ldquo;in revisione&rdquo;</p>
                <p className="text-base">{result.explanation}</p>
              </div>
            </div>

            {result.isSelfHarm && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-lg bg-danger p-4 text-danger-foreground"
              >
                <PhoneCall className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <div className="space-y-1 text-base">
                  <p className="font-semibold">Non sei solo: chiedi aiuto adesso</p>
                  <p>
                    In caso di emergenza chiama subito il <strong>112</strong> (Numero Unico di Emergenza).
                    Puoi anche contattare i servizi nazionali di ascolto e supporto psicologico attivi in Italia.
                  </p>
                </div>
              </div>
            )}

            <Button type="button" variant="outline" size="lg" onClick={onCancel}>
              Torna alle storie
            </Button>
          </div>
        )}

        {!result?.flagged && (
          <>
            {/* Story type */}
            <div className="space-y-2">
              <Label htmlFor="story-type">Che tipo di storia vuoi raccontare?</Label>
              <div className="grid gap-2 sm:grid-cols-2" id="story-type" role="radiogroup">
                {STORY_TYPES.map((type) => {
                  const active = storyType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setStoryType(type)}
                      className={`flex min-h-11 items-center justify-between rounded-lg border px-4 py-2.5 text-left text-base font-medium transition-colors ${
                        active
                          ? "border-primary bg-primary-soft text-primary-strong"
                          : "border-input bg-background text-foreground hover:bg-primary-soft/50"
                      }`}
                    >
                      <span>{type}</span>
                      {active && <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Topics (1 to 3) */}
            <div className="space-y-2">
              <Label>Argomenti (scegli da 1 a 3)</Label>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Argomenti della storia">
                {STORY_TOPICS.map((topic) => {
                  const active = topics.includes(topic);
                  const disabled = !active && topics.length >= 3;
                  return (
                    <button
                      key={topic}
                      type="button"
                      aria-pressed={active}
                      disabled={disabled}
                      onClick={() => toggleTopic(topic)}
                      className={`min-h-11 rounded-lg border px-3.5 py-2 text-base font-medium transition-colors ${
                        active
                          ? "border-primary bg-primary-soft text-primary-strong"
                          : "border-input bg-background text-foreground hover:bg-primary-soft/50 disabled:opacity-50"
                      }`}
                    >
                      {topic}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Body text */}
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <Label htmlFor="story-body">La tua esperienza</Label>
                <span
                  translate="no"
                  className="text-sm text-muted-foreground"
                  aria-live="polite"
                >
                  {`${body.length} / 1000`}
                </span>
              </div>
              <textarea
                id="story-body"
                required
                rows={5}
                maxLength={1000}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Racconta cosa è successo, come lo hai affrontato e cosa hai imparato..."
                className="w-full rounded-lg border border-input bg-background p-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              />
            </div>

            {/* Optional tip */}
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <Label htmlFor="story-tip">Il mio consiglio (facoltativo)</Label>
                <span translate="no" className="text-sm text-muted-foreground">
                  {`${tip.length} / 120`}
                </span>
              </div>
              <Input
                id="story-tip"
                maxLength={120}
                value={tip}
                onChange={(e) => setTip(e.target.value)}
                placeholder="Un piccolo gesto pratico che si può fare già oggi"
              />
            </div>

            {/* Volunteer mode */}
            <div className="space-y-4 rounded-xl border border-border p-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <Label htmlFor="written-on-behalf">Sto scrivendo per qualcun altro</Label>
                  <p className="text-sm text-muted-foreground">
                    Per volontari che aiutano una persona più anziana a condividere la sua storia.
                  </p>
                </div>
                <Switch
                  id="written-on-behalf"
                  checked={writtenOnBehalf}
                  onChange={(e) => setWrittenOnBehalf(e.target.checked)}
                />
              </div>

              {writtenOnBehalf ? (
                <div className="space-y-4 border-t border-border pt-4">
                  <div className="space-y-2">
                    <Label htmlFor="behalf-name">Nome o pseudonimo della persona</Label>
                    <Input
                      id="behalf-name"
                      maxLength={60}
                      value={behalfName}
                      onChange={(e) => setBehalfName(e.target.value)}
                      placeholder="Es. Maria"
                    />
                  </div>

                  <label className="flex min-h-11 cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={behalfConsent}
                      onChange={(e) => setBehalfConsent(e.target.checked)}
                      className="mt-1 h-5 w-5 rounded border-input accent-primary"
                    />
                    <span className="text-base text-foreground">
                      Confermo che questa persona ha letto o ascoltato il testo e ha accettato di pubblicarlo.
                    </span>
                  </label>
                </div>
              ) : (
                <div className="space-y-2 border-t border-border pt-4">
                  <Label>Come vuoi firmare?</Label>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => setSignatureMode("first_name")}
                      className={`min-h-11 rounded-lg border px-4 py-2 text-base font-medium ${
                        signatureMode === "first_name"
                          ? "border-primary bg-primary-soft text-primary-strong"
                          : "border-input bg-background text-foreground"
                      }`}
                    >
                      Con il mio nome
                    </button>
                    <button
                      type="button"
                      onClick={() => setSignatureMode("anonymous")}
                      className={`min-h-11 rounded-lg border px-4 py-2 text-base font-medium ${
                        signatureMode === "anonymous"
                          ? "border-primary bg-primary-soft text-primary-strong"
                          : "border-input bg-background text-foreground"
                      }`}
                    >
                      Anonimo
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
                <div>
                  <Label htmlFor="is-over-50">Mostra etichetta &ldquo;Over 50&rdquo;</Label>
                  <p className="text-sm text-muted-foreground">
                    Facoltativo: aiuta i più giovani a riconoscere la tua esperienza.
                  </p>
                </div>
                <Switch
                  id="is-over-50"
                  checked={isOver50}
                  onChange={(e) => setIsOver50(e.target.checked)}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" size="lg" disabled={isPending}>
                {isPending
                  ? "Pubblicazione..."
                  : existingStory
                    ? "Salva modifiche"
                    : "Pubblica storia"}
              </Button>
              <Button type="button" variant="outline" size="lg" onClick={onCancel}>
                Annulla
              </Button>
            </div>
          </>
        )}
      </form>
    </Card>
  );
}
