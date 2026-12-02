// A small RSS 2.0 / Atom reader with no dependencies.
// It is tolerant on purpose: real feeds have odd dates, escaped HTML and missing fields.

export type FeedEntry = {
  title: string;
  link: string;
  summary: string;
  /** null when the feed gives no usable date. */
  published: Date | null;
};

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  agrave: "à",
  aacute: "á",
  egrave: "è",
  eacute: "é",
  igrave: "ì",
  iacute: "í",
  ograve: "ò",
  oacute: "ó",
  ugrave: "ù",
  uacute: "ú",
  Agrave: "À",
  Egrave: "È",
  Eacute: "É",
  Ograve: "Ò",
  Ugrave: "Ù",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
  laquo: "«",
  raquo: "»",
  hellip: "…",
  ndash: "–",
  mdash: "—",
  euro: "€",
  deg: "°",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const code = entity[1] === "x" || entity[1] === "X" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[entity] ?? match;
  });
}

/** Turns a piece of (possibly escaped) HTML into plain text on one line. */
export function htmlToText(html: string): string {
  let text = html.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  // Feeds often escape their HTML (&lt;p&gt;), so decode, strip, then decode what is left.
  text = decodeEntities(text);
  text = text
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|div|li|h\d)>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  text = decodeEntities(text);
  return text.replace(/\s+/g, " ").trim();
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s.,;:–-]+$/, "")}…`;
}

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

/** Parses the date formats seen in real health feeds. Returns null if it cannot. */
export function parseFeedDate(raw: string | undefined): Date | null {
  if (!raw) return null;
  const value = raw.trim();
  if (!value) return null;

  // "Fri, 10/23/2026 - 13:00" (US month/day, used by some Drupal sites)
  const us = value.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s*-\s*(\d{1,2}):(\d{2}))?/);
  if (us) {
    const [, m, d, y, hh = "12", mm = "00"] = us;
    return validDate(new Date(Date.UTC(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm))));
  }

  // RFC 822 ("Tue, 1 Dec 2026 18:43:31 +0100"), also with a non-standard "Z" zone.
  const rfc = value.match(
    /(\d{1,2})\s+([a-z]{3})[a-z]*\.?\s+(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?\s*([+-]\d{4}|z|gmt|ut|utc|[a-z]{3})?/i,
  );
  if (rfc) {
    const [, d, mon, y, hh = "0", mm = "0", ss = "0", zone = "Z"] = rfc;
    const month = MONTHS[mon.toLowerCase()];
    if (month !== undefined) {
      let ms = Date.UTC(Number(y), month, Number(d), Number(hh), Number(mm), Number(ss));
      const offset = zone.match(/^([+-])(\d{2})(\d{2})$/);
      if (offset) {
        const minutes = Number(offset[2]) * 60 + Number(offset[3]);
        ms -= (offset[1] === "+" ? 1 : -1) * minutes * 60_000;
      }
      return validDate(new Date(ms));
    }
  }

  // ISO 8601 and anything else the JavaScript engine understands ("Sep 4, 2026").
  return validDate(new Date(value));
}

function validDate(date: Date): Date | null {
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Some sites put the real publication date in the URL (e.g. /news/item/27-08-2020-...). */
export function dateFromLink(link: string): Date | null {
  const dmy = link.match(/\/(\d{2})-(\d{2})-(\d{4})-/);
  if (dmy) return validDate(new Date(Date.UTC(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]))));
  const ymd = link.match(/\/(\d{4})\/(\d{2})\/(\d{2})\//);
  if (ymd) return validDate(new Date(Date.UTC(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]))));
  return null;
}

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Text content of the first matching tag (namespace prefixes allowed, e.g. "dc:date"). */
function tagText(block: string, names: string[]): string | undefined {
  for (const name of names) {
    const re = new RegExp(`<${escapeRegExp(name)}(?:\\s[^>]*)?>([\\s\\S]*?)</${escapeRegExp(name)}>`, "i");
    const match = block.match(re);
    if (match) return match[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").trim();
  }
  return undefined;
}

function atomLink(block: string): string | undefined {
  const links = block.match(/<link\b[^>]*>/gi) ?? [];
  let fallback: string | undefined;
  for (const tag of links) {
    const href = tag.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!href) continue;
    const rel = tag.match(/\brel\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!rel || rel === "alternate") return href;
    fallback ??= href;
  }
  return fallback;
}

function cleanUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const candidate = decodeEntities(raw.trim());
  try {
    const url = new URL(candidate);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

/** Parses an RSS or Atom document. Entries without a title or a valid http(s) link are skipped. */
export function parseFeed(xml: string, options: { summaryLength?: number } = {}): FeedEntry[] {
  const summaryLength = options.summaryLength ?? 280;
  const blocks = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? xml.match(/<entry\b[\s\S]*?<\/entry>/gi) ?? [];
  const entries: FeedEntry[] = [];

  for (const block of blocks) {
    const title = htmlToText(tagText(block, ["title"]) ?? "");
    const rssLink = tagText(block, ["link"]);
    const guid = block.match(/<guid\b(?![^>]*isPermaLink\s*=\s*["']false["'])[^>]*>([\s\S]*?)<\/guid>/i)?.[1];
    const link = cleanUrl(rssLink) ?? cleanUrl(atomLink(block)) ?? cleanUrl(guid);
    if (!title || !link) continue;

    const rawSummary = tagText(block, ["description", "summary", "content:encoded", "content"]) ?? "";
    const summary = truncate(htmlToText(rawSummary), summaryLength);

    let published = parseFeedDate(
      tagText(block, ["pubDate", "dc:date", "published", "updated", "a10:updated", "atom:updated"]),
    );
    // If the URL carries a clearly older date, trust the URL: some feeds re-stamp old items.
    const fromLink = dateFromLink(link);
    if (fromLink && (!published || published.getTime() - fromLink.getTime() > 30 * 86_400_000)) {
      published = fromLink;
    }

    entries.push({ title, link, summary, published });
  }

  return entries;
}

/** Reads the character set from the HTTP header or the XML declaration, so Italian accents survive. */
export function decodeFeedBytes(bytes: ArrayBuffer, contentType: string | null): string {
  const fromHeader = contentType?.match(/charset=([^;]+)/i)?.[1]?.trim().replace(/["']/g, "");
  const head = new TextDecoder("latin1").decode(bytes.slice(0, 200));
  const fromXml = head.match(/<\?xml[^>]*encoding=["']([^"']+)["']/i)?.[1];
  const charset = (fromXml ?? fromHeader ?? "utf-8").toLowerCase();
  try {
    return new TextDecoder(charset).decode(bytes).replace(/^﻿/, "");
  } catch {
    return new TextDecoder("utf-8").decode(bytes).replace(/^﻿/, "");
  }
}
