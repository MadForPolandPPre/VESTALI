"use client";

import { useId } from "react";
import { BookOpen, CircleCheck, Languages, Lightbulb, Newspaper, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { toSnapshot, type CardItem, type ItemKind } from "../_lib/types";
import { ItemButtons, ItemLink, ItemStatus } from "./item-controls";
import { useItemState } from "./use-item-state";

const KINDS: Record<ItemKind, { label: string; icon: LucideIcon }> = {
  notizia: { label: "Notizia", icon: Newspaper },
  consiglio: { label: "Consiglio", icon: Lightbulb },
  approfondimento: { label: "Approfondimento", icon: BookOpen },
};

export function Badge({ children, tone }: { children: React.ReactNode; tone: "primary" | "secondary" | "neutral" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-sm font-bold [&_svg]:size-4 [&_svg]:shrink-0",
        tone === "primary" && "bg-primary-soft text-primary-strong",
        tone === "secondary" && "bg-secondary-soft text-secondary-strong",
        tone === "neutral" && "border border-input bg-background text-foreground",
      )}
    >
      {children}
    </span>
  );
}

export function LanguageNote({ item, className }: { item: CardItem; className?: string }) {
  if (item.sourceLang === "it") return null;
  const text = item.translated
    ? "Tradotta automaticamente dall’inglese: il testo originale è in inglese."
    : item.textLang === "en"
      ? "Notizia in inglese."
      : "La fonte è in inglese.";
  return (
    <p className={cn("mt-2 flex items-center gap-2 text-muted-foreground", className)}>
      <Languages aria-hidden="true" className="size-5 shrink-0" />
      {text}
    </p>
  );
}

export function NewsCard({
  item,
  initialSaved,
  initialRead,
}: {
  item: CardItem;
  initialSaved: boolean;
  initialRead: boolean;
}) {
  const state = useItemState(toSnapshot(item), initialSaved, initialRead);
  const titleId = useId();
  const kind = KINDS[item.kind];
  const KindIcon = kind.icon;

  return (
    <article
      aria-labelledby={titleId}
      className={cn(
        "flex h-full flex-col rounded-xl border-2 p-6",
        // Already read: the card steps back (page background, muted title) and says so in words.
        state.read ? "border-border bg-background" : "border-border bg-card",
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="primary">
          <KindIcon aria-hidden="true" />
          {kind.label}
        </Badge>
        {item.topicLabels.map((label) => (
          <Badge key={label} tone="secondary">
            {label}
          </Badge>
        ))}
        {state.read && (
          <Badge tone="neutral">
            <CircleCheck aria-hidden="true" />
            Letto
          </Badge>
        )}
      </div>

      <h3
        id={titleId}
        lang={item.textLang}
        className={cn("mt-3 text-xl leading-snug font-bold", state.read && "text-muted-foreground")}
      >
        {item.title}
      </h3>
      <p className="mt-1 text-muted-foreground">
        {item.sourceName}
        {item.dateLabel && (
          <>
            {" · "}
            <time dateTime={item.dateTime}>{item.dateLabel}</time>
          </>
        )}
      </p>
      <LanguageNote item={item} />

      {item.summary && (
        <p lang={item.textLang} className="mt-3">
          {item.summary}
        </p>
      )}

      <div className="mt-auto flex flex-wrap gap-3 pt-5">
        <ItemLink item={item} state={state} variant={item.kind === "consiglio" ? "outline" : "default"} />
        <ItemButtons state={state} />
      </div>
      <ItemStatus state={state} />
    </article>
  );
}
