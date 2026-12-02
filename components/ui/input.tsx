import * as React from "react";
import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "block min-h-12 w-full rounded-lg border-2 border-input bg-background px-4 py-2 text-base text-foreground",
        "placeholder:text-muted-foreground hover:border-primary-strong focus-visible:border-primary disabled:cursor-not-allowed disabled:opacity-60",
        "aria-invalid:border-warning-strong aria-invalid:bg-warning-soft",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
