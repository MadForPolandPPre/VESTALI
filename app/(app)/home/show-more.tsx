"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * "Mostra di più": a full-width button that slides extra content open like a curtain.
 * Closed by default. While closed the content is inert: it can't be focused or read aloud.
 */
export function ShowMore({ hint, children }: { hint?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const contentId = useId();

  return (
    <section>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-16 w-full items-center justify-between gap-4 rounded-xl border border-border bg-card px-5 py-3 text-left transition-colors hover:border-primary-strong hover:bg-primary-soft sm:px-6"
      >
        <span>
          <span className="block text-lg font-bold">{open ? "Mostra di meno" : "Mostra di più"}</span>
          {hint && <span className="block text-muted-foreground">{hint}</span>}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-7 shrink-0 text-primary-strong transition-transform duration-300 motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>
      <div
        id={contentId}
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="overflow-hidden">
          <div className="grid gap-6 pt-4">{children}</div>
        </div>
      </div>
    </section>
  );
}
