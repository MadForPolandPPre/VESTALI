"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { withReturnTo } from "@/lib/return-to";

type LoginRequiredDialogProps = {
  open: boolean;
  onClose: () => void;
  /** What the account unlocks, e.g. "per raccontare la tua storia". */
  reason: string;
};

/**
 * "Serve un account": shown when a guest taps something that needs an account.
 * After login or sign-up, the person comes back to the page they were on.
 * Easiest to use through useLoginRequired() below.
 */
export function LoginRequiredDialog({ open, onClose, reason }: LoginRequiredDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [returnTo, setReturnTo] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setReturnTo(`${window.location.pathname}${window.location.search}`);
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-auto w-[min(30rem,calc(100%-2rem))] rounded-xl border border-border bg-card p-6 text-foreground backdrop:bg-foreground/50"
    >
      <span className="mb-4 flex size-14 items-center justify-center rounded-full bg-primary-soft text-primary-strong">
        <UserRound aria-hidden="true" className="size-7" />
      </span>
      <h2 id={titleId} className="text-2xl font-bold">
        Serve un account
      </h2>
      {/* One text, and a new paragraph for each reason: browser translators (e.g. Chrome's) replace
          page text, and React crashes if it later inserts text next to a replaced piece. */}
      <p key={reason} className="mt-2">{`Accedi o crea un account ${reason}. È gratuito.`}</p>
      <div className="mt-6 flex flex-col gap-3">
        <Button asChild size="lg">
          <Link href={withReturnTo("/registrati", returnTo)}>Registrati</Link>
        </Button>
        <Button asChild variant="secondary" size="lg">
          <Link href={withReturnTo("/accedi", returnTo)}>Accedi</Link>
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={onClose}>
          Continua a guardare
        </Button>
      </div>
    </dialog>
  );
}

/**
 * One dialog for a whole page or section:
 *
 *   const { askToLogin, loginDialog } = useLoginRequired();
 *   <Button onClick={() => (isGuest ? askToLogin("per salvare le storie") : save())}>Salva</Button>
 *   {loginDialog}
 */
export function useLoginRequired() {
  const [reason, setReason] = useState<string | null>(null);
  return {
    askToLogin: (why: string) => setReason(why),
    loginDialog: <LoginRequiredDialog open={reason !== null} reason={reason ?? ""} onClose={() => setReason(null)} />,
  };
}
