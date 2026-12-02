"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { FormAlert } from "@/app/(auth)/form-message";
import { Card } from "@/components/shared/card";
import { Button } from "@/components/ui/button";
import { addTipAsHabit, removeTip } from "./actions";
import type { StoryTip } from "./story-tips";

export function StoryTipsCard({ tips, trackedLabels }: { tips: StoryTip[]; trackedLabels: string[] }) {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function run(action: typeof addTipAsHabit, tipId: StoryTip["id"]) {
    setError(undefined);
    startTransition(async () => {
      const result = await action({ tipId });
      if (result && !result.ok) setError(result.error);
    });
  }

  return (
    <Card title="Dalle storie">
      {error && <FormAlert>{error}</FormAlert>}
      {tips.length === 0 ? (
        <p>
          Quando salvi un consiglio da una storia, lo trovi qui.{" "}
          <Link href="/storie" className="font-bold text-primary-strong underline decoration-secondary decoration-2 underline-offset-4 hover:text-foreground hover:decoration-primary-strong">
            Vai alle storie
          </Link>
        </p>
      ) : (
        <ul className="grid gap-3">
          {tips.map((tip) => {
            const tracked = trackedLabels.includes(tip.text.slice(0, 120));
            return (
              <li key={tip.id} className="rounded-lg border-2 border-border bg-background p-4">
                <p className="text-lg">{tip.text}</p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  {tracked ? (
                    <p className="flex min-h-11 items-center gap-2 font-bold text-secondary-strong">
                      <Check aria-hidden="true" className="size-5" />
                      È tra le tue abitudini
                    </p>
                  ) : (
                    <Button size="sm" disabled={pending} onClick={() => run(addTipAsHabit, tip.id)}>
                      Aggiungi come abitudine
                    </Button>
                  )}
                  <Button variant="outline" size="sm" disabled={pending} onClick={() => run(removeTip, tip.id)}>
                    Rimuovi
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
