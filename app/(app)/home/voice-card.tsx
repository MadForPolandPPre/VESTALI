"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Check, HeartPulse, LoaderCircle, Mic, Minus, Plus, X } from "lucide-react";
import { FormAlert } from "@/app/(auth)/form-message";
import { Card } from "@/components/shared/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { builtInHabit } from "@/lib/home/habits";
import { cleanValue, itemSentence, planSentence, type DayItem } from "@/lib/home/voice-shared";
import { cn } from "@/lib/utils";
import { saveDay, understandDay } from "./actions";
import { Call112 } from "./call-112";
import { ListenButton } from "./listen-button";
import { useVoiceBusy } from "./voice-context";

type Stage = "idle" | "listening" | "understanding" | "confirm" | "edit" | "symptoms";
type Understood = { items: DayItem[]; plan: string | null; unclear: string[]; newHabits: string[]; heard: string };

const SILENCE_MS = 3000; // stop after about 3 seconds of silence
const FIRST_WORDS_MS = 8000; // …or if nothing is said at all

// The Web Speech API is not in every TypeScript DOM library: just what we use.
type RecognitionResults = ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: { results: RecognitionResults }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type RecognitionConstructor = new () => Recognition;

function speechRecognition(): RecognitionConstructor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const LINK =
  "min-h-11 font-bold text-primary-strong underline decoration-secondary decoration-2 underline-offset-4 hover:text-foreground";

/**
 * "Raccontami la tua giornata": say what you did and plan to do; the app fills in the tracker.
 * Three taps: microphone, microphone, "Sì, salva". Nothing is saved before confirmation, and
 * neither the audio nor the transcript is ever stored: only the confirmed values.
 */
