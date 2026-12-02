"use client";

import { useState, useTransition } from "react";
import { Card } from "@/components/shared/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { setStoriesFromHabits } from "./actions";

export function SettingsCard({ initial }: { initial: boolean }) {
  const [checked, setChecked] = useState(initial);
  const [status, setStatus] = useState("");
  const [pending, startTransition] = useTransition();

  function onChange(next: boolean) {
    setChecked(next);
    setStatus("Salvataggio…");
    startTransition(async () => {
      const result = await setStoriesFromHabits(next);
      if (result?.ok) setStatus("Salvato.");
      else {
        setChecked(!next);
        setStatus("Non è stato possibile salvare. Riprova.");
      }
    });
  }

  return (
    <Card title="Impostazioni">
      <Label htmlFor="stories-from-habits">Usa le mie abitudini per suggerirmi storie</Label>
      <p id="stories-from-habits-hint" className="mt-1 text-muted-foreground">
        Ti proporremo storie sui temi legati alle abitudini che segni. Nessun altro vede le tue abitudini.
      </p>
      <Switch
        id="stories-from-habits"
        className="mt-3"
        checked={checked}
        disabled={pending}
        onChange={(e) => onChange(e.target.checked)}
        aria-describedby="stories-from-habits-hint"
      />
      <p role="status" className="mt-2 min-h-[1.6em] text-muted-foreground">
        {status}
      </p>
    </Card>
  );
}
