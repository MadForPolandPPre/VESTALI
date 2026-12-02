"use client";

import { useRef } from "react";
import { Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Red is for emergencies only: this is the one place it is used on Home.
const DANGER = "bg-danger text-danger-foreground hover:bg-danger/90";

/** "Chiama 112": asks for confirmation, then opens the phone dialer. Nothing else. */
export function Call112({ size = "default", className }: { size?: "default" | "lg"; className?: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  return (
    <>
      <Button type="button" size={size} className={cn(DANGER, className)} onClick={() => dialogRef.current?.showModal()}>
        <Phone aria-hidden="true" />
        Chiama 112
      </Button>
      <dialog
        ref={dialogRef}
        aria-labelledby="call-112-title"
        className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-xl border border-border bg-card p-6 text-foreground backdrop:bg-foreground/50"
      >
        <h2 id="call-112-title" className="text-2xl font-bold">
          Vuoi chiamare il 112?
        </h2>
        <p className="mt-2">Il 112 è il numero unico per le emergenze.</p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Button asChild size="lg" className={cn(DANGER, "sm:flex-1")}>
            <a href="tel:112" onClick={() => dialogRef.current?.close()}>
              <Phone aria-hidden="true" />
              Sì, chiama il 112
            </a>
          </Button>
          <Button type="button" variant="outline" size="lg" className="sm:flex-1" onClick={() => dialogRef.current?.close()}>
            Annulla
          </Button>
        </div>
      </dialog>
    </>
  );
}
