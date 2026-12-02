"use client";

import { useId, useRef, useState, useTransition } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { FieldError, FormAlert } from "@/app/(auth)/form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fieldErrorsOf, type FieldErrors } from "@/lib/validation";
import { cn } from "@/lib/utils";
import { saveHealthInfo } from "./actions";
import {
  CATEGORY_LABELS,
  CATEGORY_VALUES,
  COMMON_CONDITIONS,
  MAX_CONDITION,
  MAX_ENTRIES,
  MAX_NOTE,
  STATUS_LABELS,
  STATUS_VALUES,
  healthEntrySchema,
  healthSaveSchema,
  type HealthEntry,
} from "./schema";

// Same look as <Input>, for the native <select> and <textarea>.
const FIELD =
  "block w-full rounded-lg border-2 border-input bg-background px-4 py-2 text-base text-foreground aria-invalid:border-warning-strong aria-invalid:bg-warning-soft";

const OTHER = "__altra__";

type Choice = "none" | "entries";
type Draft = { category: string; conditionChoice: string; conditionText: string; status: string; note: string };
const EMPTY_DRAFT: Draft = { category: "", conditionChoice: "", conditionText: "", status: "", note: "" };

function draftFrom(entry: HealthEntry): Draft {
  const common = (COMMON_CONDITIONS as readonly string[]).includes(entry.condition);
  return {
    category: entry.category,
    conditionChoice: common ? entry.condition : OTHER,
    conditionText: common ? "" : entry.condition,
    status: entry.status,
    note: entry.note,
  };
}

function isEmpty(d: Draft) {
  return !d.category && !d.conditionChoice && !d.conditionText.trim() && !d.status && !d.note.trim();
}

type HealthEditorProps = {
  /** True when the user already gave consent (editing from the profile). */
  hasConsent: boolean;
  initialChoice?: Choice;
  initialEntries?: HealthEntry[];
  submitLabel: string;
  onSaved: () => void;
  /** "Salta" during registration, "Annulla" on the profile. */
  secondaryAction: React.ReactNode;
};

