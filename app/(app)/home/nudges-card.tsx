"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Lightbulb } from "lucide-react";
import { FormAlert } from "@/app/(auth)/form-message";
import { Card } from "@/components/shared/card";
import { Button } from "@/components/ui/button";
import type { Nudge } from "@/lib/home/nudges";
import { dismissNudge } from "./actions";

export function NudgesCard({ nudges }: { nudges: Nudge[] }) {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function dismiss(id: Nudge["id"], mode: "never" | "later") {
    setError(undefined);
    startTransition(async () => {
      const result = await dismissNudge({ id, mode });
      if (result && !result.ok) setError(result.error);
    });
  }

  return (
    <Card title="Consigli per te">
      {error && <FormAlert>{error}</FormAlert>}
      <ul className="grid gap-4">
        {nudges.map((nudge) => (
          <li key={nudge.id} className="rounded-lg border-2 border-border bg-background p-4 sm:p-5">
            <p className="flex gap-3 text-lg font-bold">
              <Lightbulb aria-hidden="true" className="mt-1 size-6 shrink-0 text-primary-strong" />
              {nudge.noticed}
            </p>
            <p className="mt-3">Qualche idea, se ti va:</p>
            <ul className="mt-1 list-disc space-y-1 pl-6">
              {nudge.ideas.map((idea) => (
                <li key={idea}>{idea}</li>
              ))}
            </ul>
            <Link
              href={`/storie?topic=${encodeURIComponent(nudge.topic)}`}
              className="mt-3 inline-block font-bold text-primary-strong underline decoration-secondary decoration-2 underline-offset-4 hover:text-foreground hover:decoration-primary-strong"
            >
              Leggi le storie su questo tema
            </Link>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <Button variant="outline" size="sm" disabled={pending} onClick={() => dismiss(nudge.id, "never")}>
                Non fa per me
              </Button>
              <Button variant="ghost" size="sm" disabled={pending} onClick={() => dismiss(nudge.id, "later")}>
                Ricordamelo dopo
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
