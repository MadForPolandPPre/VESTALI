"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useVoiceBusy } from "./voice-context";

/** Simple view: "Mostra tutto" reveals the full Home on the same page. */
export function ShowAll({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const { busy } = useVoiceBusy();
  const id = useId();
  return (
    <>
      {!open && !busy && (
        <Button type="button" variant="outline" size="lg" className="w-full text-xl" aria-expanded={false} aria-controls={id} onClick={() => setOpen(true)}>
          <ChevronDown aria-hidden="true" />
          Mostra tutto
        </Button>
      )}
      <div id={id} hidden={!open} className="grid gap-6">
        {children}
      </div>
    </>
  );
}
