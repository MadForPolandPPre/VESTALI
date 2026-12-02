"use client";

import { useState, useTransition } from "react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { setVolunteer } from "./actions";

export function VolunteerToggle({ initial }: { initial: boolean }) {
  const [checked, setChecked] = useState(initial);
  const [status, setStatus] = useState("");
  const [pending, startTransition] = useTransition();

  function onChange(next: boolean) {
    setChecked(next);
    setStatus("Salvataggio…");
    startTransition(async () => {
      const { ok } = await setVolunteer(next);
      if (ok) {
        setStatus(next ? "Salvato: sei disponibile come volontario." : "Salvato: non sei disponibile come volontario.");
      } else {
        setChecked(!next);
        setStatus("Non è stato possibile salvare. Riprova.");
      }
    });
  }

  return (
    <div>
      <Label htmlFor="isVolunteer">Vuoi fare volontariato?</Label>
      <p id="isVolunteer-hint" className="mt-1 text-muted-foreground">
        Puoi cambiare idea quando vuoi.
      </p>
      <Switch
        id="isVolunteer"
        className="mt-3"
        checked={checked}
        disabled={pending}
        onChange={(e) => onChange(e.target.checked)}
        aria-describedby="isVolunteer-hint"
      />
      <p id="isVolunteer-status" role="status" className="mt-2 min-h-[1.6em] text-muted-foreground">
        {status}
      </p>
    </div>
  );
}