export function VoiceCard() {
  const [stage, setStage] = useState<Stage>("idle");
  const [speech, setSpeech] = useState<boolean | null>(null); // null until checked in the browser
  const [transcript, setTranscript] = useState("");
  const [typed, setTyped] = useState("");
  const [understood, setUnderstood] = useState<Understood | null>(null);
  const [draft, setDraft] = useState<Understood | null>(null);
  const [message, setMessage] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [, startTransition] = useTransition();
  const { setBusy } = useVoiceBusy();

  const recognitionRef = useRef<Recognition | null>(null);
  const transcriptRef = useRef("");
  const timerRef = useRef<number | undefined>(undefined);
  const doneRef = useRef(false);

  useEffect(() => {
    setSpeech(speechRecognition() !== null);
    return () => {
      recognitionRef.current?.abort();
      window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    setBusy(stage === "understanding" || stage === "confirm" || stage === "edit" || stage === "symptoms");
  }, [stage, setBusy]);

  useEffect(() => {
    if (!saved) return;
    const timer = window.setTimeout(() => setSaved(false), 5000);
    return () => window.clearTimeout(timer);
  }, [saved]);

  function stopAfter(ms: number) {
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => recognitionRef.current?.stop(), ms);
  }

  function switchToTextBox(why: string) {
    doneRef.current = true;
    setSpeech(false);
    setStage("idle");
    setMessage(why);
  }

  function startListening() {
    const Recognition = speechRecognition();
    if (!Recognition) return switchToTextBox("Il riconoscimento vocale non è disponibile. Puoi scrivere qui sotto.");
    setMessage(undefined);
    setSaved(false);
    setTranscript("");
    transcriptRef.current = "";
    doneRef.current = false;

    const recognition = new Recognition();
    recognition.lang = "it-IT";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      const parts: string[] = [];
      for (let i = 0; i < event.results.length; i++) {
        const part = event.results[i][0].transcript.trim();
        const last = parts[parts.length - 1];
        // Chrome on Android repeats the growing sentence ("ho", "ho dormito", "ho dormito 7 ore"): keep the longest.
        if (last && part.toLowerCase().startsWith(last.toLowerCase())) parts[parts.length - 1] = part;
        else if (part) parts.push(part);
      }
      transcriptRef.current = parts.join(" ").replace(/\s+/g, " ").trim();
      setTranscript(transcriptRef.current);
      stopAfter(SILENCE_MS);
    };
    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed" || event.error === "audio-capture") {
        switchToTextBox("Non posso usare il microfono. Puoi scrivere qui sotto.");
      } else if (event.error === "network" || event.error === "language-not-supported") {
        switchToTextBox("Il riconoscimento vocale non è disponibile ora. Puoi scrivere qui sotto.");
      }
      // "no-speech" and "aborted": handled when listening ends.
    };
    recognition.onend = () => {
      window.clearTimeout(timerRef.current);
      recognitionRef.current = null;
      if (doneRef.current) return;
      doneRef.current = true;
      const text = transcriptRef.current;
      if (text.length >= 2) understand(text);
      else {
        setStage("idle");
        setMessage("Non ho sentito niente. Tocca il microfono e riprova.");
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setStage("listening");
      stopAfter(FIRST_WORDS_MS);
    } catch {
      switchToTextBox("Il riconoscimento vocale non è disponibile. Puoi scrivere qui sotto.");
    }
  }

  function onMicrophone() {
    if (stage === "idle") return startListening();
    if (stage === "listening") {
      // Second tap: stop listening; what was said is processed automatically (no "Send" button).
      window.clearTimeout(timerRef.current);
      setStage("understanding");
      recognitionRef.current?.stop();
    }
  }

  function understand(text: string) {
    setStage("understanding");
    setMessage(undefined);
    startTransition(async () => {
      const result = await understandDay(text);
      // The transcript is not kept once understood.
      transcriptRef.current = "";
      setTranscript("");
      setTyped("");
      if (!result || result.kind === "error") {
        setStage("idle");
        setMessage(result?.error ?? "Qualcosa non ha funzionato. Riprova.");
        return;
      }
      if (result.kind === "symptoms") return setStage("symptoms");
      // What was heard stays on screen only if nothing was understood, so the person can see why.
      const nothing = result.items.length === 0 && !result.plan;
      const value = { items: result.items, plan: result.plan, unclear: result.unclear, newHabits: result.newHabits, heard: nothing ? text : "" };
      setUnderstood(value);
      setDraft(value);
      setStage("confirm");
    });
  }

  function save(data: Understood) {
    setMessage(undefined);
    startTransition(async () => {
      const result = await saveDay({ items: data.items, plan: data.plan });
      if (result?.ok) {
        setUnderstood(null);
        setDraft(null);
        setStage("idle");
        setSaved(true);
      } else {
        setMessage(result?.error ?? "Non è stato possibile salvare. Riprova.");
      }
    });
  }

  function retry() {
    setUnderstood(null);
    setDraft(null);
    setMessage(undefined);
    setStage("idle");
  }

  const lines = (u: Understood) => [...u.items.map(itemSentence), ...(u.plan ? [planSentence(u.plan)] : [])];

  return (
    <Card title="Raccontami la tua giornata">
      {message && <FormAlert>{message}</FormAlert>}
      {saved && (
        <p role="status" className="mb-6 flex items-center gap-3 text-2xl font-bold text-primary-strong">
          <Check aria-hidden="true" className="size-8" />
          Salvato
        </p>
      )}

      {(stage === "idle" || stage === "listening" || stage === "understanding") &&
        (speech === false ? (
          <TextBox
            value={typed}
            onChange={setTyped}
            onSend={() => understand(typed)}
            busy={stage === "understanding"}
          />
        ) : (
          <div className="flex flex-col items-center gap-4">
            <button
              type="button"
              onClick={onMicrophone}
              disabled={speech === null || stage === "understanding"}
              aria-describedby="voice-privacy"
              className="flex w-full max-w-sm flex-col items-center gap-3 rounded-2xl px-4 py-4 text-center font-bold text-foreground hover:bg-primary-soft disabled:opacity-80"
            >
              <span
                className={cn(
                  "flex size-24 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md",
                  stage === "listening" && "bg-primary-strong ring-8 ring-primary-soft motion-safe:animate-pulse",
                )}
              >
                {stage === "understanding" ? (
                  <LoaderCircle aria-hidden="true" className="size-12 motion-safe:animate-spin" />
                ) : (
                  <Mic aria-hidden="true" className="size-12" />
                )}
              </span>
              <span className="text-2xl leading-snug">
                {stage === "idle" && "Tocca e parla"}
                {stage === "listening" && "Ti ascolto… tocca quando hai finito"}
                {stage === "understanding" && "Sto capendo…"}
              </span>
            </button>
            {(stage === "listening" || stage === "understanding") && transcript && (
              <p aria-live="polite" className="w-full text-center text-2xl leading-relaxed">
                «{transcript}»
              </p>
            )}
            <p id="voice-privacy" className="text-center text-sm text-muted-foreground">
              Il riconoscimento vocale è fatto dal tuo browser. Non salviamo l&apos;audio.
            </p>
          </div>
        ))}

      {stage === "confirm" && understood && (
        <Confirmation
          lines={lines(understood)}
          newHabits={understood.newHabits}
          unclear={understood.unclear}
          heard={understood.heard}
          onSave={() => save(understood)}
          onRetry={retry}
          onCorrect={() => {
            setDraft(understood);
            setStage("edit");
          }}
        />
      )}

      {stage === "edit" && draft && (
        <EditList
          draft={draft}
          onChange={setDraft}
          onSave={() => save(draft)}
          onBack={() => setStage("confirm")}
        />
      )}

      {stage === "symptoms" && (
        <div role="alert" className="rounded-xl border-2 border-danger bg-card p-6">
          <h3 className="flex items-center gap-2 text-2xl font-bold">
            <HeartPulse aria-hidden="true" className="size-7 shrink-0 text-danger" />
            Prima di tutto, la tua salute
          </h3>
          <p className="mt-3 text-xl">
            Quello che descrivi merita attenzione, quindi non registro niente. Contatta il tuo medico o la guardia medica.
          </p>
          <p className="mt-2 text-xl font-bold">Se il malessere è forte o improvviso, chiama subito il 112.</p>
          <Call112 size="lg" className="mt-6 w-full" />
          <button type="button" onClick={retry} className={cn(LINK, "mt-4 text-lg")} data-text-link>
            Torna indietro
          </button>
        </div>
      )}
    </Card>
  );
}

