import { z } from "zod";
import { ITEM_CODES } from "./catalog";

/** How many years back the year menu goes (the tetanus booster is every 10 years). */
export const YEARS_BACK = 20;

const item = z.enum(ITEM_CODES, { error: "Esame o vaccino non riconosciuto." });

/** Form fields arrive as text from FormData. */
export const saveReminderSchema = z.object({
  item,
  month: z.coerce
    .number({ error: "Scegli il mese." })
    .int({ error: "Scegli il mese." })
    .min(1, { error: "Scegli il mese." })
    .max(12, { error: "Scegli il mese." }),
  year: z.coerce
    .number({ error: "Scegli l’anno." })
    .int({ error: "Scegli l’anno." })
    .min(1950, { error: "Scegli l’anno." })
    .max(2100, { error: "Scegli l’anno." }),
});

export const deleteReminderSchema = z.object({ item });

export type ReminderFormState =
  | { status: "idle" }
  | { status: "saved" | "deleted"; message: string; at: number }
  | { status: "error"; message: string; field?: "month" | "year"; at: number };
