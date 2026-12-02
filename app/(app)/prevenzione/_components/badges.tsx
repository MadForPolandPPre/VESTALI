import { CalendarClock, CircleAlert, CircleCheck, Info, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReminderStatus } from "../_lib/schedule";

type Tone = "primary" | "secondary" | "warning" | "neutral";

export function Badge({ children, tone }: { children: React.ReactNode; tone: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-sm font-bold [&_svg]:size-4 [&_svg]:shrink-0",
        tone === "primary" && "bg-primary-soft text-primary-strong",
        tone === "secondary" && "bg-secondary-soft text-secondary-strong",
        tone === "warning" && "border border-warning-strong bg-warning-soft text-warning-strong",
        tone === "neutral" && "border border-input bg-card text-foreground",
      )}
    >
      {children}
    </span>
  );
}

const STATUS: Record<ReminderStatus, { label: string; icon: LucideIcon; tone: Tone }> = {
  now: { label: "È il momento", icon: CircleAlert, tone: "warning" },
  soon: { label: "Si avvicina", icon: CalendarClock, tone: "primary" },
  ok: { label: "In programma", icon: CircleCheck, tone: "secondary" },
  done: { label: "Fatto", icon: CircleCheck, tone: "secondary" },
  "aged-out": { label: "Oltre l’età del programma", icon: Info, tone: "neutral" },
};

/** Status in words with an icon: never color alone. */
export function StatusBadge({ status }: { status: ReminderStatus }) {
  const { label, icon: Icon, tone } = STATUS[status];
  return (
    <Badge tone={tone}>
      <Icon aria-hidden="true" />
      {label}
    </Badge>
  );
}
