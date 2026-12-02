// TEMPORARY DEMO ONLY. Delete this whole _demo folder when real health data exists, then remove
// the two lines marked "TEMPORARY DEMO" in _lib/user-topics.ts and in page.tsx.
//
// Invented people (synthetic data, as the hackathon rules require). The chosen persona is kept
// in a cookie for this browser only; nothing is written to the database.

import { cookies } from "next/headers";
import type { TopicCode } from "../_lib/topics";

export const DEMO_COOKIE = "notizie_demo_persona";

export type DemoPersona = {
  id: string;
  label: string;
  codes: TopicCode[];
  freeText: string[];
};

export const DEMO_PERSONAS: readonly DemoPersona[] = [
  {
    id: "giovanna",
    label: "Giovanna, 72 anni: diabete tipo 1, paura di cadere",
    codes: ["diabete-tipo-1", "ossa-cadute"],
    freeText: ["glicemia la notte"],
  },
  {
    id: "franco",
    label: "Franco, 68 anni: pressione alta e cuore",
    codes: ["ipertensione", "cuore"],
    freeText: ["colesterolo"],
  },
  {
    id: "rosa",
    label: "Rosa, 81 anni: memoria e udito",
    codes: ["memoria", "udito"],
    freeText: ["solitudine"],
  },
  {
    id: "luca",
    label: "Luca, 34 anni: prevenzione e stile di vita",
    codes: ["movimento", "alimentazione"],
    freeText: ["sonno"],
  },
  {
    id: "nessuno",
    label: "Nessun argomento scelto",
    codes: [],
    freeText: [],
  },
];

export const DEFAULT_DEMO_PERSONA = DEMO_PERSONAS[0];

export async function getDemoPersona(): Promise<DemoPersona> {
  const id = (await cookies()).get(DEMO_COOKIE)?.value;
  return DEMO_PERSONAS.find((p) => p.id === id) ?? DEFAULT_DEMO_PERSONA;
}

export async function getDemoUserTopics(): Promise<{ codes: TopicCode[]; freeText: string[] }> {
  const persona = await getDemoPersona();
  return { codes: persona.codes, freeText: persona.freeText };
}
