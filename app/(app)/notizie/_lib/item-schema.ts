// Server-side validation for the save / read actions.

import { z } from "zod";

const MAX_URL = 2048;

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

/** The article URL, or "curated:<slug>" for our own tips and articles. */
export const itemKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(MAX_URL)
  .refine((v) => /^curated:[a-z0-9]+(-[a-z0-9]+)*$/.test(v) || isHttpUrl(v), { error: "Elemento non valido." });

/** Only http(s) links or pages inside /notizie/: never javascript: or other schemes. */
const itemUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(MAX_URL)
  .refine((v) => isHttpUrl(v) || /^\/notizie\/[a-z0-9/-]+$/.test(v), { error: "Indirizzo non valido." });

export const itemSnapshotSchema = z.object({
  key: itemKeySchema,
  kind: z.enum(["notizia", "consiglio", "approfondimento"]),
  title: z.string().trim().min(1).max(500),
  url: itemUrlSchema,
  sourceName: z.string().trim().min(1).max(120),
  lang: z.enum(["it", "en"]),
});

export const setSavedSchema = z.object({ saved: z.boolean(), item: itemSnapshotSchema });
export const setReadSchema = z.object({ read: z.boolean(), key: itemKeySchema });
