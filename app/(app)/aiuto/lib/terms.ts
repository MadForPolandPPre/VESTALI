export const CURRENT_TERMS_VERSION = "2026-12-02";
export const TERMS_LAST_UPDATED = "2 dicembre 2026";

export interface TermsSection {
  id: string;
  title: string;
  paragraphs: string[];
}

export const TERMS_SECTIONS: TermsSection[] = [
  {
    id: "nature",
    title: "1. Oggetto della piattaforma e natura del servizio",
    paragraphs: [
      "La sezione Aiuto e Volontariato mette in contatto membri della comunità per offrire e ricevere supporto pratico quotidiano, compagnia e accompagnamento non sanitario.",
      "La piattaforma agisce esclusivamente come strumento tecnologico di incontro tra cittadini. Tra gli utenti, i volontari e i gestori della piattaforma non si instaura alcun rapporto di lavoro subordinato, collaborazione professionale, mandato o agenzia.",
    ],
  },
  {
    id: "emergencies",
    title: "2. Esclusione di emergenze e prestazioni mediche",
    paragraphs: [
      "La piattaforma NON è un servizio di emergenza, pronto intervento o assistenza sanitaria. In caso di pericolo immediato o urgenza medica è obbligatorio contattare il numero unico di emergenza 112 (o il numero locale equivalente).",
      "I volontari non sono medici, infermieri né soccorritori qualificati e non possono somministrare farmaci, formulare diagnosi o sostituirsi a professionisti sanitari.",
    ],
  },
  {
    id: "eligibility",
    title: "3. Requisiti di accesso e veridicità dei dati",
    paragraphs: [
      "L'utilizzo del servizio di richiesta e offerta di aiuto è riservato agli utenti maggiorenni (almeno 18 anni) in possesso della piena capacità di agire.",
      "L'utente si impegna a fornire informazioni veritiere, accurate e aggiornate nel proprio profilo, nelle richieste di aiuto e nelle preferenze di volontariato.",
    ],
  },
  {
    id: "conduct",
    title: "4. Regole di comportamento e limiti dei volontari",
    paragraphs: [
      "Gli utenti devono interagire con rispetto, buona fede e prudenza. È vietato pubblicare richieste ingannevoli, molestie, contenuti offensivi o attività illecite.",
      "I richiedenti si impegnano a rispettare le esclusioni dichiarate dai volontari (ad esempio: nessun trasporto in auto, nessun sollevamento pesi o solo supporto a distanza). È fortemente sconsigliato condividere dati bancari, carte di pagamento o password in chat.",
    ],
  },
  {
    id: "privacy",
    title: "5. Privacy, geolocalizzazione e indirizzi privati",
    paragraphs: [
      "Per tutelare la sicurezza degli utenti, la posizione pubblica delle richieste mostra esclusivamente la città e un'area approssimativa.",
      "L'eventuale indirizzo preciso inserito dal richiedente rimane riservato e viene reso visibile esclusivamente al volontario la cui offerta sia stata esplicitamente accettata.",
    ],
  },
  {
    id: "moderation",
    title: "6. Verifica, segnalazioni e moderazione",
    paragraphs: [
      "I distintivi di verifica del profilo attestano unicamente i controlli indicati nella descrizione del badge e non costituiscono certificazione di competenze mediche o professionali.",
      "Gli utenti possono bloccare altri membri e inviare segnalazioni. Il team di moderazione può oscurare richieste non conformi, esaminare conversazioni oggetto di segnalazione attiva e sospendere gli account che violano i presenti Termini.",
    ],
  },
  {
    id: "liability",
    title: "7. Limitazione di responsabilità e aggiornamenti",
    paragraphs: [
      "Ogni utente partecipa alle attività di aiuto sotto la propria responsabilità e valuta autonomamente l'idoneità degli incontri e delle attività concordate.",
      "I gestori della piattaforma possono aggiornare i presenti Termini e Condizioni in qualsiasi momento; in caso di modifiche sostanziali verrà richiesta una nuova accettazione prima di creare nuove richieste o attivare il profilo volontario.",
    ],
  },
];
