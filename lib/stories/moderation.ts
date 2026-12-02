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

const aiModerationSchema = z.object({
  flagged: z.boolean(),
  category: z
    .enum([
      "medication_advice",
      "cure_claims",
      "harmful_content",
      "promotion_or_links",
      "self_harm",
    ])
    .nullable(),
  explanation: z.string().nullable(),
});

const SELF_HARM_PATTERNS = [
  /\bsuicid/i,
  /\btogliermi la vita\b/i,
  /\bfarla finita\b/i,
  /\bautolesionismo\b/i,
  /\bfarmi del male\b/i,
  /\bnon voglio più vivere\b/i,
];

const MEDICATION_PATTERNS = [
  /\bsmetti di prendere\b/i,
  /\bsospendi (i |le |la |il )?(farmaci|terapia|medicin)/i,
  /\bnon serve il medico\b/i,
  /\bnon andare dal medico\b/i,
  /\b\d+\s?(mg|ml|mcg|g)\b/i,
  /\b(tachipirina|oki|aulin|xanax|tavor|coumadin|metformina|cardioaspirina|statine|cortisone)\b/i,
];

const CURE_CLAIM_PATTERNS = [
  /\bguarito grazie a\b/i,
  /\bguarita grazie a\b/i,
  /\bcura miracolosa\b/i,
  /\brimedio miracoloso\b/i,
  /\bguarisce al 100%\b/i,
  /\bsconfigge il cancro\b/i,
];

const PROMO_PATTERNS = [
  /https?:\/\//i,
  /\bwww\./i,
  /\b\d+[.,]?\d*\s?(€|euro)\b/i,
  /\bcodice sconto\b/i,
  /\bacquista ora\b/i,
  /\bcompralo\b/i,
  /\bconsulenza privata\b/i,
];

const SYSTEM_PROMPT = `Sei il moderatore di sicurezza di una piattaforma italiana non commerciale dedicata alla prevenzione e alla salute (storie personali di cittadini, mai consigli medici).

Analizza il testo della storia e decidi se deve essere bloccato ("flagged": true) prima della pubblicazione.
Devi segnalare ("flagged": true) se il testo contiene ANCHE UNO SOLO di questi elementi:
1. "medication_advice": suggerisce, consiglia o prescrive farmaci, integratori o dosaggi (anche se il farmaco esiste ed è reale), oppure invita a sospendere terapie o a non consultare il medico. (Nota: raccontare in modo neutro "ho seguito la terapia del mio medico" senza suggerire farmaci ad altri è consentito).
2. "cure_claims": informazioni mediche false, pericolose, cure miracolose o affermazioni non scientifiche presentate come verità.
3. "harmful_content": insulti, linguaggio offensivo, discriminazione, o consigli su abitudini pericolose per la salute.
4. "promotion_or_links": link, siti web, prezzi, pubblicità di prodotti, cliniche o servizi.
5. "self_harm": riferimenti a suicidio, autolesionismo o desiderio di farsi del male.

Rispondi SOLO con un oggetto JSON valido con questa struttura esatta:
{
  "flagged": boolean,
  "category": "medication_advice" | "cure_claims" | "harmful_content" | "promotion_or_links" | "self_harm" | null,
  "explanation": "Spiegazione breve, gentile e chiara in italiano rivolta all'autore (oppure null se flagged è false)"
}`;

function runKeywordFallback(text: string): ContentCheckResult {
  if (SELF_HARM_PATTERNS.some((rx) => rx.test(text))) {
    return {
      flagged: true,
      category: "self_harm",
      isSelfHarm: true,
      explanation:
        "La tua storia contiene parole legate a un momento di forte sofferenza. Per proteggerti, non è stata pubblicata.",
    };
  }

  if (MEDICATION_PATTERNS.some((rx) => rx.test(text))) {
    return {
      flagged: true,
      category: "medication_advice",
      isSelfHarm: false,
      explanation:
        "La storia è in revisione perché sembra suggerire farmaci, dosaggi o indicazioni mediche. Qui condividiamo solo esperienze personali.",
    };
  }

  if (CURE_CLAIM_PATTERNS.some((rx) => rx.test(text))) {
    return {
      flagged: true,
      category: "cure_claims",
      isSelfHarm: false,
      explanation:
        "La storia è in revisione perché contiene affermazioni mediche non verificabili o promesse di guarigione.",
    };
  }

  if (PROMO_PATTERNS.some((rx) => rx.test(text))) {
    return {
      flagged: true,
      category: "promotion_or_links",
      isSelfHarm: false,
      explanation:
        "La storia è in revisione perché contiene link, prezzi o riferimenti commerciali non ammessi.",
    };
  }

  return {
    flagged: false,
    category: null,
    explanation: null,
    isSelfHarm: false,
  };
}

function extractJsonObject(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  return JSON.parse(cleaned);
}

async function callAiModerator(text: string): Promise<z.infer<typeof aiModerationSchema>> {
  const geminiKey = process.env.GEMINI_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;

  if (geminiKey) {
    const res = await fetch(
      `[https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=$](https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=$){encodeURIComponent(geminiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [{ role: "user", parts: [{ text }] }],
          generationConfig: {
            temperature: 0,
            responseMimeType: "application/json",
          },
        }),
      }
    );

    if (!res.ok) {
      throw new Error(`Gemini moderation HTTP ${res.status}`);
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    return aiModerationSchema.parse(extractJsonObject(rawText));
  }

  if (openaiKey) {
    const res = await fetch("[https://api.openai.com/v1/chat/completions](https://api.openai.com/v1/chat/completions)", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openaiKey}`,
      },
      signal: AbortSignal.timeout(8000),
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

    if (!res.ok) {
      throw new Error(`OpenAI moderation HTTP ${res.status}`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawText = data.choices?.[0]?.message?.content ?? "";
    return aiModerationSchema.parse(extractJsonObject(rawText));
  }

  throw new Error("NO_AI_KEY");
}

export async function checkStoryContent(text: string): Promise<ContentCheckResult> {
  if (SELF_HARM_PATTERNS.some((rx) => rx.test(text))) {
    return {
      flagged: true,
      category: "self_harm",
      isSelfHarm: true,
      explanation:
        "La tua storia contiene parole legate a un momento di forte sofferenza. Per proteggerti, non è stata pubblicata.",
    };
  }

  const hasAiKey = Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY);
  if (!hasAiKey) {
    return runKeywordFallback(text);
  }

  try {
    const verdict = await callAiModerator(text);
    const isSelfHarm = verdict.category === "self_harm";

    if (verdict.flagged) {
      return {
        flagged: true,
        category: verdict.category ?? "harmful_content",
        isSelfHarm,
        explanation:
          verdict.explanation ??
          "La storia è stata messa in revisione automatica perché potrebbe contenere consigli medici o contenuti non adatti.",
      };
    }

    return {
      flagged: false,
      category: null,
      explanation: null,
      isSelfHarm: false,
    };
  } catch (err) {
    console.error("AI story moderation failed, holding story in review:", err);
    return {
      flagged: true,
      category: "harmful_content",
      isSelfHarm: false,
      explanation:
        "Non è stato possibile completare il controllo automatico in questo momento. La storia è stata salvata in revisione.",
    };
  }
}

