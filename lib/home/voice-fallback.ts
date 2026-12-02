// Rule-based understanding of a spoken day, for when the AI is not available.
// Simple Italian keyword-and-number rules for the standard habits. Never guesses numbers:
// vague amounts ("un po' d'acqua") go under `unclear`. Medicines are ignored completely.
import { MEDICINE_WORDS, type Day, type DayItem, type ParsedDay } from "./voice-shared";

const UNITS: Record<string, number> = {
  zero: 0, un: 1, uno: 1, una: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9,
  dieci: 10, undici: 11, dodici: 12, tredici: 13, quattordici: 14, quindici: 15, sedici: 16,
  diciassette: 17, diciotto: 18, diciannove: 19,
};
const TENS: Record<string, number> = { venti: 20, trenta: 30, quaranta: 40, cinquanta: 50, sessanta: 60, settanta: 70, ottanta: 80, novanta: 90 };

/** "ventotto" → 28, "quaranta" → 40, "cento" → 100. */
function wordToNumber(word: string): number | null {
  if (word in UNITS) return UNITS[word];
  if (word === "cento") return 100;
  for (const [ten, n] of Object.entries(TENS)) {
    if (word === ten) return n;
    // ventuno, ventotto, trentatré…: the tens word may lose its last vowel.
    for (const stem of [ten, ten.slice(0, -1)]) {
      if (word.startsWith(stem) && word.length > stem.length) {
        const unit = UNITS[word.slice(stem.length)];
        if (unit !== undefined && unit > 0 && unit < 10) return n + unit;
      }
    }
  }
  return null;
}

