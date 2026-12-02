"use client";

import { startTransition, useActionState, useEffect, useId, useRef, useState } from "react";
import { CircleAlert, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useLoginRequired } from "@/components/shared/login-required-dialog";
import { cn } from "@/lib/utils";
import { deleteReminder, saveReminder } from "../actions";
import type { ItemCode, ItemGroup } from "../_lib/catalog";
import { MONTH_NAMES, capitalize } from "../_lib/format";
import type { ReminderView, YearMonth } from "../_lib/schedule";
import { YEARS_BACK, type ReminderFormState } from "../_lib/schema";
import { CalendarLink, ReminderFacts } from "./reminder-details";

const IDLE: ReminderFormState = { status: "idle" };

// Same look as the shared Input component.
const SELECT_CLASS =
  "mt-2 block min-h-12 w-full rounded-lg border-2 border-input bg-background px-4 py-2 text-base text-foreground hover:border-primary-strong focus-visible:border-primary aria-invalid:border-warning-strong aria-invalid:bg-warning-soft";

type Mode = "view" | "edit" | "confirm-delete";

function SubmitButton({
  children,
  pending,
  pendingLabel,
}: {
  children: React.ReactNode;
  pending: boolean;
  pendingLabel: string;
}) {
  // Not disabled while pending, so keyboard focus stays on the button; a second click only repeats the same save.
  return (
    <Button type="submit" aria-busy={pending || undefined}>
      {pending ? pendingLabel : children}
    </Button>
  );
}

function FormError({ id, message }: { id?: string; message: string }) {
  return (
    <p
      id={id}
      role="alert"
      className="flex items-start gap-2 rounded-lg border-2 border-warning-strong bg-warning-soft p-3 font-bold text-warning-strong"
    >
      <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      {message}
    </p>
  );
}

