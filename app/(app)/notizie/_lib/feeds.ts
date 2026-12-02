// The news sources. All were checked on 1 December 2026 and answered with valid RSS.
// To add one: append an entry with its RSS address and the language it publishes in.
//
// Not included, and why:
// - Ministero della Salute: its RSS feeds stopped working after the 2026 site redesign,
//   and the site blocks automated requests. Add it back here if a new feed address appears.
// - Istituto Superiore di Sanità (ISS): no RSS feed. Its pages are used in the curated content instead.

import type { Lang } from "./types";

export type FeedSource = {
  id: string;
  /** Full name, shown in small print. */
  name: string;
  /** Short name, used in "Leggi su …". */
  shortName: string;
  url: string;
  lang: Lang;
};

export const FEEDS: readonly FeedSource[] = [
  {
    id: "ansa-salute",
    name: "ANSA, sezione Salute e Benessere",
    shortName: "ANSA",
    url: "https://www.ansa.it/canale_saluteebenessere/notizie/saluteebenessere_rss.xml",
    lang: "it",
  },
  {
    id: "nih",
    name: "NIH, Istituti nazionali di salute degli Stati Uniti",
    shortName: "NIH",
    url: "https://www.nih.gov/news-releases/feed.xml",
    lang: "en",
  },
  {
    id: "ema",
    name: "EMA, Agenzia europea per i medicinali",
    shortName: "EMA",
    url: "https://www.ema.europa.eu/en/news.xml",
    lang: "en",
  },
  {
    id: "oms",
    name: "OMS, Organizzazione mondiale della sanità",
    shortName: "OMS",
    url: "https://www.who.int/rss-feeds/news-english.xml",
    lang: "en",
  },
];

/** How long a downloaded feed is reused before asking the source again (seconds). */
export const FEED_REVALIDATE_SECONDS = 30 * 60;

/** News older than this is not "latest" any more. */
export const MAX_NEWS_AGE_DAYS = 365;
