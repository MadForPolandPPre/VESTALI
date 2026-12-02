// TEMPORARY DEMO ONLY: see personas.ts.
// A plain form, so it works even before JavaScript loads.

import { FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { chooseDemoPersona } from "./actions";
import { DEMO_PERSONAS, getDemoPersona } from "./personas";

export async function DemoPersonaPicker() {
  const current = await getDemoPersona();

  return (
    <section
      aria-labelledby="demo-persona-title"
      className="mb-8 rounded-xl border-2 border-dashed border-input bg-card p-6"
    >
      <h2 id="demo-persona-title" className="flex items-center gap-2 text-xl font-bold">
        <FlaskConical aria-hidden="true" className="size-6 text-primary-strong" />
        Solo per la prova: persona di esempio
      </h2>
      <p id="demo-persona-hint" className="mt-1 text-muted-foreground">
        Persone inventate, per vedere come cambiano le notizie. Questa parte sparirà quando l’app conoscerà i
        tuoi argomenti di salute.
      </p>
      <form action={chooseDemoPersona} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="persona" className="block leading-snug font-bold">
            Persona
          </label>
          <select
            id="persona"
            name="persona"
            defaultValue={current.id}
            aria-describedby="demo-persona-hint"
            className="mt-2 block min-h-12 w-full rounded-lg border-2 border-input bg-background px-4 py-2 text-base text-foreground"
          >
            {DEMO_PERSONAS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" variant="secondary">
          Mostra
        </Button>
      </form>
    </section>
  );
}
