import Link from "next/link";
import {
  CURRENT_TERMS_VERSION,
  TERMS_LAST_UPDATED,
  TERMS_SECTIONS,
} from "@/app/(app)/aiuto/lib/terms";

export default function TerminiPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <header className="space-y-2 border-b border-border pb-4">
        <Link
          href="/aiuto"
          className="inline-block text-sm font-medium text-primary underline"
        >
          ← Torna a Aiuto e Volontariato
        </Link>
        <h1 className="text-2xl font-bold text-foreground">
          Termini e Condizioni del Servizio
        </h1>
        <p className="text-sm text-muted-foreground">
          Versione {CURRENT_TERMS_VERSION} · Ultimo aggiornamento: {TERMS_LAST_UPDATED}
        </p>
      </header>

      <div className="space-y-6 text-base leading-relaxed">
        {TERMS_SECTIONS.map((section) => (
          <section key={section.id} className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">{section.title}</h2>
            {section.paragraphs.map((p, idx) => (
              <p key={idx} className="text-muted-foreground">
                {p}
              </p>
            ))}
          </section>
        ))}
      </div>
    </main>
  );
}
