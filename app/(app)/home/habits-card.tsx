"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Minus, Plus } from "lucide-react";
import { FormAlert } from "@/app/(auth)/form-message";
import { Card } from "@/components/shared/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { dayLong, weekdayShort } from "@/lib/home/dates";
import { BUILT_IN_HABITS, DEFAULT_HABIT_KEYS, formatValue, logKey, type LogMap, type TrackedHabit } from "@/lib/home/habits";
import { cn } from "@/lib/utils";
import { logHabit, saveHabitSelection } from "./actions";

type HabitsCardProps = {
  habits: TrackedHabit[];
  logs: LogMap;
  today: string;
  yesterday: string;
  /** The last 7 days, oldest first. */
  week: string[];
};

export function HabitsCard({ habits, logs, today, yesterday, week }: HabitsCardProps) {
  const active = habits.filter((h) => h.active);
  const [choosing, setChoosing] = useState(active.length === 0);
  const [day, setDay] = useState<"today" | "yesterday">("today");
  const [error, setError] = useState<string>();
  const [, startTransition] = useTransition();
  const [shownLogs, setOptimistic] = useOptimistic(logs, (state, change: { key: string; value: number }) => ({
    ...state,
    [change.key]: change.value,
  }));

  const date = day === "today" ? today : yesterday;

  function save(habitKey: string, value: number) {
    setError(undefined);
    startTransition(async () => {
      setOptimistic({ key: logKey(date, habitKey), value });
      const result = await logHabit({ habitKey, date, value });
      if (result && !result.ok) setError(result.error);
    });
  }

  if (choosing) {
    return (
      <Card title="Le mie abitudini oggi">
        <HabitPicker habits={habits} firstTime={active.length === 0} onDone={() => setChoosing(false)} />
      </Card>
    );
  }

  return (
    <Card title="Le mie abitudini oggi">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border-2 border-input p-1" role="group" aria-label="Giorno">
          {(["today", "yesterday"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={day === option}
              onClick={() => setDay(option)}
              className={cn(
                "min-h-11 rounded-md px-5 font-bold",
                day === option ? "bg-primary-strong text-primary-foreground" : "hover:bg-primary-soft",
              )}
            >
              {option === "today" ? "Oggi" : "Ieri"}
            </button>
          ))}
        </div>
        <Button variant="outline" size="sm" onClick={() => setChoosing(true)}>
          Cambia abitudini
        </Button>
      </div>
      <p className="mt-3 text-muted-foreground">Stai segnando: {dayLong(date)}</p>

      {error && (
        <div className="mt-4">
          <FormAlert>{error}</FormAlert>
        </div>
      )}

      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {active.map((habit) => {
          const value = shownLogs[logKey(date, habit.key)];
          return (
            <li key={habit.key} className="rounded-lg border-2 border-border bg-background p-4">
              {habit.kind === "yesno" ? (
                <>
                  <Label htmlFor={`habit-${habit.key}`}>{habit.label}</Label>
                  <Switch
                    id={`habit-${habit.key}`}
                    className="mt-3"
                    checked={value === 1}
                    onChange={(e) => save(habit.key, e.target.checked ? 1 : 0)}
                  />
                </>
              ) : (
                <Stepper habit={habit} value={value} onChange={(v) => save(habit.key, v)} />
              )}
            </li>
          );
        })}
      </ul>

      <WeekView habits={active} logs={shownLogs} week={week} />
    </Card>
  );
}

