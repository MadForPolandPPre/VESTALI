// The fixed list of health topics the Notizie section understands.
//
// Keywords are written already normalised (lowercase, no accents, no punctuation),
// in Italian and English, because some news sources publish in English.
// A keyword ending in "*" matches any word that starts with it ("diabet*" → diabete, diabetico, diabetes).
// Without "*" it must match whole words ("pressione alta").
//
// - strong: specific to the topic; one match is enough.
// - broad:  related but generic; counts only when no `exclude` keyword is present.
//   (So "diabete" news reaches both diabetes topics, but news that says "tipo 2"
//   does not reach someone who follows only "Diabete tipo 1".)

export const TOPIC_CODES = [
  "diabete-tipo-1",
  "diabete-tipo-2",
  "ipertensione",
  "cuore",
  "memoria",
  "ossa-cadute",
  "vista",
  "udito",
  "respiro",
  "tumori",
  "umore",
  "alimentazione",
  "movimento",
] as const;

export type TopicCode = (typeof TOPIC_CODES)[number];

export type TopicDefinition = {
  code: TopicCode;
  /** Short label shown on chips and badges. */
  label: string;
  strong: string[];
  broad?: string[];
  exclude?: string[];
};

const DIABETES_BROAD = ["diabet*", "glicemi*", "ipoglicemi*", "iperglicemi*", "insulin*", "glucos*", "blood sugar"];

export const TOPICS: readonly TopicDefinition[] = [
  {
    code: "diabete-tipo-1",
    label: "Diabete tipo 1",
    strong: [
      "diabete tipo 1",
      "diabete di tipo 1",
      "diabete giovanile",
      "diabete insulino dipendente",
      "type 1 diabetes",
      "t1d",
    ],
    broad: DIABETES_BROAD,
    exclude: ["tipo 2", "type 2"],
  },
  {
    code: "diabete-tipo-2",
    label: "Diabete tipo 2",
    strong: ["diabete tipo 2", "diabete di tipo 2", "diabete dell adulto", "type 2 diabetes", "t2d"],
    broad: DIABETES_BROAD,
    exclude: ["tipo 1", "type 1"],
  },
  {
    code: "ipertensione",
    label: "Pressione alta",
    strong: [
      "ipertension*",
      "iperteso",
      "ipertesi",
      "pressione alta",
      "pressione arteriosa",
      "pressione sanguigna",
      "hypertension",
      "high blood pressure",
      "blood pressure",
    ],
  },
  {
    code: "cuore",
    label: "Cuore e circolazione",
    strong: [
      "cuore",
      "cardiac*",
      "cardiolog*",
      "cardiovascolar*",
      "infarto",
      "ictus",
      "scompenso cardiaco",
      "aritmi*",
      "fibrillazione atriale",
      "colesterol*",
      "heart",
      "cardiovascular",
      "stroke",
      "strokes",
      "cholesterol",
      "atrial fibrillation",
    ],
  },
  {
    code: "memoria",
    label: "Memoria e demenza",
    strong: [
      "demenz*",
      "alzheimer*",
      "memoria",
      "declino cognitivo",
      "decadimento cognitivo",
      "deterioramento cognitivo",
      "dementia",
      "cognitive decline",
      "memory loss",
    ],
  },
  {
    code: "ossa-cadute",
    label: "Ossa e cadute",
    strong: [
      "osteoporos*",
      "cadute",
      "frattura",
      "fratture",
      "femore",
      "ossa",
      "artrosi",
      "osteoarthritis",
      "falls",
      "fall prevention",
      "bone health",
      "fracture*",
      "hip fracture",
    ],
  },
  {
    code: "vista",
    label: "Vista",
    strong: [
      "occhi",
      "occhio",
      "oculist*",
      "oftalmolog*",
      "cataratt*",
      "glaucoma",
      "maculare",
      "retina",
      "retinopati*",
      "ipovision*",
      "cecita",
      "eye",
      "eyes",
      "eyesight",
      "vision loss",
      "visual impairment",
      "blindness",
      "cataract*",
      "macular",
      "retinopathy",
    ],
  },
  {
    code: "udito",
    label: "Udito",
    strong: [
      "udito",
      "sordit*",
      "ipoacusia",
      "apparecchi acustici",
      "apparecchio acustico",
      "acufene",
      "acufeni",
      "orecchio",
      "orecchie",
      "hearing",
      "deafness",
      "hearing loss",
      "hearing aid*",
      "tinnitus",
    ],
  },
  {
    code: "respiro",
    label: "Respiro e polmoni",
    strong: [
      "bpco",
      "broncopneumopatia",
      "asma",
      "polmon*",
      "respirator*",
      "respiro",
      "enfisema",
      "bronchit*",
      "copd",
      "asthma",
      "lung",
      "lungs",
      "respiratory",
      "pneumonia",
    ],
  },
  {
    code: "tumori",
    label: "Tumori",
    strong: [
      "tumor*",
      "tumore",
      "cancro",
      "oncolog*",
      "neoplasi*",
      "chemioterapi*",
      "mammografi*",
      "leucemi*",
      "linfom*",
      "melanom*",
      "cancer*",
      "tumour*",
      "chemotherapy",
      "leukaemia",
      "leukemia",
      "lymphoma",
      "melanoma",
    ],
  },
  {
    code: "umore",
    label: "Umore e benessere mentale",
    strong: [
      "depression*",
      "depress*",
      "ansia",
      "salute mentale",
      "solitudine",
      "isolamento sociale",
      "benessere psicologico",
      "umore",
      "anxiety",
      "mental health",
      "loneliness",
    ],
  },
  {
    code: "alimentazione",
    label: "Alimentazione",
    strong: [
      "alimentazion*",
      "dieta",
      "diete",
      "nutrizion*",
      "alimenti",
      "zuccheri",
      "sodio",
      "obesita",
      "sovrappeso",
      "dieta mediterranea",
      "nutrition",
      "diet",
      "diets",
      "healthy eating",
      "obesity",
      "salt intake",
    ],
  },
  {
    code: "movimento",
    label: "Movimento",
    strong: [
      "attivita fisica",
      "esercizio fisico",
      "esercizi fisici",
      "sedentari*",
      "camminat*",
      "allenament*",
      "ginnastica",
      "physical activity",
      "exercise",
      "exercising",
      "walking",
      "sedentary",
    ],
  },
];

const BY_CODE = new Map<string, TopicDefinition>(TOPICS.map((t) => [t.code, t]));

export function isTopicCode(value: string): value is TopicCode {
  return BY_CODE.has(value);
}

export function getTopic(code: TopicCode): TopicDefinition {
  // Every TopicCode has a definition (checked by the type above), so this never returns undefined.
  return BY_CODE.get(code) as TopicDefinition;
}

/** Topics shown to people who have not chosen any yet. */
export const STARTER_TOPICS: TopicCode[] = ["movimento", "alimentazione"];
