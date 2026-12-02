import { z } from "zod";

// Labels shown to users. The keys are what gets stored (see the health_info migration).
export const CATEGORY_VALUES = ["malattia_cronica", "condizione_lungo_termine", "conseguenze_incidente", "altro"] as const;
export type Category = (typeof CATEGORY_VALUES)[number];
export const CATEGORY_LABELS: Record<Category, string> = {
  malattia_cronica: "Malattia cronica",
  condizione_lungo_termine: "Condizione a lungo termine",
  conseguenze_incidente: "Conseguenze di un incidente",
  altro: "Altro",
};

export const STATUS_VALUES = ["in_corso", "passata"] as const;
export type Status = (typeof STATUS_VALUES)[number];
export const STATUS_LABELS: Record<Status, string> = { in_corso: "In corso", passata: "Passata" };

export const COMMON_CONDITIONS = [
  "Diabete",
  "Ipertensione",
  "Obesità",
  "Malattie cardiache",
  "Asma o BPCO",
  "Artrosi",
  "Osteoporosi",
] as const;

export const MAX_ENTRIES = 20;
export const MAX_CONDITION = 80;
export const MAX_NOTE = 300;

export const CONSENT_MESSAGE =
  "Per salvare, spunta la casella del consenso. Se preferisci non dare queste informazioni, scegli «Salta».";

export const healthEntrySchema = z.object({
  category: z.enum(CATEGORY_VALUES, { error: "Scegli una categoria." }),
  condition: z
    .string({ error: "Scegli la condizione dall'elenco o scrivila." })
    .trim()
    .min(1, { error: "Scegli la condizione dall'elenco o scrivila." })
    .max(MAX_CONDITION, { error: `Massimo ${MAX_CONDITION} caratteri.` }),
  status: z.enum(STATUS_VALUES, { error: "Indica se è in corso o passata." }),
  note: z
    .string()
    .trim()
    .max(MAX_NOTE, { error: `La nota può avere al massimo ${MAX_NOTE} caratteri.` })
    .default(""),
});
export type HealthEntry = z.output<typeof healthEntrySchema>;

/** What the save action accepts. Nothing is saved without consent. */
export const healthSaveSchema = z
  .object({
    consent: z.literal(true, { error: CONSENT_MESSAGE }),
    choice: z.enum(["none", "entries"], {
      error: "Scegli «Non ho condizioni rilevanti» oppure aggiungi almeno una condizione.",
    }),
    entries: z
      .array(healthEntrySchema)
      .max(MAX_ENTRIES, { error: `Puoi indicare al massimo ${MAX_ENTRIES} condizioni.` })
      .default([]),
  })
  .refine((data) => data.choice === "none" || data.entries.length > 0, {
    error: "Aggiungi almeno una condizione, oppure scegli «Non ho condizioni rilevanti».",
    path: ["entries"],
  });

/** Reads entries coming from the database; anything malformed is dropped. */
export function parseStoredEntries(value: unknown): HealthEntry[] {
  const parsed = z.array(healthEntrySchema).safeParse(value);
  return parsed.success ? parsed.data : [];
}
