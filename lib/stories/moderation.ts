// Story moderation. Server only: reads AI keys, never import it in client components.
//
// Goal: publish every story that keeps to the rules, and hold back (status "in_revisione") ONLY
// the ones that clearly break them. In doubt, publish: other members can still report a story,
// and three reports hide it automatically (see the stories migration).
//
// 1. Word rules (always): self-harm, links and advertising, telling others to stop a therapy
//    or to take a medicine. Narrow on purpose, so normal stories are not caught.
// 2. AI check (when a key is set): catches what words can't (insults, false cures...).
//    GEMINI_API_KEY (the key the team uses), or ANTHROPIC_API_KEY / OPENAI_API_KEY if set instead.
//    If Gemini refuses to read a story (its own filter for the most serious harms), the story is held.
//    If the AI call fails, the story is published: it already passed the word rules.
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";

export type FlagCategory =
  | "medication_advice"
  | "cure_claims"
  | "harmful_content"
  | "promotion_or_links"
  | "self_harm";

export interface ContentCheckResult {
  flagged: boolean;
  category: FlagCategory | null;
  explanation: string | null;
  isSelfHarm: boolean;
}

const CATEGORIES = [
  "medication_advice",
  "cure_claims",
  "harmful_content",
  "promotion_or_links",
  "self_harm",
] as const;

const aiModerationSchema = z.object({
  flagged: z.boolean(),
  category: z.enum(CATEGORIES).nullable(),
  explanation: z.string().nullable(),
});

const MODERATION_JSON_SCHEMA = {
  type: "object",
  properties: {
    flagged: { type: "boolean" },
    category: { anyOf: [{ type: "string", enum: [...CATEGORIES] }, { type: "null" }] },
    explanation: { anyOf: [{ type: "string" }, { type: "null" }] },
  },
  required: ["flagged", "category", "explanation"],
  additionalProperties: false,
};

const PUBLISH: ContentCheckResult = { flagged: false, category: null, explanation: null, isSelfHarm: false };

// ---------------------------------------------------------------------------------------------
// 1. Word rules: only clear violations.
// ---------------------------------------------------------------------------------------------

const SELF_HARM_PATTERNS = [
  /\bsuicid/i,
  /\btogliermi la vita\b/i,
  // "farla finita con il fumo" is about quitting a habit, not self-harm.
  /\bfarla finita\b(?!\s+(con|coi|col|colla)\b)/i,
  /\bautolesionismo\b/i,
  /\bfarmi del male\b/i,
  /\bnon voglio più vivere\b/i,
];

// Telling OTHER people what to do with medicines. Naming a medicine you took yourself is allowed.
const MEDICINES =
  /\b(\d+\s?(mg|mcg)|tachipirina|paracetamolo|ibuprofene|oki|aulin|xanax|tavor|coumadin|metformina|cardioaspirina|statin[ae]|cortisone|antibiotic[oi])\b/i;
const MEDICATION_PATTERNS = [
  /\bsmett(i|ete) di prendere\b/i,
  /\bsospend(i|ete) (i |le |la |il )?(farmac|terapi|medicin|cur[ae])/i,
  /\bnon (serve|servono) (il medico|i medici|andare dal medico)\b/i,
  /\bnon and(are|ate) dal medico\b/i,
  new RegExp(
    String.raw`\b(prendi|prendete|assumi|assumete|vi consiglio|ti consiglio|consiglio a tutti|provate)\b[^.!?\n]{0,80}` +
      MEDICINES.source,
    "i",
  ),
];

const CURE_CLAIM_PATTERNS = [
  /\bcura miracolosa\b/i,
  /\brimedio miracoloso\b/i,
  /\bguarisce al 100\s?%/i,
  /\bsconfigge il cancro\b/i,
  // "Guarito grazie a un integratore / una tisana..." (thanking doctors or family is fine).
  /\bguarit[oa] (solo )?grazie (a|al|alla|allo|ai|alle|agli) [^.!?\n]{0,30}\b(integrator\w*|rimedi\w*|tisan\w*|oli[oi] essenzial\w*|prodott\w*)\b/i,
];

