export type FlagCategory =
  | "medication_advice"
  | "cure_claims"
  | "promotion_or_links"
  | "self_harm";

export interface ContentCheckResult {
  flagged: boolean;
  category: FlagCategory | null;
  explanation: string | null;
  isSelfHarm: boolean;
}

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

/**
 * Simple Italian keyword/pattern check.
 * Designed as an async-ready boundary so an AI classifier can replace it later.
 */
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

  if (MEDICATION_PATTERNS.some((rx) => rx.test(text))) {
    return {
      flagged: true,
      category: "medication_advice",
      isSelfHarm: false,
      explanation:
        "La storia è in revisione perché sembra contenere riferimenti a farmaci, dosaggi o indicazioni mediche. Qui condividiamo solo esperienze personali.",
    };
  }

  if (CURE_CLAIM_PATTERNS.some((rx) => rx.test(text))) {
    return {
      flagged: true,
      category: "cure_claims",
      isSelfHarm: false,
      explanation:
        "La storia è in revisione perché contiene espressioni che possono sembrare promesse di guarigione o rimedi.",
    };
  }

  if (PROMO_PATTERNS.some((rx) => rx.test(text))) {
    return {
      flagged: true,
      category: "promotion_or_links",
      isSelfHarm: false,
      explanation:
        "La storia è in revisione perché contiene link, prezzi o possibili riferimenti commerciali non ammessi.",
    };
  }

  return {
    flagged: false,
    category: null,
    explanation: null,
    isSelfHarm: false,
  };
}
