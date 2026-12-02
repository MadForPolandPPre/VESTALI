"use client";

import { useTransition } from "react";
import { setSimpleView } from "./actions";

/** The small link at the very bottom of Home: "Passa alla vista completa" / "Passa alla vista semplice". */
export function ViewSwitch({ simple }: { simple: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <p className="text-center">
      <button
        type="button"
        data-text-link
        disabled={pending}
        onClick={() => startTransition(async () => void (await setSimpleView(!simple)))}
        className="min-h-11 text-base font-bold text-primary-strong underline decoration-secondary decoration-2 underline-offset-4 hover:text-foreground disabled:opacity-60"
      >
        {simple ? "Passa alla vista completa" : "Passa alla vista semplice"}
      </button>
    </p>
  );
}
