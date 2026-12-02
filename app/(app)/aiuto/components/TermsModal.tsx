"use client";

import { CheckCircle2, FileText, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CURRENT_TERMS_VERSION,
  TERMS_LAST_UPDATED,
  TERMS_SECTIONS,
} from "../lib/terms";

interface TermsModalProps {
  open: boolean;
  onClose: () => void;
  acceptedVersion: string | null;
  acceptedAt: string | null;
  onAccept: () => void;
  isPending?: boolean;
}

export function TermsModal({
  open,
  onClose,
  acceptedVersion,
  acceptedAt,
  onAccept,
  isPending = false,
}: TermsModalProps) {
  if (!open) return null;

  const isCurrentAccepted = acceptedVersion === CURRENT_TERMS_VERSION;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="terms-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-xl border border-border bg-card shadow-lg">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-2.5">
            <FileText className="h-5 w-5 text-primary" />
            <div>
              <h2 id="terms-modal-title" className="text-lg font-bold text-foreground">
                Termini e Condizioni del Servizio
              </h2>
              <p className="text-xs text-muted-foreground">
                Versione {CURRENT_TERMS_VERSION} · Aggiornato il {TERMS_LAST_UPDATED}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label="Chiudi Termini e Condizioni"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="space-y-5 overflow-y-auto px-6 py-5 text-sm leading-relaxed text-foreground">
          {TERMS_SECTIONS.map((section) => (
            <section key={section.id} className="space-y-1.5">
              <h3 className="font-semibold text-foreground">{section.title}</h3>
              {section.paragraphs.map((p, idx) => (
                <p key={idx} className="text-muted-foreground">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t border-border bg-background px-6 py-4">
          {isCurrentAccepted ? (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-secondary-strong">
              <CheckCircle2 className="h-4 w-4" />
              Accettati
              {acceptedAt
                ? ` il ${new Date(acceptedAt).toLocaleDateString("it-IT")}`
                : ""}
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">
              Richiesta accettazione per creare richieste o fare volontariato.
            </span>
          )}

          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Chiudi
            </Button>
            {!isCurrentAccepted && (
              <Button type="button" disabled={isPending} onClick={onAccept}>
                Accetta Termini e Condizioni
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
