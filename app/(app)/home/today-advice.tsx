"use client";

import { Card } from "@/components/shared/card";
import { AdviceView, type SavedPlan } from "./plan-card";
import { useVoiceBusy } from "./voice-context";

/** Simple view: today's advice, if there is a plan. Hidden while the voice card asks for confirmation. */
export function TodayAdvice({ saved }: { saved: SavedPlan }) {
  const { busy } = useVoiceBusy();
  if (!saved || busy) return null;
  return (
    <Card>
      <AdviceView {...saved} guest={false} standalone />
    </Card>
  );
}
