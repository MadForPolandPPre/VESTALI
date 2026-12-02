/**
 * What the national health service (SSN) offers, by age: free screening tests and adult vaccines.
 *
 * Every item points to the official page it comes from. When a source changes, update the item
 * and its `checkedOn` date. Nothing here is advice for a single person: the page always says
 * to ask the doctor.
 *
 * Ages are the NATIONAL ones. Some Regions invite earlier or for longer: see `regionalNote`.
 */

export const ITEM_CODES = [
  "mammografia",
  "pap-test",
  "test-hpv",
  "sangue-occulto",
  "vaccino-influenza",
  "vaccino-covid",
  "vaccino-pneumococco",
  "vaccino-zoster",
  "vaccino-dtpa",
] as const;

export type ItemCode = (typeof ITEM_CODES)[number];
export type ItemGroup = "screening" | "vaccino";

/**
 * How the next date is worked out from the last one.
 * - interval: every N months (e.g. mammography every 24 months).
 * - autumn: once a year, in the autumn campaign that starts in October (flu, COVID-19).
 * - once: no fixed repeat; the doctor says if another dose is needed.
 */
export type Schedule =
  | { kind: "interval"; months: number }
  | { kind: "autumn" }
  | { kind: "once"; note: string };

export type Source = { name: string; url: string; checkedOn: string };

export type PreventionItem = {
  code: ItemCode;
  group: ItemGroup;
  /** Short name, e.g. "Mammografia". */
  title: string;
  /** What it is for, in plain words. */
  purpose: string;
  /** Only women are invited (shown with a label; the profile has no sex field). */
  womenOnly: boolean;
  ages: { min: number; max: number | null };
  /** For whom, in a full phrase: "Donne dai 50 ai 69 anni". */
  whoLabel: string;
  frequencyLabel: string;
  schedule: Schedule;
  /** How it works, in two or three short sentences. */
  how: string;
  regionalNote?: string;
  /** When the next date falls past `ages.max`, this test is usually replaced by another one. */
  continuesAs?: { code: ItemCode; message: string };
  source: Source;
};

const CHECKED_ON = "2026-12-02";

const ISS_SCREENING: Source = {
  name: "Istituto Superiore di Sanità (EpiCentro): screening oncologici",
  url: "https://www.epicentro.iss.it/screening/",
  checkedOn: CHECKED_ON,
};