export function HealthEditor({
  hasConsent,
  initialChoice,
  initialEntries = [],
  submitLabel,
  onSaved,
  secondaryAction,
}: HealthEditorProps) {
  const id = useId();
  const [consent, setConsent] = useState(hasConsent);
  const [choice, setChoice] = useState<Choice | undefined>(initialChoice);
  const [entries, setEntries] = useState<HealthEntry[]>(initialEntries);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [draftErrors, setDraftErrors] = useState<FieldErrors>({});
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(initialEntries.length === 0);
  const [error, setError] = useState<string>();
  const [announcement, setAnnouncement] = useState("");
  const [pending, startTransition] = useTransition();
  const formHeadingRef = useRef<HTMLHeadingElement>(null);

  const showForm = editingIndex !== null || formOpen || entries.length === 0;

  function focusForm() {
    requestAnimationFrame(() => formHeadingRef.current?.focus());
  }

  /** Validates the draft and puts it in the list. Returns the new list, or null if invalid. */
  function commitDraft(): HealthEntry[] | null {
    const parsed = healthEntrySchema.safeParse({
      category: draft.category || undefined,
      condition: draft.conditionChoice === OTHER ? draft.conditionText : draft.conditionChoice,
      status: draft.status || undefined,
      note: draft.note,
    });
    if (!parsed.success) {
      setDraftErrors(fieldErrorsOf(parsed.error));
      return null;
    }
    if (editingIndex === null && entries.length >= MAX_ENTRIES) {
      setDraftErrors({ condition: `Puoi indicare al massimo ${MAX_ENTRIES} condizioni.` });
      return null;
    }
    const next =
      editingIndex === null
        ? [...entries, parsed.data]
        : entries.map((entry, i) => (i === editingIndex ? parsed.data : entry));
    setEntries(next);
    setAnnouncement(editingIndex === null ? `${parsed.data.condition} aggiunta.` : `${parsed.data.condition} modificata.`);
    setDraft(EMPTY_DRAFT);
    setDraftErrors({});
    setEditingIndex(null);
    setFormOpen(false);
    return next;
  }

  function startEdit(index: number) {
    setDraft(draftFrom(entries[index]));
    setDraftErrors({});
    setEditingIndex(index);
    focusForm();
  }

  function cancelDraft() {
    setDraft(EMPTY_DRAFT);
    setDraftErrors({});
    setEditingIndex(null);
    setFormOpen(false);
  }

  function remove(index: number) {
    const removed = entries[index];
    setEntries(entries.filter((_, i) => i !== index));
    setAnnouncement(`${removed.condition} rimossa.`);
  }

  function onSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);

    let list = entries;
    // A filled-in form that wasn't added to the list yet is included automatically.
    if (choice === "entries" && !isEmpty(draft)) {
      const committed = commitDraft();
      if (!committed) return;
      list = committed;
    }

    const payload = { consent, choice, entries: choice === "entries" ? list : [] };
    const check = healthSaveSchema.safeParse(payload);
    if (!check.success) {
      setError(check.error.issues[0]?.message);
      return;
    }

    startTransition(async () => {
      const result = await saveHealthInfo(payload);
      if (result?.ok) onSaved();
      else setError(result?.error ?? "Non è stato possibile salvare. Riprova tra qualche minuto.");
    });
  }

  const conditionError = draftErrors.condition;
  const otherSelected = draft.conditionChoice === OTHER;

  return (
    <form onSubmit={onSave} noValidate className="mt-6 space-y-8">
      <p role="status" className="sr-only">
        {announcement}
      </p>

      {!hasConsent && (
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border-2 border-input p-4 has-checked:border-primary has-checked:bg-primary-soft">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            aria-describedby={`${id}-consent-hint`}
            className="mt-1 size-6 shrink-0 accent-primary"
          />
          <span>
            <span className="block font-bold">Acconsento a salvare queste informazioni sulla mia salute.</span>
            <span id={`${id}-consent-hint`} className="block text-muted-foreground">
              Senza il tuo consenso non salviamo nulla.
            </span>
          </span>
        </label>
      )}

      <fieldset>
        <legend className="font-bold">Cosa vuoi indicare?</legend>
        <div className="mt-3 grid gap-3">
          <RadioRow
            name={`${id}-choice`}
            label="Non ho condizioni rilevanti"
            checked={choice === "none"}
            onChange={() => setChoice("none")}
          />
          <RadioRow
            name={`${id}-choice`}
            label="Voglio indicare una o più condizioni"
            checked={choice === "entries"}
            onChange={() => setChoice("entries")}
          />
        </div>
      </fieldset>

      {choice === "entries" && (
        <div className="space-y-6">
          {entries.length > 0 && (
            <div>
              <h3 className="font-bold">Le condizioni che hai indicato</h3>
              <ul className="mt-3 grid gap-3">
                {entries.map((entry, index) => (
                  <li
                    key={`${entry.condition}-${index}`}
                    className={cn(
                      "rounded-lg border-2 border-border bg-background p-4",
                      editingIndex === index && "border-primary bg-primary-soft",
                    )}
                  >
                    <EntrySummary entry={entry} />
                    {editingIndex === null && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => startEdit(index)}
                          aria-label={`Modifica ${entry.condition}`}
                        >
                          <Pencil aria-hidden="true" />
                          Modifica
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => remove(index)}
                          aria-label={`Rimuovi ${entry.condition}`}
                        >
                          <Trash2 aria-hidden="true" />
                          Rimuovi
                        </Button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {showForm ? (
            <div className="space-y-6 rounded-lg border-2 border-border bg-background p-4 sm:p-6">
              <h3 ref={formHeadingRef} tabIndex={-1} className="text-xl font-bold focus:outline-none">
                {editingIndex !== null
                  ? "Modifica la condizione"
                  : entries.length > 0
                    ? "Aggiungi un'altra condizione"
                    : "Aggiungi una condizione"}
              </h3>

              <fieldset aria-describedby={draftErrors.category ? `${id}-category-error` : undefined}>
                <legend className="font-bold">Categoria</legend>
                <div className="mt-3 grid gap-3">
                  {CATEGORY_VALUES.map((value) => (
                    <RadioRow
                      key={value}
                      name={`${id}-category`}
                      label={CATEGORY_LABELS[value]}
                      checked={draft.category === value}
                      onChange={() => setDraft((d) => ({ ...d, category: value }))}
                    />
                  ))}
                </div>
                <FieldError id={`${id}-category-error`} message={draftErrors.category} />
              </fieldset>

              <div>
                <Label htmlFor={`${id}-condition`}>Condizione</Label>
                <select
                  id={`${id}-condition`}
                  className={cn(FIELD, "mt-2 min-h-12")}
                  value={draft.conditionChoice}
                  onChange={(e) => setDraft((d) => ({ ...d, conditionChoice: e.target.value }))}
                  aria-invalid={!!conditionError && !otherSelected}
                  aria-describedby={conditionError && !otherSelected ? `${id}-condition-error` : undefined}
                >
                  <option value="">Scegli dall&apos;elenco</option>
                  {COMMON_CONDITIONS.map((condition) => (
                    <option key={condition} value={condition}>
                      {condition}
                    </option>
                  ))}
                  <option value={OTHER}>Un&apos;altra condizione (la scrivo io)</option>
                </select>
                {!otherSelected && <FieldError id={`${id}-condition-error`} message={conditionError} />}
              </div>

              {otherSelected && (
                <div>
                  <Label htmlFor={`${id}-condition-text`}>Scrivi la condizione</Label>
                  <Input
                    id={`${id}-condition-text`}
                    className="mt-2"
                    maxLength={MAX_CONDITION}
                    value={draft.conditionText}
                    onChange={(e) => setDraft((d) => ({ ...d, conditionText: e.target.value }))}
                    aria-invalid={!!conditionError}
                    aria-describedby={conditionError ? `${id}-condition-error` : undefined}
                  />
                  <FieldError id={`${id}-condition-error`} message={conditionError} />
                </div>
              )}

              <fieldset aria-describedby={draftErrors.status ? `${id}-status-error` : undefined}>
                <legend className="font-bold">È in corso o passata?</legend>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {STATUS_VALUES.map((value) => (
                    <RadioRow
                      key={value}
                      name={`${id}-status`}
                      label={STATUS_LABELS[value]}
                      checked={draft.status === value}
                      onChange={() => setDraft((d) => ({ ...d, status: value }))}
                    />
                  ))}
                </div>
                <FieldError id={`${id}-status-error`} message={draftErrors.status} />
              </fieldset>

              <div>
                <Label htmlFor={`${id}-note`}>Nota (facoltativa)</Label>
                <textarea
                  id={`${id}-note`}
                  rows={3}
                  maxLength={MAX_NOTE}
                  className={cn(FIELD, "mt-2")}
                  value={draft.note}
                  onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
                  aria-invalid={!!draftErrors.note}
                  aria-describedby={`${id}-note-count${draftErrors.note ? ` ${id}-note-error` : ""}`}
                />
                <p id={`${id}-note-count`} className="mt-1 text-muted-foreground">
                  {draft.note.length} di {MAX_NOTE} caratteri
                </p>
                <FieldError id={`${id}-note-error`} message={draftErrors.note} />
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Button type="button" variant="secondary" onClick={commitDraft}>
                  {editingIndex !== null ? "Salva la modifica" : "Aggiungi alla lista"}
                </Button>
                {(editingIndex !== null || entries.length > 0) && (
                  <Button type="button" variant="ghost" onClick={cancelDraft}>
                    Annulla
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              className="w-full whitespace-normal sm:w-auto"
              onClick={() => {
                setFormOpen(true);
                focusForm();
              }}
            >
              <Plus aria-hidden="true" />
              Aggiungi un&apos;altra condizione
            </Button>
          )}
        </div>
      )}

      <div>
        {error && <FormAlert>{error}</FormAlert>}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button type="submit" size="lg" className="sm:flex-1" disabled={pending}>
            {pending ? "Salvataggio…" : submitLabel}
          </Button>
          {secondaryAction}
        </div>
      </div>
    </form>
  );
}

/** One condition, as shown in lists. */
export function EntrySummary({ entry }: { entry: HealthEntry }) {
  return (
    <div>
      <p className="text-lg font-bold">{entry.condition}</p>
      <p>
        {CATEGORY_LABELS[entry.category]}, {STATUS_LABELS[entry.status].toLowerCase()}
      </p>
      {entry.note && <p className="mt-1 text-muted-foreground">Nota: {entry.note}</p>}
    </div>
  );
}

function RadioRow({
  name,
  label,
  checked,
  onChange,
}: {
  name: string;
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border-2 border-input bg-background px-4 py-2 has-checked:border-primary has-checked:bg-primary-soft">
      <input type="radio" name={name} checked={checked} onChange={onChange} className="size-6 shrink-0 accent-primary" />
      <span className={cn(checked && "font-bold")}>{label}</span>
    </label>
  );
}