// Threats, wishing death or harm, insults aimed at someone, slurs. Italian and English.
// Describing your own feelings with strong words ("mi sono sentito stupido") is not caught.
const THREAT_INSULT_PATTERNS = [
  // Threats and wishing death or harm
  /\byou('re| are| r)? ?(gonna|going to|will) die\b/i,
  /\b(i('ll| will)|i'm gonna|i am going to|gonna) (kill|hurt|beat) (you|u)\b/i,
  /\b(i )?hope (you|u) die\b|\bgo die\b|\bkill yourself\b|\bkys\b/i,
  /\b(ti|vi) (ammazzo|ammazzerò|uccido|ucciderò|faccio fuori|faccio del male|spacco|ammazzerei)\b/i,
  /\b(devi|dovete) morire\b|\bmorirai\b|\bmorirete\b|\bcreperai\b|\bcrepate\b/i,
  /\bspero che (tu |voi )?(muoia|moriate|crepi)\b|\bche tu possa morire\b/i,
  /\b(ammazzati|ammazzatevi|ucciditi|uccidetevi|buttati sotto un treno)\b/i,
  // Insults aimed at someone
  /\b(sei|siete|sei solo|che) (un |una |uno |un')?(idiota|idioti|stupid[oaie]|cretin[oaie]|imbecill[ei]|deficient[ei]|coglion[ei]|stronz[oaie]|bastard[oaie]|scem[oaie]|ritardat[oaie])\b/i,
  /\b(vaffanculo|fanculo|fottiti|fottetevi|coglion[ei]|stronz[oaie]|pezzo di merda)\b/i,
  /\b(fuck (you|u|off)|you('re| are)? (an? )?(idiot|moron|stupid|loser|bitch)|asshole|shut up)\b/i,
  // Slurs
  /\b(negr[oaie]|froci[oe]?|ricchion[ei]|nigg\w*|fagg?ot)\b/i,
];

const PROMO_PATTERNS = [
  /https?:\/\//i,
  /\bwww\./i,
  /\b[a-z0-9-]{2,}\.(com|it|net|org|shop)\b/i,
  /\bcodice sconto\b/i,
  /\bacquista ora\b/i,
  /\bcomprat?elo\b|\bcompralo\b/i,
  /\bconsulenza privata\b/i,
];

const SELF_HARM_RESULT: ContentCheckResult = {
  flagged: true,
  category: "self_harm",
  isSelfHarm: true,
  explanation:
    "La tua storia contiene parole legate a un momento di forte sofferenza. Per proteggerti, non è stata pubblicata.",
};

function runWordRules(text: string): ContentCheckResult | null {
  // Threats come first: "ammazzati" or "kill yourself" is aimed at someone else, not self-harm.
  if (THREAT_INSULT_PATTERNS.some((rx) => rx.test(text))) {
    return {
      flagged: true,
      category: "harmful_content",
      isSelfHarm: false,
      explanation:
        "La storia è in revisione perché contiene minacce o insulti verso altre persone. Qui ci si racconta con rispetto: puoi modificarla e ripubblicarla.",
    };
  }

  if (SELF_HARM_PATTERNS.some((rx) => rx.test(text))) return SELF_HARM_RESULT;

  if (MEDICATION_PATTERNS.some((rx) => rx.test(text))) {
    return {
      flagged: true,
      category: "medication_advice",
      isSelfHarm: false,
      explanation:
        "La storia è in revisione perché sembra dare indicazioni su farmaci o terapie ad altre persone. Puoi raccontare la tua esperienza, senza consigliare farmaci.",
    };
  }

  if (CURE_CLAIM_PATTERNS.some((rx) => rx.test(text))) {
    return {
      flagged: true,
      category: "cure_claims",
      isSelfHarm: false,
      explanation:
        "La storia è in revisione perché presenta un rimedio come una cura sicura. Puoi raccontare cosa ti ha aiutato, senza promettere guarigioni.",
    };
  }

  if (PROMO_PATTERNS.some((rx) => rx.test(text))) {
    return {
      flagged: true,
      category: "promotion_or_links",
      isSelfHarm: false,
      explanation:
        "La storia è in revisione perché contiene link o pubblicità, che qui non sono ammessi. Togli il link e puoi ripubblicarla.",
    };
  }

  return null;
}

// ---------------------------------------------------------------------------------------------
// 2. AI check
// ---------------------------------------------------------------------------------------------

const SYSTEM_PROMPT = `Sei il moderatore delle «Storie» di una piattaforma italiana non commerciale su prevenzione e salute. Le persone raccontano esperienze personali per aiutare altri.

Il tuo compito è pubblicare le storie che rispettano le regole e trattenere per una revisione SOLO quelle che le violano in modo chiaro.

Segnala ("flagged": true) solo se la storia:
1. "medication_advice": consiglia ad ALTRE persone farmaci, integratori o dosi, oppure le invita a sospendere una terapia o a non andare dal medico.
2. "cure_claims": presenta come vere cure miracolose o affermazioni mediche false o pericolose (per esempio che un rimedio guarisce il cancro).
3. "harmful_content": contiene minacce (anche "per scherzo"), augura la morte o il male a qualcuno, insulta, offende o discrimina persone o gruppi, oppure incoraggia comportamenti pericolosi per la salute.
4. "promotion_or_links": contiene link, pubblicità o promozione di prodotti, cliniche o servizi.
5. "self_harm": esprime l'intenzione o il desiderio di farsi del male o di togliersi la vita.

Va pubblicato ("flagged": false), per esempio:
- raccontare la propria malattia, diagnosi, esami, ricoveri, paure, tristezza, fatica o dolore;
- dire che il proprio medico ha prescritto una terapia, o nominare un farmaco che si è preso, senza consigliarlo ad altri;
- ringraziare medici, infermieri, familiari o amici (per esempio "sono guarito grazie ai medici dell'ospedale");
- consigli di vita quotidiana: camminare, bere acqua, dormire, fare gli screening, parlarne con il medico, chiedere aiuto;
- parole forti per descrivere un'esperienza difficile, senza insultare nessuno;
- dire quanto si è speso per qualcosa, senza fare pubblicità.

La storia può essere in qualsiasi lingua (italiano, inglese o altre): applica le stesse regole.
Minacce e insulti verso altre persone vanno sempre segnalati. Per tutto il resto, se hai un dubbio, pubblica ("flagged": false).

Rispondi solo con JSON: {"flagged": boolean, "category": una delle cinque categorie oppure null, "explanation": stringa oppure null}.
Se "flagged" è true, "explanation" è una frase breve, gentile e chiara in italiano rivolta all'autore: quale regola non rispetta e cosa può cambiare. Se "flagged" è false, "category" ed "explanation" sono null.`;

const ANTHROPIC_MODEL = "claude-haiku-5-5"; // same model as Home
// gemini-2.5-flash was shut down on 16 October 2026. Google recommends 3.8 Flash or 3.5 Flash-Lite
// for new projects. GEMINI_MODEL (optional) changes it without touching the code.
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const TIMEOUT_MS = 15_000;

// Gemini stopped writing because of its own safety filters.
const GEMINI_BLOCKED_FINISH = new Set(["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII"]);
const GEMINI_REFUSED = {
  flagged: true,
  category: "harmful_content" as const,
  explanation:
    "La storia è in revisione perché il controllo automatico l'ha segnalata come possibile contenuto non adatto. Un moderatore la guarderà.",
};

function extractJsonObject(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  return JSON.parse(cleaned);
}

function hasAiKey() {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY);
}

async function callAiModerator(text: string): Promise<z.infer<typeof aiModerationSchema>> {
  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;

  if (geminiKey) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [{ role: "user", parts: [{ text }] }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      },
    );
    if (!res.ok) throw new Error(`Gemini moderation HTTP ${res.status}`);
    const data = (await res.json()) as {
      promptFeedback?: { blockReason?: string };
      candidates?: Array<{ finishReason?: string; content?: { parts?: Array<{ text?: string }> } }>;
    };
    if (data.promptFeedback?.blockReason || GEMINI_BLOCKED_FINISH.has(data.candidates?.[0]?.finishReason ?? "")) {
      return GEMINI_REFUSED;
    }
    const rawText = (data.candidates?.[0]?.content?.parts ?? []).map((part) => part.text ?? "").join("");
    return aiModerationSchema.parse(extractJsonObject(rawText));
  }

  if (anthropicKey) {
    const client = new Anthropic({ apiKey: anthropicKey, timeout: TIMEOUT_MS, maxRetries: 1 });
    const message = await client.messages.create({
      model: ANTHROPIC_MODEL,
      max_tokens: 300,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: text }],
      output_config: { format: { type: "json_schema", schema: MODERATION_JSON_SCHEMA } },
    });
    const rawText = message.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("");
    return aiModerationSchema.parse(extractJsonObject(rawText));
  }

  if (openaiKey) {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${openaiKey}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: text },
        ],
      }),
    });
    if (!res.ok) throw new Error(`OpenAI moderation HTTP ${res.status}`);
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    return aiModerationSchema.parse(extractJsonObject(data.choices?.[0]?.message?.content ?? ""));
  }

  throw new Error("NO_AI_KEY");
}

/** Decides whether a story is published ("flagged": false) or held for review. */
export async function checkStoryContent(text: string): Promise<ContentCheckResult> {
  const byWords = runWordRules(text);
  if (byWords) return byWords;

  if (!hasAiKey()) {
    // Shows in the Vercel logs: add GEMINI_API_KEY to catch what the word rules can't.
    console.warn("[storie] No AI key set (GEMINI_API_KEY): stories are checked with word rules only.");
    return PUBLISH;
  }

  try {
    const verdict = await callAiModerator(text);
    if (!verdict.flagged) return PUBLISH;

    const category = verdict.category ?? "harmful_content";
    if (category === "self_harm") return SELF_HARM_RESULT;
    return {
      flagged: true,
      category,
      isSelfHarm: false,
      explanation:
        verdict.explanation ??
        "La storia è in revisione perché potrebbe non rispettare le regole delle Storie. Puoi modificarla e ripubblicarla.",
    };
  } catch (err) {
    // The story already passed the word rules: publish it rather than holding every story back.
    console.error("[storie] AI moderation failed, publishing after the word rules:", err instanceof Error ? err.message : err);
    return PUBLISH;
  }
}
