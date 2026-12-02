import type { YearMonth } from "./schedule";

/**
 * Builds a one-event calendar file (iCalendar, RFC 5545) that phones and computers can import.
 * The event lasts all day on the first day of the due month, with an alert at 9:00 that morning.
 */
export type CalendarEvent = {
  /** Stable id: importing the same reminder twice updates the event instead of duplicating it. */
  uid: string;
  date: YearMonth;
  summary: string;
  description: string;
  url?: string;
  productName: string;
  now?: Date;
};

/** Escapes text values: backslash, semicolon, comma and line breaks. */
export function escapeText(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

const encoder = new TextEncoder();

/** Lines longer than 75 bytes are split; each continuation starts with a space. Never splits a character. */
export function foldLine(line: string) {
  if (encoder.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let currentBytes = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    // The first line may hold 75 bytes; continuation lines 74 plus the leading space.
    const limit = parts.length === 0 ? 75 : 74;
    if (currentBytes + bytes > limit) {
      parts.push(current);
      current = "";
      currentBytes = 0;
    }
    current += char;
    currentBytes += bytes;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

function pad(n: number, width = 2) {
  return String(n).padStart(width, "0");
}

function dateValue({ year, month }: YearMonth, day = 1) {
  return `${pad(year, 4)}${pad(month)}${pad(day)}`;
}

function nextDay({ year, month }: YearMonth) {
  // The first of the month plus one day is always the 2nd of the same month.
  return dateValue({ year, month }, 2);
}

function utcStamp(date: Date) {
  return (
    `${pad(date.getUTCFullYear(), 4)}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

export function buildCalendarFile(event: CalendarEvent) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//${escapeText(event.productName)}//Prevenzione//IT`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${event.uid}`,
    `DTSTAMP:${utcStamp(event.now ?? new Date())}`,
    `DTSTART;VALUE=DATE:${dateValue(event.date)}`,
    `DTEND;VALUE=DATE:${nextDay(event.date)}`,
    `SUMMARY:${escapeText(event.summary)}`,
    `DESCRIPTION:${escapeText(event.description)}`,
    ...(event.url ? [`URL:${event.url}`] : []),
    "TRANSP:TRANSPARENT",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeText(event.summary)}`,
    // Nine hours after the start of an all-day event: 9:00 on that day.
    "TRIGGER;RELATED=START:PT9H",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
