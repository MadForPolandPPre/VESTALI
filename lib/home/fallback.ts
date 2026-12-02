// Rule-based advice, used when the AI is not available. Plain Italian, general wellness only.
import type { Advice, AdviceContext } from "./advice";

type Activity = { match: string[]; outdoor: boolean; benefits: string[]; precautions: string[]; avoid: string[] };

const ACTIVITIES: Activity[] = [
  {
    match: ["escursion", "trekking", "montagna", "sentier"],
    outdoor: true,
    benefits: ["Muove tutto il corpo.", "Stare nella natura aiuta a rilassarsi."],
    precautions: ["Porta acqua, cappello e telefono carico.", "Di' a qualcuno dove vai e quando torni."],
    avoid: ["Percorsi troppo lunghi o ripidi per te.", "Partire tardi nelle giornate calde."],
  },
  {
    match: ["cammin", "passeggi"],
    outdoor: true,
    benefits: ["Fa bene al cuore e alle gambe.", "Migliora l'umore."],
    precautions: ["Scarpe comode e una bottiglietta d'acqua.", "Scegli un percorso piano che conosci."],
    avoid: ["Le ore più calde della giornata.", "Strade senza marciapiede."],
  },
  {
    match: ["giardin", "orto"],
    outdoor: true,
    benefits: ["Movimento leggero e tempo all'aperto.", "Dà soddisfazione vedere crescere le piante."],
    precautions: ["Usa i guanti e fai pause spesso.", "Piegati sulle ginocchia, non con la schiena."],
    avoid: ["Sollevare da solo sacchi pesanti.", "Lavorare al sole nelle ore calde."],
  },
  {
    match: ["nuot", "piscina"],
    outdoor: false,
    benefits: ["Muove tutto il corpo senza pesare sulle articolazioni.", "Aiuta a respirare con calma."],
    precautions: ["Nuota dove c'è sorveglianza.", "Entra in acqua un po' alla volta."],
    avoid: ["Nuotare da solo in mare aperto.", "Allontanarti troppo dalla riva."],
  },
  {
    match: ["bici"],
    outdoor: true,
    benefits: ["Allena cuore e gambe.", "Ti fa scoprire posti nuovi."],
    precautions: ["Casco, e luci se torni con il buio.", "Controlla freni e gomme prima di partire."],
    avoid: ["Strade con molto traffico.", "Pedalare nelle ore più calde."],
  },
  {
    match: ["palestra", "pesi", "fitness", "ginnastica"],
    outdoor: false,
    benefits: ["Mantiene forti muscoli e ossa.", "Migliora l'equilibrio."],
    precautions: ["Scaldati per qualche minuto.", "Chiedi all'istruttore come usare gli attrezzi."],
    avoid: ["Pesi troppo pesanti fin da subito.", "Allenarti se ti senti molto stanco."],
  },
  {
    match: ["spesa", "mercato", "negozi"],
    outdoor: true,
    benefits: ["Andare a piedi a fare la spesa è movimento utile.", "È un'occasione per salutare qualcuno."],
    precautions: ["Usa una borsa con le ruote.", "Prepara una lista per non stancarti troppo."],
    avoid: ["Borse pesanti su un solo braccio.", "Le ore di punta, se puoi."],
  },
  {
    match: ["parent", "visita", "nipot", "figli", "amic"],
    outdoor: false,
    benefits: ["Stare con le persone care fa bene all'umore.", "Parlare e ridere insieme aiuta contro lo stress."],
    precautions: ["Se il viaggio è lungo, parti di giorno.", "Porta acqua per il tragitto."],
    avoid: ["Guidare quando sei stanco.", "Saltare i pasti per la fretta."],
  },
];

const GENERIC: Activity = {
  match: [],
  outdoor: true,
  benefits: ["Muoversi ogni giorno fa bene a cuore, ossa e umore."],
  precautions: ["Porta acqua e il telefono.", "Fai una pausa quando ne hai bisogno."],
  avoid: ["Strafare: meglio poco ma spesso."],
};

function normalize(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/** The "Condizioni di oggi" sentence from temperature, air quality and alerts. */
export function conditionsNote(context: AdviceContext): string | null {
  const { weather, alerts } = context;
  const heat = alerts.some((a) => a.kind === "heat") || (weather !== null && weather.maxTemp >= 30);
  const notes: string[] = [];
  if (heat) {
    const temp = weather ? ` (massima ${weather.maxTemp} °C)` : "";
    notes.push(`Oggi fa caldo${temp}: esci prima delle 10, porta acqua e bevi spesso.`);
  } else if (weather && weather.maxTemp <= 5) {
    notes.push(`Oggi fa freddo (massima ${weather.maxTemp} °C): vestiti a strati e fai attenzione al ghiaccio.`);
  }
  if (weather?.aqi != null && weather.aqi > 60) {
    notes.push("L'aria oggi è scadente: meglio un'alternativa al chiuso, come esercizi a casa o in palestra.");
  }
  if (notes.length === 0 && weather) {
    notes.push(`Massima di ${weather.maxTemp} °C e aria ${weather.aqiLabel?.toLowerCase() ?? "nella norma"}: una buona giornata per muoversi.`);
  }
  return notes.length > 0 ? notes.join(" ") : null;
}

export function fallbackAdvice(plan: string, context: AdviceContext): Advice {
  const text = normalize(plan);
  const activity = ACTIVITIES.find((a) => a.match.some((m) => text.includes(m))) ?? GENERIC;

  const benefits = [...activity.benefits];
  const precautions = [...activity.precautions];
  if (context.ageGroup === "senior") precautions.push("Vai al tuo ritmo e fermati se ti senti stanco.");
  else benefits.push("Farlo spesso ora ti aiuta a stare bene anche tra molti anni.");

  return {
    benefits,
    precautions,
    avoid: [...activity.avoid],
    conditions: conditionsNote(context),
    doctorNote:
      context.conditions.length > 0
        ? "Hai indicato alcune condizioni di salute: chiedi al tuo medico quali attività e quali ritmi sono adatti a te."
        : null,
  };
}