function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’`´]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/** Turns spoken amounts into digits: "sette ore e mezza" → "7.5 ore", "mezz'ora" → "30 minuti". */
function numbersToDigits(text: string) {
  let t = text
    .replace(/\bun quarto d'ora\b/g, "15 minuti")
    .replace(/\bmezz'?ora\b/g, "30 minuti")
    .replace(/\bun'ora e mezz[ao]\b/g, "1.5 ore")
    .replace(/\bun'ora\b/g, "1 ore")
    .replace(/\b(\d+)[,.](\d)\b/g, "$1.$2");
  t = t.replace(/\b([a-z]+)\b/g, (word) => {
    const n = wordToNumber(word);
    return n === null ? word : String(n);
  });
  // "7 ore e mezza" → "7.5 ore"
  return t.replace(/\b(\d+) ore e mezz[ao]\b/g, (_, n) => `${Number(n) + 0.5} ore`);
}

const VAGUE = /\bun po'?\b|\bun poco\b|\bpoc[oaie]\b|\btant[oaie]\b|\bqualche\b|\bparecchi[oe]?\b|\bmolt[oaie]\b|\babbastanza\b|\bvari[oe]?\b|\balcun[ie]\b/;
const NEGATIVE = /^(?:\S+ )?non\b|\bnessun[ao]?\b|\bniente\b|\bper nulla\b/;

/** Number right before one of the given units, e.g. ("4 bicchieri", /bicchier/) → 4. */
function amountBefore(clause: string, unit: RegExp): number | null {
  const m = clause.match(new RegExp(String.raw`(\d+(?:\.\d+)?)\s+(?:\w+\s+){0,1}(?:${unit.source})`));
  return m ? Number(m[1]) : null;
}

function durationMinutes(clause: string): number | null {
  const min = amountBefore(clause, /minut/);
  if (min !== null) return min;
  const h = amountBefore(clause, /or[ae]\b/);
  return h !== null ? Math.round(h * 60) : null;
}

const PLAN_PATTERNS: Array<[RegExp, (m: RegExpMatchArray) => string]> = [
  [/\b(?:vado|andro|voglio andare|vorrei andare|penso di andare|devo andare)\s+((?:a|al|allo|alla|ai|agli|alle|in|da|dal|dalla|dai|dalle|ad)\s+.+)/, (m) => `andare ${m[1]}`],
  [/\b(?:faccio|faro|voglio fare|vorrei fare|penso di fare|devo fare)\s+(.+)/, (m) => `fare ${m[1]}`],
  [/\b(?:voglio|vorrei|penso di|ho intenzione di|ho in programma di)\s+(\w+(?:are|ere|ire)\b.*)/, (m) => m[1]],
];

// Where one thing said ends and the next begins. Speech recognition often gives no commas at all
// ("ho dormito 7 ore ho bevuto 4 bicchieri oggi vado a camminare"), so a new verb also starts a new part.
const STARTS_SOMETHING_NEW = String.raw`(?:(?:oggi|ieri|stamattina|stasera|stanotte|dopo|piu tardi)\s+)?(?:non\s+)?(?:ho|sono|mi sono|abbiamo|siamo|vado|faccio|andro|faro|voglio|vorrei|penso|devo)\b`;
const SPLIT = new RegExp(
  [
    String.raw`[.;!?\n]+`,
    String.raw`,\s*`,
    String.raw`\s+poi\s+`,
    String.raw`\s+e\s+(?=(?:ho|non|oggi|ieri|sono|mi|stamattina|stasera|stanotte|vado|faccio|andro|faro|voglio|vorrei|dopo|piu tardi)\b)`,
    // No "e" and no comma: split before a new verb, but not inside "non ho", "che ho", "ieri ho", "mi sono"…
    String.raw`(?<!\b(?:non|e|che|mi|ne|ci|oggi|ieri|stamattina|stasera|stanotte|poi|dopo|tardi|anche|quando|se))\s+(?=${STARTS_SOMETHING_NEW})`,
  ].join("|"),
);

/** Understands a spoken or typed description of the day with simple rules. */
export function parseDayWithRules(text: string): ParsedDay {
  const habits: DayItem[] = [];
  const unclear: string[] = [];
  let plan: string | null = null;
  const add = (habit: string, value: number, day: Day) => habits.push({ habit, value, day });
  // "Ieri ho camminato e ho parlato con mia figlia": "ieri" holds until "oggi" (or similar) comes up.
  let currentDay: Day = "today";

  for (const raw of normalize(text).split(SPLIT)) {
    const words = raw.trim(); // as said
    const clause = numbersToDigits(words); // with digits
    if (clause.length < 3 || MEDICINE_WORDS.test(clause)) continue; // medicines: ignored, not even "unclear"
    if (/\bieri\b/.test(clause)) currentDay = "yesterday";
    else if (/\b(?:oggi|stamattina|stasera|stanotte|adesso|ora)\b/.test(clause)) currentDay = "today";
    const day = currentDay;
    // Checked on the words as said: "un po'" must not become "1 po'".
    const negative = NEGATIVE.test(words);
    const vague = VAGUE.test(words);

    // Today's plan ("oggi vado a camminare"): present or future, not something already done.
    if (!plan && day === "today" && !/\b(?:ho|sono|abbiamo|siamo)\s+\w+(?:ato|uto|ito|ata|uta|ita)\b/.test(clause)) {
      for (const [pattern, toPlan] of PLAN_PATTERNS) {
        const m = clause.match(pattern);
        if (m) {
          plan = toPlan(m).replace(/\b(?:oggi|stamattina|oggi pomeriggio|stasera|piu tardi)\b/g, "").replace(/\s+/g, " ").trim();
          break;
        }
      }
      if (plan) continue;
    }

    // Alcohol before water: "un bicchiere di vino" is not water.
    if (/\b(?:vino|birra|birre|alcol|alcolic\w*|spritz|aperitiv\w*|grappa|amaro|liquor\w*|superalcolic\w*)\b/.test(clause)) {
      if (negative) add("alcol", 0, day);
      else if (vague) unclear.push("quanti bicchieri di alcolici hai bevuto");
      else {
        const n = amountBefore(clause, /bicchier|birr|bottigli|calic|spritz|aperitiv/);
        if (n !== null) add("alcol", n, day);
        else unclear.push("quanti bicchieri di alcolici hai bevuto");
      }
      continue;
    }

    if (/\bacqua\b/.test(clause) || (/\bbevut\w*|\bbevo\b/.test(clause) && /\bbicchier/.test(clause))) {
      if (negative) add("acqua", 0, day);
      else if (vague) unclear.push("quanta acqua hai bevuto");
      else {
        const n = amountBefore(clause, /bicchier/);
        if (n !== null) add("acqua", n, day);
        else unclear.push("quanta acqua hai bevuto");
      }
      continue;
    }

    if (/\bdormit\w*|\bdormo\b|\bsonno\b/.test(clause)) {
      const n = amountBefore(clause, /or[ae]\b/);
      if (n !== null && !vague) add("sonno", n, day);
      else unclear.push("quante ore hai dormito");
      continue;
    }

    if (/\bfumat\w*|\bsigarett\w*|\bfumo\b/.test(clause)) {
      if (negative) add("sigarette", 0, day);
      else {
        const n = amountBefore(clause, /sigarett/);
        if (n !== null && !vague) add("sigarette", n, day);
        else unclear.push("quante sigarette hai fumato");
      }
      continue;
    }

    if (/\bfrutt\w*|\bverdur\w*|\binsalat\w*|\bmel[ae]\b|\barance\b|\bbanan\w*/.test(clause)) {
      const n = amountBefore(clause, /porzion|frutt|mel[ae]|arance|banan|verdur|insalat|frutti/);
      if (negative) add("frutta_verdura", 0, day);
      else if (n !== null && !vague) add("frutta_verdura", n, day);
      else unclear.push("quante porzioni di frutta e verdura hai mangiato");
      continue;
    }

    const movement = /\bcammin\w*|\bpasseggi\w*|\bginnastic\w*|\bpalestr\w*|\bbici\w*|\bnuot\w*|\bcors[ao]\b|\bcorrere\b|\bmovimento\b|\ballenat\w*|\besercizi\w*|\bballat\w*|\bpilates\b|\byoga\b/.test(clause);
    if (movement) {
      const minutes = durationMinutes(clause);
      if (negative) add("movimento", 0, day);
      else if (minutes !== null && !vague) add("movimento", minutes, day);
      else unclear.push("per quanto tempo ti sei mosso");
      if (/\bfuori\b|\ball'aperto\b|\bal parco\b|\bin giardino\b/.test(clause) && !negative) add("aperto", 1, day);
      continue;
    }

    if (/\b(?:uscit[oaie]|fuori casa|all'aperto|al parco|in giardino|stat[oaie] fuori|a fare due passi)\b/.test(clause)) {
      add("aperto", negative ? 0 : 1, day);
      continue;
    }

    if (/\b(?:parlat\w*|chiacchierat\w*|telefonat\w*|sentit[oaie]|chiamat[oaie]|vist[oaie]\s+(?:mi[aeo]|i miei|le mie|un'amica|un amico|gli amici|le amiche|i nipoti|la vicina|il vicino))\b/.test(clause)) {
      add("parlato", negative ? 0 : 1, day);
      continue;
    }

    if (/\b(?:tv|televisione|tele|telefono|cellulare|tablet|computer|schermo|schermi)\b/.test(clause) && /\bsera\b|\bstasera\b|\bletto\b/.test(clause)) {
      add("schermi_sera", negative ? 0 : 1, day);
    }
  }

  return { habits, plan, unclear };
}