function TextBox({
  value,
  onChange,
  onSend,
  busy,
}: {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  busy: boolean;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim().length >= 2) onSend();
      }}
    >
      <Label htmlFor="voice-text" className="text-xl">
        Scrivi cosa hai fatto e cosa vuoi fare oggi
      </Label>
      <p id="voice-text-hint" className="mt-1 text-muted-foreground">
        Puoi anche usare il microfono della tastiera.
      </p>
      <textarea
        id="voice-text"
        rows={3}
        maxLength={1000}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby="voice-text-hint"
        placeholder="Per esempio: ho dormito sette ore e oggi vado a camminare"
        className="mt-3 block w-full rounded-lg border-2 border-input bg-background px-4 py-3 text-xl text-foreground"
      />
      <Button type="submit" size="lg" className="mt-4 w-full sm:w-auto" disabled={busy || value.trim().length < 2}>
        {busy ? "Sto capendo…" : "Invia"}
      </Button>
    </form>
  );
}

function Confirmation({
  lines,
  newHabits,
  unclear,
  heard,
  onSave,
  onRetry,
  onCorrect,
}: {
  lines: string[];
  newHabits: string[];
  unclear: string[];
  heard: string;
  onSave: () => void;
  onRetry: () => void;
  onCorrect: () => void;
}) {
  const newLine = newHabits.length > 0 ? `Da oggi seguo anche: ${newHabits.join(", ")}.` : null;
  const unclearLine = unclear.length > 0 ? `Non ho capito: ${unclear.join("; ")}. Puoi ripeterlo quando vuoi.` : null;
  const nothing = lines.length === 0;
  const example = "Ho dormito 7 ore, ho bevuto 4 bicchieri d'acqua e oggi vado a camminare.";
  const spoken = [nothing ? "Non ho capito bene." : "Ho capito:", ...lines, newLine, unclearLine, nothing ? `Prova a dirlo con i numeri, per esempio: ${example}` : null]
    .filter(Boolean)
    .join(" ");

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-2xl font-bold">{nothing ? "Non ho capito bene" : "Ho capito:"}</h3>
        <ListenButton text={spoken} />
      </div>
      {!nothing && (
        <ul className="mt-4 space-y-2 text-2xl leading-snug">
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      {newLine && <p className="mt-4 text-xl">{newLine}</p>}
      {nothing && heard && <p className="mt-4 text-xl">{`Ho sentito: «${heard}»`}</p>}
      {unclearLine && <p className="mt-4 text-xl text-muted-foreground">{unclearLine}</p>}
      {nothing && (
        <p className="mt-4 text-xl">
          {`Prova a dirlo con i numeri, per esempio: «${example}»`}
        </p>
      )}

      {nothing ? (
        <Button type="button" size="lg" className="mt-6 w-full" onClick={onRetry}>
          Riprova
        </Button>
      ) : (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Button type="button" size="lg" className="text-xl" onClick={onSave}>
              <Check aria-hidden="true" />
              Sì, salva
            </Button>
            <Button type="button" variant="outline" size="lg" className="text-xl" onClick={onRetry}>
              No, riprova
            </Button>
          </div>
          <button type="button" onClick={onCorrect} className={cn(LINK, "mt-4 text-lg")} data-text-link>
            Correggi qualcosa
          </button>
        </>
      )}
    </div>
  );
}

/** "Correggi qualcosa": the only place with per-item controls. */
function EditList({
  draft,
  onChange,
  onSave,
  onBack,
}: {
  draft: Understood;
  onChange: (draft: Understood) => void;
  onSave: () => void;
  onBack: () => void;
}) {
  const setItem = (index: number, value: number | null) => {
    const items = draft.items.flatMap((item, i) => (i !== index ? [item] : value === null ? [] : [{ ...item, value }]));
    onChange({ ...draft, items });
  };

  return (
    <div>
      <h3 className="text-2xl font-bold">Correggi qualcosa</h3>
      <ul className="mt-4 grid gap-4">
        {draft.items.map((item, index) => {
          const def = builtInHabit(item.habit);
          const step = item.habit === "movimento" ? 5 : (def?.step ?? 1);
          return (
            <li key={`${item.day}-${item.habit}`} className="rounded-xl border-2 border-border p-4">
              <p className="text-xl font-bold">{itemSentence(item)}</p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {def?.kind === "yesno" ? (
                  <>
                    <Button type="button" size="lg" variant={item.value === 1 ? "default" : "outline"} aria-pressed={item.value === 1} onClick={() => setItem(index, 1)}>
                      Sì
                    </Button>
                    <Button type="button" size="lg" variant={item.value === 0 ? "default" : "outline"} aria-pressed={item.value === 0} onClick={() => setItem(index, 0)}>
                      No
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      type="button"
                      size="lg"
                      variant="outline"
                      disabled={item.value <= 0}
                      onClick={() => setItem(index, cleanValue(item.habit, Math.max(0, item.value - step)) ?? item.value)}
                    >
                      <Minus aria-hidden="true" />
                      Meno
                    </Button>
                    <Button
                      type="button"
                      size="lg"
                      variant="outline"
                      onClick={() => setItem(index, cleanValue(item.habit, item.value + step) ?? item.value)}
                    >
                      <Plus aria-hidden="true" />
                      Più
                    </Button>
                  </>
                )}
                <Button type="button" size="lg" variant="ghost" onClick={() => setItem(index, null)}>
                  <X aria-hidden="true" />
                  Togli
                </Button>
              </div>
            </li>
          );
        })}
        {draft.plan && (
          <li className="rounded-xl border-2 border-border p-4">
            <p className="text-xl font-bold">{planSentence(draft.plan)}</p>
            <Button type="button" size="lg" variant="ghost" className="mt-3" onClick={() => onChange({ ...draft, plan: null })}>
              <X aria-hidden="true" />
              Togli
            </Button>
          </li>
        )}
      </ul>
      {draft.items.length === 0 && !draft.plan && <p className="mt-4 text-xl">Non resta niente da salvare.</p>}
      <Button type="button" size="lg" className="mt-6 w-full text-xl" onClick={onSave}>
        Salva
      </Button>
      <button type="button" onClick={onBack} className={cn(LINK, "mt-4 text-lg")} data-text-link>
        Torna indietro
      </button>
    </div>
  );
}
