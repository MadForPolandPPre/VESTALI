"use client";

import Link from "next/link";
import { Bookmark, BookmarkCheck, Check, ExternalLink, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CardItem } from "../_lib/types";
import type { useItemState } from "./use-item-state";

type ItemState = ReturnType<typeof useItemState>;

/** The main link of an item. Opening it counts as reading it. */
export function ItemLink({
  item,
  state,
  variant = "default",
  size = "sm",
}: {
  item: CardItem;
  state: ItemState;
  variant?: "default" | "outline" | "link";
  size?: "sm" | "default" | "lg";
}) {
  if (!item.external) {
    return (
      <Button asChild variant={variant} size={size}>
        <Link href={item.href} onClick={state.markOpened}>
          {item.linkLabel}
        </Link>
      </Button>
    );
  }

  const english = item.sourceLang === "en";
  return (
    <Button asChild variant={variant} size={size}>
      <a
        href={item.href}
        target="_blank"
        rel="noopener noreferrer"
        hrefLang={english ? "en" : "it"}
        onClick={state.markOpened}
      >
        {item.linkLabel}
        <ExternalLink aria-hidden="true" />
        <span className="sr-only">{english ? " (in inglese, si apre in una nuova scheda)" : " (si apre in una nuova scheda)"}</span>
      </a>
    </Button>
  );
}

/** "Salva per dopo" and "Segna come letto". */
export function ItemButtons({ state, className }: { state: ItemState; className?: string }) {
  // Buttons are not disabled while saving: disabling a focused button would lose keyboard focus.
  const guard = (action: () => void) => () => {
    if (!state.pending) action();
  };

  return (
    <div className={cn("flex flex-wrap gap-3", className)}>
      <Button
        type="button"
        variant={state.saved ? "secondary" : "outline"}
        size="sm"
        onClick={guard(state.toggleSaved)}
        aria-label={state.saved ? "Salvato. Premi per togliere dai salvati" : undefined}
      >
        {state.saved ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />}
        {state.saved ? "Salvato" : "Salva per dopo"}
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={guard(state.toggleRead)}>
        {state.read ? <RotateCcw aria-hidden="true" /> : <Check aria-hidden="true" />}
        {state.read ? "Segna come da leggere" : "Segna come letto"}
      </Button>
    </div>
  );
}

/** Announces the result to screen readers; shows it on screen only when something went wrong. */
export function ItemStatus({ state }: { state: ItemState }) {
  return (
    <p role="status" className={state.failed ? "mt-3 font-bold text-warning-strong" : "sr-only"}>
      {state.status}
    </p>
  );
}
