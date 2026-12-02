// Rule-based "Consigli per te". Pure functions, safe in client components.
import { addDays, lastDays } from "./dates";
import { logKey, type LogMap } from "./habits";

export type NudgeId = "caldo" | "sonno" | "movimento" | "relazioni" | "fumo" | "alcol";

export type Nudge = {
  id: NudgeId;
  /** What we noticed, in one sentence. */
  noticed: string;
  ideas: string[];
  /** Story topic, used in /storie?topic=… */
  topic: string;
};

const NUDGES: Record<NudgeId, Omit<Nudge, "id">> = {
  caldo: {
    noticed: "Oggi c'è un avviso di caldo e hai segnato del tempo all'aperto.",
    ideas: ["Stai all'ombra e bevi spesso, anche senza sete.", "Esci prima delle 10 o dopo le 18.", "Porta un cappello e vestiti leggeri."],
    topic: "Caldo",
  },
  sonno: {
    noticed: "Questa settimana hai dormito meno di 6 ore in diverse notti.",
    ideas: ["Prova ad andare a letto 15 minuti prima.", "Spegni gli schermi mezz'ora prima di dormire.", "Tieni la camera fresca e buia."],
    topic: "Sonno",
  },
  movimento: {
    noticed: "Negli ultimi 3 giorni non hai segnato movimento.",
    ideas: ["Anche 10 minuti di camminata dopo pranzo contano.", "Fai le scale quando puoi.", "Muoviti un po' mentre sei al telefono."],
    topic: "Movimento",
  },
  relazioni: {
    noticed: "Negli ultimi 3 giorni non hai segnato di aver parlato con qualcuno.",
    ideas: ["Chiama una persona a cui vuoi bene.", "Scambia due parole con un vicino o in negozio.", "Dai un'occhiata alla sezione Aiuto e Volontariato."],
    topic: "Solitudine",
  },
  fumo: {
    noticed: "Questa settimana hai segnato sigarette in quasi tutti i giorni.",
    ideas: ["Prova a rimandare la prima sigaretta della giornata.", "Tieni le mani occupate nei momenti in cui fumi di solito.", "Se vuoi smettere, il tuo medico può aiutarti."],
    topic: "Fumo",
  },
  alcol: {
    noticed: "Questa settimana hai segnato alcol in quasi tutti i giorni.",
    ideas: ["Prova a tenere qualche giorno senza alcol.", "Alterna ogni bicchiere con un bicchiere d'acqua.", "Scegli una bevanda analcolica quando sei in compagnia."],
    topic: "Alcol",
  },
};

export type PatternInput = {
  today: string;
  logs: LogMap;
  /** Active habits with the date (YYYY-MM-DD) they started being tracked. */
  tracked: { key: string; since: string }[];
  heatAlert: boolean;
};

/** Patterns found in the last 7 days, most important first. */
export function detectPatterns({ today, logs, tracked, heatAlert }: PatternInput): NudgeId[] {
  const week = lastDays(7, today);
  const previous3 = [1, 2, 3].map((n) => addDays(today, -n));
  const since = (key: string) => tracked.find((t) => t.key === key)?.since;
  const value = (date: string, key: string) => logs[logKey(date, key)];
  const daysWhere = (key: string, test: (v: number) => boolean) =>
    week.filter((d) => value(d, key) !== undefined && test(value(d, key))).length;
  // "Nothing for 3 days" only counts once the habit has been tracked for 3 days.
  const quietFor3Days = (key: string) => {
    const start = since(key);
    return !!start && start <= previous3[2] && previous3.every((d) => !(value(d, key) > 0));
  };

  const found: NudgeId[] = [];
  if (heatAlert && since("aperto") && value(today, "aperto") === 1) found.push("caldo");
  if (since("sonno") && daysWhere("sonno", (v) => v < 6) >= 4) found.push("sonno");
  if (quietFor3Days("movimento")) found.push("movimento");
  if (quietFor3Days("parlato")) found.push("relazioni");
  if (since("sigarette") && daysWhere("sigarette", (v) => v > 0) >= 4) found.push("fumo");
  if (since("alcol") && daysWhere("alcol", (v) => v > 0) >= 4) found.push("alcol");
  return found;
}

/** Dismissed nudges: "never", or the date (YYYY-MM-DD) from which to show it again. */
export type DismissedNudges = Record<string, string>;
export const REMIND_LATER_DAYS = 3;

export function selectNudges(input: PatternInput & { dismissed: DismissedNudges }): Nudge[] {
  return detectPatterns(input)
    .filter((id) => {
      const entry = input.dismissed[id];
      return !entry || (entry !== "never" && entry <= input.today);
    })
    .slice(0, 2)
    .map((id) => ({ id, ...NUDGES[id] }));
}

export function topicFor(id: NudgeId): string {
  return NUDGES[id].topic;
}