export const ITEMS: readonly PreventionItem[] = [
  // ---------------------------------------------------------------------------------------------
  // Screening: free, by invitation letter from the local health authority (ASL).
  // ---------------------------------------------------------------------------------------------
  {
    code: "mammografia",
    group: "screening",
    title: "Mammografia",
    purpose: "Screening del tumore al seno",
    womenOnly: true,
    ages: { min: 50, max: 69 },
    whoLabel: "Donne dai 50 ai 69 anni",
    frequencyLabel: "Ogni 2 anni",
    schedule: { kind: "interval", months: 24 },
    how: "È una radiografia del seno. È la tua ASL a invitarti: l’esame e gli eventuali controlli successivi sono gratuiti. Partecipare è una tua scelta.",
    regionalNote: "Alcune Regioni invitano anche le donne dai 45 ai 49 anni e dai 70 ai 74 anni.",
    source: ISS_SCREENING,
  },
  {
    code: "pap-test",
    group: "screening",
    title: "Pap test",
    purpose: "Screening del tumore del collo dell’utero",
    womenOnly: true,
    ages: { min: 25, max: 29 },
    whoLabel: "Donne dai 25 ai 29 anni",
    frequencyLabel: "Ogni 3 anni",
    schedule: { kind: "interval", months: 36 },
    how: "Con un esame breve si prelevano alcune cellule dal collo dell’utero. La ASL ti invita ed è gratuito.",
    continuesAs: { code: "test-hpv", message: "Dai 30 anni lo screening continua con il test HPV." },
    source: ISS_SCREENING,
  },
  {
    code: "test-hpv",
    group: "screening",
    title: "Test HPV",
    purpose: "Screening del tumore del collo dell’utero",
    womenOnly: true,
    ages: { min: 30, max: 64 },
    whoLabel: "Donne dai 30 ai 64 anni",
    frequencyLabel: "Ogni 5 anni",
    schedule: { kind: "interval", months: 60 },
    how: "Il prelievo è simile a quello del Pap test, ma cerca il virus HPV, che può causare questo tumore. Dai 30 anni ha preso il posto del Pap test. La ASL ti invita ed è gratuito.",
    source: ISS_SCREENING,
  },
  {
    code: "sangue-occulto",
    group: "screening",
    title: "Ricerca del sangue occulto nelle feci",
    purpose: "Screening del tumore del colon-retto (intestino)",
    womenOnly: false,
    ages: { min: 50, max: 69 },
    whoLabel: "Donne e uomini dai 50 ai 69 anni",
    frequencyLabel: "Ogni 2 anni",
    schedule: { kind: "interval", months: 24 },
    how: "Con un piccolo kit raccogli a casa un campione di feci e lo consegni dove indicato nella lettera della ASL. Se il risultato richiede un approfondimento, ti propongono gratis un esame dell’intestino.",
    regionalNote: "In alcune Regioni l’invito arriva fino ai 74 anni.",
    source: ISS_SCREENING,
  },

  // ---------------------------------------------------------------------------------------------
  // Vaccines for adults: national vaccine plan 2023-2025 (extended to the end of 2026)
  // and the Ministry of Health circulars for the 2026-2027 season.
  // ---------------------------------------------------------------------------------------------
  {
    code: "vaccino-influenza",
    group: "vaccino",
    title: "Vaccino antinfluenzale",
    purpose: "Contro l’influenza stagionale",
    womenOnly: false,
    ages: { min: 60, max: null },
    whoLabel: "Tutti dai 60 anni, gratis",
    frequencyLabel: "Ogni anno, in autunno",
    schedule: { kind: "autumn" },
    how: "Il virus dell’influenza cambia ogni anno, per questo il vaccino va ripetuto. La campagna parte di solito a inizio ottobre. Chiedi al medico di famiglia, in farmacia o alla ASL dove farlo.",
    source: {
      name: "Istituto Superiore di Sanità (EpiCentro): circolare del Ministero della Salute per la stagione 2026-2027",
      url: "https://www.epicentro.iss.it/influenza/raccomandazioni-ministero",
      checkedOn: CHECKED_ON,
    },
  },
  {
    code: "vaccino-covid",
    group: "vaccino",
    title: "Vaccino anti-COVID-19",
    purpose: "Richiamo con il vaccino aggiornato",
    womenOnly: false,
    ages: { min: 60, max: null },
    whoLabel: "Consigliato dai 60 anni, gratis",
    frequencyLabel: "Ogni anno, in autunno",
    schedule: { kind: "autumn" },
    how: "Il vaccino viene aggiornato alle varianti del virus. Per la stagione 2026-2027 il Ministero della Salute consiglia il richiamo dai 60 anni, ed è gratuito. Chiedi al medico di famiglia dove farlo.",
    source: {
      name: "Quotidiano Sanità: circolare del Ministero della Salute per la campagna 2026-2027",
      url: "https://www.quotidianosanita.it/governo-e-parlamento/vaccinazione-covid-al-via-campagna-2026-2027-con-i-vaccini-aggiornati-alla-variante-xfg/",
      checkedOn: CHECKED_ON,
    },
  },
  {
    code: "vaccino-pneumococco",
    group: "vaccino",
    title: "Vaccino contro lo pneumococco",
    purpose: "Protegge da polmonite, meningite e altre infezioni gravi",
    womenOnly: false,
    ages: { min: 65, max: null },
    whoLabel: "Offerto gratis a 65 anni",
    frequencyLabel: "Di solito una volta",
    schedule: { kind: "once", note: "Di solito non va ripetuto: il medico ti dirà se il ciclo è completo." },
    how: "Il Servizio sanitario lo offre gratis a chi compie 65 anni. Molte Regioni lo offrono anche a chi ha più di 65 anni e non l’ha ancora fatto: chiedi al medico di famiglia.",
    source: {
      name: "Istituto Superiore di Sanità (EpiCentro): calendario vaccinale, dai 60 anni",
      url: "https://www.epicentro.iss.it/vaccini/anziani",
      checkedOn: CHECKED_ON,
    },
  },
  {
    code: "vaccino-zoster",
    group: "vaccino",
    title: "Vaccino contro l’herpes zoster",
    purpose: "Contro il «fuoco di Sant’Antonio»",
    womenOnly: false,
    ages: { min: 65, max: null },
    whoLabel: "Offerto gratis a 65 anni",
    frequencyLabel: "Una o due dosi, una volta",
    schedule: {
      kind: "once",
      note: "Secondo il vaccino servono una o due dosi: il medico o il centro vaccinale ti dirà se ne serve un’altra.",
    },
    how: "L’herpes zoster nasce dal virus della varicella, che può risvegliarsi dopo molti anni e causare un’eruzione dolorosa. Il vaccino è gratuito a 65 anni. Chiedi al medico di famiglia.",
    source: {
      name: "Istituto Superiore di Sanità (EpiCentro): calendario vaccinale, dai 60 anni",
      url: "https://www.epicentro.iss.it/vaccini/anziani",
      checkedOn: CHECKED_ON,
    },
  },
  {
    code: "vaccino-dtpa",
    group: "vaccino",
    title: "Richiamo difterite, tetano e pertosse",
    purpose: "Mantiene la protezione per tutta la vita",
    womenOnly: false,
    ages: { min: 18, max: null },
    whoLabel: "Tutti gli adulti",
    frequencyLabel: "Ogni 10 anni",
    schedule: { kind: "interval", months: 120 },
    how: "Un richiamo ogni dieci anni mantiene la protezione, soprattutto contro il tetano, che si può prendere anche da una piccola ferita. Chiedi al medico di famiglia.",
    source: {
      name: "Istituto Superiore di Sanità (EpiCentro): calendario vaccinale per gli adulti",
      url: "https://www.epicentro.iss.it/vaccini/adulti",
      checkedOn: CHECKED_ON,
    },
  },
];

export function isItemCode(value: string): value is ItemCode {
  return (ITEM_CODES as readonly string[]).includes(value);
}

export function getItem(code: ItemCode): PreventionItem {
  const item = ITEMS.find((i) => i.code === code);
  if (!item) throw new Error(`Unknown prevention item: ${code}`);
  return item;
}

/** True when the national program covers this age (the label for women-only items is shown separately). */
export function isForAge(item: PreventionItem, age: number) {
  return age >= item.ages.min && (item.ages.max === null || age <= item.ages.max);
}

/** Date all the contents above were last checked against their sources. */
export const CONTENT_CHECKED_ON = CHECKED_ON;