export function ReminderPanel({
  code,
  title,
  group,
  view,
  today,
  isGuest,
}: {
  code: ItemCode;
  title: string;
  group: ItemGroup;
  view: ReminderView | null;
  today: YearMonth;
  isGuest: boolean;
}) {
  const { askToLogin, loginDialog } = useLoginRequired();
  const [mode, setMode] = useState<Mode>("view");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  // Errors from an earlier attempt are hidden again when the form is reopened.
  const [dismissedAt, setDismissedAt] = useState(0);

  // Results are stamped with this browser's clock, so they compare safely with `dismissedAt`.
  const [saveState, saveAction, saving] = useActionState(async (prev: ReminderFormState, formData: FormData) => {
    const result = await saveReminder(prev, formData);
    if (result.status === "saved") setMode("view");
    return result.status === "idle" ? result : { ...result, at: Date.now() };
  }, IDLE);
  const [deleteState, deleteAction, deleting] = useActionState(async (prev: ReminderFormState, formData: FormData) => {
    const result = await deleteReminder(prev, formData);
    if (result.status === "deleted") setMode("view");
    return result.status === "idle" ? result : { ...result, at: Date.now() };
  }, IDLE);

  const headingId = useId();
  const legendId = useId();
  const hintId = useId();
  const monthId = useId();
  const yearId = useId();
  const errorId = useId();

  const openerRef = useRef<HTMLButtonElement>(null);
  const monthRef = useRef<HTMLSelectElement>(null);
  const confirmRef = useRef<HTMLParagraphElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const returnFocus = useRef<"opener" | "status" | null>(null);

  // Move keyboard focus to where the person needs it next, so nobody gets lost when parts appear or disappear.
  useEffect(() => {
    if (mode === "edit") monthRef.current?.focus();
    else if (mode === "confirm-delete") confirmRef.current?.focus();
    else if (returnFocus.current === "opener") openerRef.current?.focus();
    returnFocus.current = null;
  }, [mode]);

  useEffect(() => {
    if (saveState.status === "saved" || deleteState.status === "deleted") statusRef.current?.focus();
  }, [saveState, deleteState]);

  function openEdit() {
    setMonth(view ? String(view.lastDone.month) : "");
    setYear(view ? String(view.lastDone.year) : "");
    setDismissedAt(Date.now());
    setMode("edit");
  }

  function close() {
    returnFocus.current = "opener";
    setDismissedAt(Date.now());
    setMode("view");
  }

  // Submitted with onSubmit rather than the form's action prop: React resets action-prop forms after
  // every submission, which would clear the chosen month and year when the server returns an error.
  function submitWith(dispatch: (payload: FormData) => void) {
    return (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const formData = new FormData(event.currentTarget);
      startTransition(() => dispatch(formData));
    };
  }

  const saveError = saveState.status === "error" && saveState.at > dismissedAt ? saveState : null;
  const deleteError = deleteState.status === "error" && deleteState.at > dismissedAt ? deleteState : null;
  const latestSuccess = [saveState, deleteState]
    .filter((s) => s.status === "saved" || s.status === "deleted")
    .sort((a, b) => ("at" in b ? b.at : 0) - ("at" in a ? a.at : 0))[0];

  const years = Array.from({ length: YEARS_BACK + 1 }, (_, i) => today.year - i);
  const describedBy = (field: "month" | "year") =>
    [hintId, saveError && (!saveError.field || saveError.field === field) ? errorId : null].filter(Boolean).join(" ");

  return (
    <div className="mt-6 border-t border-border pt-5">
      <h4 id={headingId} className="text-lg font-bold">
        Il tuo promemoria
      </h4>

      {mode === "view" &&
        (view ? (
          <div className="mt-3 space-y-4">
            <ReminderFacts view={view} group={group} />
            <div className="flex flex-wrap gap-3">
              <CalendarLink code={code} view={view} title={title} />
              <Button ref={openerRef} type="button" variant="outline" onClick={openEdit}>
                <Pencil aria-hidden="true" />
                Cambia la data
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setDismissedAt(Date.now());
                  setMode("confirm-delete");
                }}
              >
                <Trash2 aria-hidden="true" />
                Elimina
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            <p className="text-muted-foreground">
              Segna quando l’hai fatto l’ultima volta: ti diremo quando è prevista la prossima.
            </p>
            <Button
              ref={openerRef}
              type="button"
              variant="outline"
              onClick={isGuest ? () => askToLogin("per salvare i promemoria") : openEdit}
            >
              <Plus aria-hidden="true" />
              Segna quando l’hai fatto
            </Button>
          </div>
        ))}

      {mode === "edit" && (
        <form onSubmit={submitWith(saveAction)} className="mt-3 space-y-4 rounded-lg border border-border bg-background p-4">
          <input type="hidden" name="item" value={code} />
          <fieldset aria-describedby={hintId}>
            <legend id={legendId} className="text-lg font-bold">
              {group === "screening"
                ? "Quando hai fatto questo esame l’ultima volta?"
                : "Quando hai fatto questo vaccino l’ultima volta?"}
            </legend>
            <p id={hintId} className="mt-1 text-muted-foreground">
              Se non ricordi il mese esatto, scegli quello più vicino.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor={monthId}>Mese</Label>
                <select
                  ref={monthRef}
                  id={monthId}
                  name="month"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  aria-describedby={describedBy("month")}
                  aria-invalid={saveError && (!saveError.field || saveError.field === "month") ? true : undefined}
                  className={SELECT_CLASS}
                >
                  <option value="">Scegli il mese</option>
                  {MONTH_NAMES.map((name, i) => (
                    <option key={name} value={i + 1}>
                      {capitalize(name)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor={yearId}>Anno</Label>
                <select
                  id={yearId}
                  name="year"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  aria-describedby={describedBy("year")}
                  aria-invalid={saveError && (!saveError.field || saveError.field === "year") ? true : undefined}
                  className={SELECT_CLASS}
                >
                  <option value="">Scegli l’anno</option>
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </fieldset>
          {saveError && <FormError id={errorId} message={saveError.message} />}
          <div className="flex flex-wrap gap-3">
            <SubmitButton pending={saving} pendingLabel="Salvataggio…">
              Salva
            </SubmitButton>
            <Button type="button" variant="outline" onClick={close}>
              Annulla
            </Button>
          </div>
        </form>
      )}

      {mode === "confirm-delete" && (
        <div className="mt-3 space-y-3 rounded-lg border-2 border-warning-strong bg-warning-soft p-4">
          <p ref={confirmRef} tabIndex={-1} className="font-bold text-warning-strong">
            Vuoi eliminare il promemoria per «{title}»?
          </p>
          <form onSubmit={submitWith(deleteAction)} className="flex flex-wrap gap-3">
            <input type="hidden" name="item" value={code} />
            <SubmitButton pending={deleting} pendingLabel="Eliminazione…">
              Sì, elimina
            </SubmitButton>
            <Button type="button" variant="outline" onClick={close}>
              No, tienilo
            </Button>
          </form>
          {deleteError && <FormError message={deleteError.message} />}
        </div>
      )}

      {/* Always in the page, so screen readers announce changes; focused after a save or delete. */}
      <p
        ref={statusRef}
        tabIndex={-1}
        role="status"
        className={cn(
          "mt-3 font-bold text-secondary-strong",
          !(latestSuccess && mode === "view") && "sr-only",
        )}
      >
        {latestSuccess && "message" in latestSuccess ? latestSuccess.message : ""}
      </p>

      {isGuest && loginDialog}
    </div>
  );
}
