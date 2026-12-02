// "Prevenzione per te". Only verified entries with an official source: the team adds new ones.
export type PreventionEntry = {
  id: string;
  minAge: number;
  maxAge: number;
  text: string;
  sourceLabel: string;
  sourceUrl: string;
};

export const PREVENTION_ENTRIES: PreventionEntry[] = [
  {
    id: "screening-colon-retto",
    minAge: 50,
    maxAge: 69,
    text: "In Italia lo screening per il tumore del colon-retto è gratuito per le persone dai 50 ai 69 anni ed è offerto dalla ASL della tua zona. Parlane con il tuo medico.",
    sourceLabel: "Osservatorio Nazionale Screening",
    sourceUrl: "https://www.osservatorionazionalescreening.it/",
  },
];

export function preventionForAge(age: number): PreventionEntry[] {
  return PREVENTION_ENTRIES.filter((entry) => age >= entry.minAge && age <= entry.maxAge);
}
