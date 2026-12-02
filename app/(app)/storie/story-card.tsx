"use client";

import { useState, useTransition } from "react";
import {
  Bookmark,
  Check,
  Flag,
  HeartHandshake,
  Lightbulb,
  Pencil,
  PlusCircle,
  Trash2,
} from "lucide-react";
import { Card } from "@/components/shared/card";
import { Button } from "@/components/ui/button";
import { REPORT_REASONS, type ReportReason, type StoryRecord } from "@/lib/stories/constants";
import {
  addTipToHabitsAction,
  deleteStoryAction,
  reportStoryAction,
  toggleHelpfulAction,
  toggleSaveStoryAction,
} from "./actions";

interface StoryCardProps {
  story: StoryRecord;
  /** Guests can read; helpful, save, report and add-to-habits open the login dialog instead. */
  isGuest: boolean;
  onRequireLogin: (reason: string) => void;
  isHelpful: boolean;
  isSaved: boolean;
  isHabitAdded: boolean;
  whyReason?: string | null;
  onEdit: (story: StoryRecord) => void;
}

export function StoryCard({
  story,
  isGuest,
  onRequireLogin,
  isHelpful,
  isSaved,
  isHabitAdded,
  whyReason,
  onEdit,
}: StoryCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [helpfulState, setHelpfulState] = useState(isHelpful);
  const [helpfulCount, setHelpfulCount] = useState(story.helpful_count);
  const [savedState, setSavedState] = useState(isSaved);
  const [habitAdded, setHabitAdded] = useState(isHabitAdded);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<ReportReason>(REPORT_REASONS[0]);
  const [reportFeedback, setReportFeedback] = useState<string | null>(null);

  const [isPending, startTransition] = useTransition();

  const isAuthor = story.is_mine;
  const isLong = story.body.length > 260;
  const displayedText = !isLong || expanded ? story.body : `${story.body.slice(0, 260).trim()}…`;

  const signatureLine = story.written_on_behalf
    ? `Raccontata da ${story.behalf_name ?? story.author_signature}, scritta con l'aiuto di un volontario`
    : story.author_signature;

  function handleHelpful() {
    if (isGuest) return onRequireLogin("per dire che una storia ti è stata utile");
    const next = !helpfulState;
    setHelpfulState(next);
    setHelpfulCount((c) => (next ? c + 1 : Math.max(0, c - 1)));
    startTransition(async () => {
      await toggleHelpfulAction(story.id);
    });
  }

  function handleSave() {
    if (isGuest) return onRequireLogin("per salvare le storie");
    setSavedState((s) => !s);
    startTransition(async () => {
      await toggleSaveStoryAction(story.id);
    });
  }

  function handleAddHabit() {
    if (isGuest) return onRequireLogin("per aggiungere i consigli alle tue abitudini");
    if (!story.tip) return;
    startTransition(async () => {
      const res = await addTipToHabitsAction(story.id, story.tip!);
      if (res.ok) setHabitAdded(true);
    });
  }

  function handleReportSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await reportStoryAction(story.id, reportReason);
      if (res.ok) {
        setReportFeedback("Segnalazione inviata. Grazie per aiutarci a mantenere lo spazio sicuro.");
        setReportOpen(false);
      } else {
        setReportFeedback(res.error ?? "Errore nell'invio.");
      }
    });
  }

  function handleDelete() {
    if (!window.confirm("Vuoi davvero eliminare questa storia?")) return;
    startTransition(async () => {
      await deleteStoryAction(story.id);
    });
  }

  return (
    <Card>
      <article className="space-y-4">
        {/* Status banner if under review (visible only to author) */}
        {story.status === "in_revisione" && (
          <div className="rounded-lg bg-warning-soft p-3.5 text-warning-strong">
            <p className="text-sm font-semibold">In revisione · visibile solo a te</p>
            {story.moderation_reason && <p className="mt-1 text-base">{story.moderation_reason}</p>}
          </div>
        )}

        {/* Header metadata */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-semibold text-foreground">{signatureLine}</span>
            {story.is_over_50 && (
              <span className="rounded-md bg-secondary-soft px-2.5 py-0.5 text-sm font-medium text-secondary-strong">
                Over 50
              </span>
            )}
          </div>

          <span className="rounded-md bg-primary-soft px-2.5 py-0.5 text-sm font-medium text-primary-strong">
            {story.story_type}
          </span>
        </div>

        {/* Personalization reason ("Per te" tab) */}
        {whyReason && (
          <p className="text-sm font-medium text-muted-foreground">
            Perché la vedi: <span className="text-foreground">{whyReason}</span>
          </p>
        )}

        {/* Story body */}
        <div className="space-y-2">
          <p className="whitespace-pre-line text-base leading-relaxed text-foreground">
            {displayedText}
          </p>
          {isLong && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="min-h-11 text-base font-semibold text-primary-strong underline decoration-secondary decoration-2 underline-offset-4 hover:text-foreground hover:decoration-primary-strong"
            >
              {expanded ? "Mostra meno" : "Leggi tutto"}
            </button>
          )}
        </div>

        {/* Optional tip + Add to habits */}
        {story.tip && (
          <div className="space-y-3 rounded-xl bg-primary-soft p-4">
            <div className="flex items-start gap-2.5 text-secondary-strong">
              <Lightbulb className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold">Il mio consiglio</p>
                <p className="text-base text-foreground">{story.tip}</p>
              </div>
            </div>

            {habitAdded ? (
              <p className="inline-flex items-center gap-2 text-sm font-semibold text-secondary-strong">
                <Check className="h-4 w-4" aria-hidden="true" />
                Salvato per la tua Home
              </p>
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isPending}
                onClick={handleAddHabit}
              >
                <PlusCircle className="mr-2 h-4 w-4" aria-hidden="true" />
                Aggiungi alle mie abitudini
              </Button>
            )}
          </div>
        )}

        {/* Topic tags */}
        <div className="flex flex-wrap gap-2">
          {story.topics.map((topic) => (
            <span
              key={topic}
              className="rounded-md border border-border bg-background px-2.5 py-1 text-sm text-muted-foreground"
            >
              {topic}
            </span>
          ))}
        </div>

        {/* Required disclaimer */}
        <p className="text-sm text-muted-foreground">
          Esperienza personale · non è un consiglio medico
        </p>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant={helpfulState ? "secondary" : "outline"}
              size="default"
              aria-pressed={helpfulState}
              onClick={handleHelpful}
            >
              <HeartHandshake className="mr-2 h-4 w-4" aria-hidden="true" />
              Mi è stata utile ({helpfulCount})
            </Button>

            <Button
              type="button"
              variant={savedState ? "default" : "outline"}
              size="default"
              aria-pressed={savedState}
              onClick={handleSave}
            >
              <Bookmark className="mr-2 h-4 w-4" aria-hidden="true" />
              {savedState ? "Salvata" : "Salva"}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAuthor ? (
              <>
                <Button type="button" variant="outline" size="default" onClick={() => onEdit(story)}>
                  <Pencil className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Modifica
                </Button>
                <Button type="button" variant="outline" size="default" onClick={handleDelete}>
                  <Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Elimina
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="default"
                onClick={() => (isGuest ? onRequireLogin("per segnalare una storia") : setReportOpen((o) => !o))}
              >
                <Flag className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Segnala
              </Button>
            )}
          </div>
        </div>

        {reportFeedback && (
          <p role="status" className="rounded-lg bg-primary-soft p-3 text-sm text-secondary-strong">
            {reportFeedback}
          </p>
        )}

        {reportOpen && (
          <form
            onSubmit={handleReportSubmit}
            className="space-y-3 rounded-xl border border-border bg-background p-4"
          >
            <p className="text-base font-semibold text-foreground">Perché vuoi segnalare questa storia?</p>
            <div className="flex flex-wrap gap-2">
              {REPORT_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => setReportReason(reason)}
                  className={`min-h-11 rounded-lg border px-3.5 py-2 text-sm font-medium ${
                    reportReason === reason
                      ? "border-primary bg-primary-soft text-primary-strong"
                      : "border-input bg-background text-foreground"
                  }`}
                >
                  {reason}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <Button type="submit" size="default" disabled={isPending}>
                Invia segnalazione
              </Button>
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => setReportOpen(false)}
              >
                Annulla
              </Button>
            </div>
          </form>
        )}
      </article>
    </Card>
  );
}
