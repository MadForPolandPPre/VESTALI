"use client";

import { useId, useRef } from "react";
import { Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// The phone numbers in one place. Red is for 112 only; pastel lilac is for 116 117 only.
const SERVICES = {
  "112": {
    dial: "112",
    display: "112",
    caption: "Emergenze",
    tone: "bg-danger text-danger-foreground hover:bg-danger/90",
    question: "Vuoi chiamare il 112?",
    details: ["Il 112 è il numero unico per le emergenze."],
  },
  "116117": {
    dial: "116117",
    display: "116 117",
    caption: "Guardia medica",
    tone: "border-2 border-helpline-strong bg-helpline text-helpline-foreground hover:bg-helpline-hover",
    question: "Vuoi chiamare il 116 117?",
    details: [
      "Il 116 117 è il numero europeo gratuito per le cure mediche non urgenti, come la guardia medica.",
      "Se è un'emergenza, chiama il 112.",
      "Se nella tua regione non è attivo, chiama la guardia medica della tua ASL.",
    ],
  },
} as const;

type Service = keyof typeof SERVICES;

type EmergencyCallProps = {
  service: Service;
  /** "tile": number on top, what it is for below (used side by side on Home). "button": one line, "Chiama 112". */
  variant?: "tile" | "button";
  size?: "default" | "lg";
  className?: string;
};

/** Asks for confirmation, then opens the phone dialer. Nothing else. */
export function EmergencyCall({ service, variant = "button", size = "default", className }: EmergencyCallProps) {
  const s = SERVICES[service];
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  return (
    <>
      {variant === "tile" ? (
        <Button
          type="button"
          size="lg"
          className={cn(s.tone, "h-auto min-h-16 flex-col gap-0.5 px-3 py-2 leading-tight whitespace-normal", className)}
          onClick={() => dialogRef.current?.showModal()}
        >
          <span className="flex flex-wrap items-center justify-center gap-x-2 text-xl">
            <Phone aria-hidden="true" />
            <span className="sr-only">Chiama il </span>
            <span className="whitespace-nowrap">{s.display}</span>
          </span>
          <span className="text-sm font-semibold">{s.caption}</span>
        </Button>
      ) : (
        <Button type="button" size={size} className={cn(s.tone, className)} onClick={() => dialogRef.current?.showModal()}>
          <Phone aria-hidden="true" />
          Chiama {s.display}
        </Button>
      )}
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-xl border border-border bg-card p-6 text-foreground backdrop:bg-foreground/50"
      >
        <h2 id={titleId} className="text-2xl font-bold">
          {s.question}
        </h2>
        {s.details.map((line) => (
          <p key={line} className="mt-2">
            {line}
          </p>
        ))}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Button asChild size="lg" className={cn(s.tone, "sm:flex-1")}>
            <a href={`tel:${s.dial}`} onClick={() => dialogRef.current?.close()}>
              <Phone aria-hidden="true" />
              Sì, chiama il {s.display}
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

/** 112 and 116 117 side by side, the same size. */
export function EmergencyButtons({ className }: { className?: string }) {
  return (
    <div role="group" aria-label="Numeri utili" className={cn("grid w-full grid-cols-2 gap-3 sm:w-auto", className)}>
      <EmergencyCall service="112" variant="tile" />
      <EmergencyCall service="116117" variant="tile" />
    </div>
  );
}