function Stepper({ habit, value, onChange }: { habit: TrackedHabit; value: number | undefined; onChange: (v: number) => void }) {
  const step = habit.step ?? 1;
  const max = habit.max ?? 1000;
  const current = value ?? 0;
  const round = (n: number) => Math.round(n * 10) / 10;
  return (
    <div>
      <p className="font-bold" id={`habit-${habit.key}-label`}>
        {habit.label}
      </p>
      <div className="mt-3 flex items-center gap-3">
        <Button
          type="button"
          variant="outline"
          className="size-12 shrink-0 px-0"
          disabled={current <= 0}
          onClick={() => onChange(round(Math.max(0, current - step)))}
          aria-label={`Meno ${habit.label.toLowerCase()}`}
        >
          <Minus aria-hidden="true" />
        </Button>
        <p className="min-w-0 flex-1 text-center text-lg font-bold" aria-live="polite">
          {value === undefined ? <span className="font-normal text-muted-foreground">Non segnato</span> : formatValue(habit, value)}
        </p>
        <Button
          type="button"
          variant="outline"
          className="size-12 shrink-0 px-0"
          disabled={current >= max}
          onClick={() => onChange(round(Math.min(max, value === undefined ? step : current + step)))}
          aria-label={`Più ${habit.label.toLowerCase()}`}
        >
          <Plus aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

function WeekView({ habits, logs, week }: { habits: TrackedHabit[]; logs: LogMap; week: string[] }) {
  return (
    <section className="mt-8" aria-labelledby="week-title">
      <h3 id="week-title" className="text-xl font-bold">
        Gli ultimi 7 giorni
      </h3>
      <div className="mt-4 grid gap-5">
        {habits.map((habit) => {
          const values = week.map((d) => logs[logKey(d, habit.key)]);
          const top = Math.max(1, ...values.filter((v): v is number => v !== undefined));
          return (
            <div key={habit.key}>
              <p className="font-bold">{habit.label}</p>
              <ul className="mt-2 grid grid-cols-7 gap-1 text-center">
                {week.map((d, i) => {
                  const v = values[i];
                  const description = `${dayLong(d)}: ${v === undefined ? "non segnato" : formatValue(habit, v)}`;
                  return (
                    <li key={d} className="flex flex-col items-center gap-1">
                      <span className="sr-only">{description}</span>
                      {habit.kind === "yesno" ? (
                        <span
                          aria-hidden="true"
                          className={cn(
                            "mt-3 size-6 rounded-full border-2",
                            v === 1 ? "border-primary-strong bg-primary-strong" : "border-input bg-card",
                            v === undefined && "border-dashed",
                          )}
                        />
                      ) : (
                        <span aria-hidden="true" className="flex h-12 w-full max-w-8 items-end rounded bg-primary-soft">
                          {v !== undefined && v > 0 && (
                            <span className="w-full rounded bg-primary-strong" style={{ height: `${Math.max(10, (v / top) * 100)}%` }} />
                          )}
                        </span>
                      )}
                      <span aria-hidden="true" className="text-sm text-muted-foreground">
                        {weekdayShort(d)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function HabitPicker({ habits, firstTime, onDone }: { habits: TrackedHabit[]; firstTime: boolean; onDone: () => void }) {
  const customs = habits.filter((h) => h.custom);
  const options = [...BUILT_IN_HABITS.map((h) => ({ key: h.key, label: h.label })), ...customs.map((h) => ({ key: h.key, label: h.label }))];
  const [selected, setSelected] = useState<Set<string>>(
    new Set(firstTime ? DEFAULT_HABIT_KEYS : habits.filter((h) => h.active).map((h) => h.key)),
  );
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function toggle(key: string, on: boolean) {
    const next = new Set(selected);
    if (on) next.add(key);
    else next.delete(key);
    setSelected(next);
  }

  function save() {
    setError(undefined);
    startTransition(async () => {
      const result = await saveHabitSelection({ keys: [...selected] });
      if (result?.ok) onDone();
      else setError(result?.error);
    });
  }

  return (
    <div>
      <p>
        {firstTime
          ? "Scegli le abitudini che vuoi segnare ogni giorno. Puoi cambiarle quando vuoi."
          : "Scegli le abitudini da segnare. Quelle che togli restano nello storico."}
      </p>
      <fieldset className="mt-4">
        <legend className="sr-only">Abitudini da segnare</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {options.map((option) => (
            <label
              key={option.key}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border-2 border-input bg-background px-4 py-2 has-checked:border-primary has-checked:bg-primary-soft"
            >
              <input
                type="checkbox"
                checked={selected.has(option.key)}
                onChange={(e) => toggle(option.key, e.target.checked)}
                className="size-6 shrink-0 accent-primary"
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {error && (
        <div className="mt-4">
          <FormAlert>{error}</FormAlert>
        </div>
      )}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Button size="lg" onClick={save} disabled={pending}>
          {pending ? "Salvataggio…" : firstTime ? "Inizia" : "Salva"}
        </Button>
        {!firstTime && (
          <Button variant="outline" size="lg" onClick={onDone}>
            Annulla
          </Button>
        )}
      </div>
    </div>
  );
}
