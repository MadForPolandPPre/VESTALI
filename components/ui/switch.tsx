import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * On/off switch built on a native checkbox (keyboard and screen-reader friendly).
 * Pair it with a <Label htmlFor={id}>. Shows "Sì" / "No" so the state never relies on color alone.
 */
function Switch({ className, checked, ...props }: Omit<React.ComponentProps<"input">, "type">) {
  return (
    <span className={cn("inline-flex items-center gap-3", className)}>
      <span className="relative inline-flex h-9 w-16 shrink-0">
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          className="peer absolute inset-0 z-10 m-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
          {...props}
        />
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 rounded-full border-2 border-input bg-card transition-colors",
            "peer-checked:border-primary peer-checked:bg-primary",
            "peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-ring",
            "peer-disabled:opacity-60",
          )}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1.5 left-1.5 size-6 rounded-full bg-input transition-transform peer-checked:translate-x-7 peer-checked:bg-primary-foreground"
        />
      </span>
      <span aria-hidden="true" className="min-w-6 font-bold">
        {checked ? "Sì" : "No"}
      </span>
    </span>
  );
}

export { Switch };
