// Reads holiday dates however people write them, in English (AD) or Nepali (BS):
//   2026-10-02 · 2026/10/2 · 02/10/2026 · 2 Oct 2026 · October 2, 2026 · Oct 2
//   2083-06-16 · 16 Asoj 2083 · Asoj 16 · २०८३/०६/१६ · असोज १६ गते
// and ranges: "Oct 2 to 6", "16-20 Asoj 2083", "Asoj 30 – Kartik 4, 2083", "असोज १६ देखि २० सम्म".
//
// The calendar comes from the month name (English vs Nepali months) or, for all-number
// dates, from the year: BS years are 2060+, AD years are below that.

import NepaliDate from 'nepali-date-converter';

export type Calendar = 'AD' | 'BS';
/** How to read an all-number date whose day and month could swap (02/10/2026). */
export type DayMonthOrder = 'dmy' | 'mdy';

export interface DateContext {
  /** AD year for dates written without one (BS dates pick the BS year that falls in it). */
  defaultYear: number;
  order: DayMonthOrder;
}

export type ParsedDate =
  | { ok: true; start: string; end: string | null; calendar: Calendar; ambiguous: boolean }
  | { ok: false; error: string };

/** BS years at or above this are Nepali; all-number dates below it are AD. */
const BS_YEAR_FLOOR = 2060;

const AD_MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5,
  jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9,
  oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};

// Spellings seen in Nepali holiday notices, romanised and Devanagari.
const BS_MONTHS: Record<string, number> = {};
const BS_MONTH_NAMES: [number, string[]][] = [
  [1, ['baisakh', 'baishakh', 'baisak', 'vaisakh', 'vaishakh', 'besakh', 'बैशाख', 'वैशाख', 'बैसाख', 'वैसाख']],
  [2, ['jestha', 'jeth', 'jyeshtha', 'jesth', 'jeshtha', 'जेठ', 'जेष्ठ', 'ज्येष्ठ']],
  [3, ['asar', 'ashadh', 'asadh', 'ashar', 'aasar', 'asaar', 'असार', 'आषाढ', 'असाढ']],
  [4, ['shrawan', 'sawan', 'saun', 'srawan', 'shravan', 'shrawn', 'साउन', 'श्रावण']],
  [5, ['bhadra', 'bhadau', 'bhado', 'bhadau', 'भदौ', 'भाद्र']],
  [6, ['asoj', 'ashwin', 'aswin', 'ashoj', 'ashwhin', 'असोज', 'आश्विन', 'आश्विन']],
  [7, ['kartik', 'kattik', 'kartika', 'kartick', 'कार्तिक', 'कात्तिक']],
  [8, ['mangsir', 'mansir', 'marga', 'margashirsha', 'mangshir', 'मंसिर', 'मङ्सिर', 'मार्ग', 'मङसिर']],
  [9, ['poush', 'push', 'paush', 'pus', 'pousch', 'पुष', 'पौष', 'पुस']],
  [10, ['magh', 'maagh', 'माघ']],
  [11, ['falgun', 'phagun', 'fagun', 'phalgun', 'फागुन', 'फाल्गुन']],
  [12, ['chaitra', 'chait', 'chaitr', 'चैत', 'चैत्र']],
];
for (const [month, names] of BS_MONTH_NAMES) for (const n of names) BS_MONTHS[n] = month;

const WEEKDAYS = new Set([
  'sun', 'sunday', 'mon', 'monday', 'tue', 'tues', 'tuesday', 'wed', 'wednesday', 'thu', 'thur', 'thurs', 'thursday',
  'fri', 'friday', 'sat', 'saturday', 'आइतबार', 'सोमबार', 'मङ्गलबार', 'मंगलबार', 'बुधबार', 'बिहीबार', 'शुक्रबार', 'शनिबार',
]);

// Words that carry no date information: era markers, "date", the Nepali day suffix.
const FILLER = new Set(['गते', 'साल', 'date', 'मिति', 'on', 'of', 'the']);

const DEVANAGARI_DIGITS = '०१२३४५६७८९';

/** Lower-case, Devanagari digits → 0-9, ordinals ("2nd") → numbers, separators → spaces. */
export function normaliseDateText(text: string): string {
  return text
    .replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)))
    .toLowerCase()
    .replace(/(\d+)(st|nd|rd|th)\b/g, '$1')
    // Era markers: B.S., BS, A.D., वि.सं., ई.सं.
    .replace(/(^|[\s(])(b\.?\s?s\.?|a\.?\s?d\.?|वि\.?\s?सं\.?|ई\.?\s?सं\.?)(?=[\s),]|$)/g, '$1 ')
    .replace(/[,():]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function iso(y: number, m: number, d: number): string {
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** A real AD date as YYYY-MM-DD, or null (rejects 2026-02-30). */
function adDate(y: number, m: number, d: number): string | null {
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
  return iso(y, m, d);
}

/** BS date → AD YYYY-MM-DD, or null if it doesn't exist (Asoj 32) or is outside BS 2000–2090. */
export function bsToAd(y: number, m: number, d: number): string | null {
  try {
    const nd = new NepaliDate(y, m - 1, d);
    // The library rolls an impossible day into the next month; reject that.
    if (nd.getYear() !== y || nd.getMonth() !== m - 1 || nd.getDate() !== d) return null;
    const js = nd.toJsDate();
    return iso(js.getFullYear(), js.getMonth() + 1, js.getDate());
  } catch {
    return null;
  }
}

/** Display names of the Nepali months, Baisakh = index 0. */
const BS_MONTH_LABELS = ['Baisakh', 'Jestha', 'Asar', 'Shrawan', 'Bhadra', 'Asoj', 'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra'];

/** AD YYYY-MM-DD → its Nepali date; null outside BS 2000–2090. */
export function adToBs(date: string): { year: number; month: number; day: number; monthName: string } | null {
  try {
    const [y, m, d] = date.slice(0, 10).split('-').map(Number);
    const nd = new NepaliDate(new Date(y, m - 1, d));
    return { year: nd.getYear(), month: nd.getMonth() + 1, day: nd.getDate(), monthName: BS_MONTH_LABELS[nd.getMonth()] };
  } catch {
    return null;
  }
}

/** AD YYYY-MM-DD → "16 Asoj 2083". */
export function adToBsLabel(date: string): string {
  const bs = adToBs(date);
  return bs ? `${bs.day} ${bs.monthName} ${bs.year}` : '';
}

/**
 * An AD date or range written in BS, as briefly as it reads clearly:
 * "16 Asoj 2083", "16–20 Asoj 2083", "30 Asoj – 2 Kartik 2083", "30 Chaitra 2082 – 2 Baisakh 2083".
 */
export function formatBsRange(start: string, end: string | null): string {
  const a = adToBs(start);
  if (!a) return '';
  const b = end && end.slice(0, 10) !== start.slice(0, 10) ? adToBs(end) : null;
  if (!b) return `${a.day} ${a.monthName} ${a.year}`;
  if (a.year === b.year && a.month === b.month) return `${a.day}–${b.day} ${a.monthName} ${a.year}`;
  if (a.year === b.year) return `${a.day} ${a.monthName} – ${b.day} ${b.monthName} ${a.year}`;
  return `${a.day} ${a.monthName} ${a.year} – ${b.day} ${b.monthName} ${b.year}`;
}

/** The BS years an AD year overlaps: 2026 → "2082–2083". */
export function bsYearsOf(adYear: number): string {
  const first = adToBs(`${adYear}-01-01`);
  const last = adToBs(`${adYear}-12-31`);
  if (!first || !last) return '';
  return first.year === last.year ? String(first.year) : `${first.year}–${last.year}`;
}

/** One side of a date or range, before missing parts are filled from the other side. */
interface Partial {
  day: number;
  month?: number;
  year?: number;
  calendar?: Calendar;
  /** Day and month were both ≤ 12 and taken from `order`. */
  ambiguous?: boolean;
}

/** Reads one date with possibly missing month/year; null if it isn't a date at all. */
function parsePartial(text: string, order: DayMonthOrder): Partial | null {
  const tokens = text
    .split(/[\s/.\-]+/)
    .filter((t) => t && !WEEKDAYS.has(t) && !FILLER.has(t));
  if (!tokens.length) return null;

  const numbers: number[] = [];
  let month: number | undefined;
  let calendar: Calendar | undefined;
  for (const t of tokens) {
    if (/^\d+$/.test(t)) numbers.push(Number(t));
    else if (t in AD_MONTHS && month === undefined) [month, calendar] = [AD_MONTHS[t], 'AD'];
    else if (t in BS_MONTHS && month === undefined) [month, calendar] = [BS_MONTHS[t], 'BS'];
    else return null; // a word we don't know: not a date
  }

  if (month !== undefined) {
    // "2 Oct 2026", "Asoj 16", "2083 Asoj 16"
    const year = numbers.find((n) => n >= 1000);
    const days = numbers.filter((n) => n < 1000);
    if (days.length !== 1 || numbers.length > 2) return null;
    return { day: days[0], month, year, calendar };
  }

  if (numbers.length === 3) {
    const [a, b, c] = numbers;
    if (a >= 1000) return { year: a, month: b, day: c, calendar: a >= BS_YEAR_FLOOR ? 'BS' : 'AD' };
    if (c >= 1000) {
      const cal: Calendar = c >= BS_YEAR_FLOOR ? 'BS' : 'AD';
      if (a > 12) return { day: a, month: b, year: c, calendar: cal };
      if (b > 12) return { day: b, month: a, year: c, calendar: cal };
      return order === 'dmy'
        ? { day: a, month: b, year: c, calendar: cal, ambiguous: a !== b }
        : { day: b, month: a, year: c, calendar: cal, ambiguous: a !== b };
    }
    return null;
  }

  // A bare day ("20" in "Asoj 16 to 20"): only valid as one side of a range.
  if (numbers.length === 1 && numbers[0] >= 1 && numbers[0] <= 32) return { day: numbers[0] };
  return null;
}

/** BS year whose month/day lands in AD year `adYear` (BS years straddle two AD years). */
function bsYearFor(adYear: number, month: number, day: number): number {
  for (const by of [adYear + 56, adYear + 57]) {
    const ad = bsToAd(by, month, day);
    if (ad && Number(ad.slice(0, 4)) === adYear) return by;
  }
  return adYear + 57;
}

function resolve(p: Partial, ctx: DateContext): { date: string } | { error: string } {
  if (p.month === undefined || !p.calendar) return { error: 'needs a month' };
  if (p.calendar === 'BS') {
    const year = p.year ?? bsYearFor(ctx.defaultYear, p.month, p.day);
    if (year < BS_YEAR_FLOOR) return { error: `${year} looks like an English year but the month is Nepali` };
    const date = bsToAd(year, p.month, p.day);
    return date ? { date } : { error: `${p.day} ${BS_MONTH_NAMES[p.month - 1][1][0]} ${year} isn't a valid Nepali date` };
  }
  const year = p.year ?? ctx.defaultYear;
  if (year >= BS_YEAR_FLOOR) return { error: `${year} looks like a Nepali year but the month is English` };
  const date = adDate(year, p.month, p.day);
  return date ? { date } : { error: `${p.day}/${p.month}/${year} isn't a valid date` };
}

// "to", "till", "until", en/em dash, " - " with spaces, Nepali "देखि … (सम्म)".
const RANGE_SPLIT = /\s+(?:to|till|until|upto|up to|thru|through)\s+|\s*[–—]\s*|\s+-\s+|\s*देखि\s*/;

/**
 * Reads a date or a date range. Missing month/year on one side are taken from the
 * other ("Oct 2 to 6", "Asoj 30 to Kartik 4, 2083"); a missing year falls back to ctx.
 */
export function parseHolidayDate(raw: string, ctx: DateContext): ParsedDate {
  const text = normaliseDateText(raw).replace(/\s*सम्म\s*$/, '');
  if (!text) return { ok: false, error: 'Date is missing' };
  const notADate: ParsedDate = { ok: false, error: `"${raw.trim()}" isn't a date we can read` };

  let left: Partial | null = null;
  let right: Partial | null = null;

  const sides = text.split(RANGE_SPLIT);
  if (sides.length === 2) {
    left = parsePartial(sides[0], ctx.order);
    right = parsePartial(sides[1], ctx.order);
  } else if (sides.length === 1) {
    // "16-20 Asoj 2083" / "Oct 2-6, 2026" / "Asoj 16-20": a day range inside one date.
    const m = text.match(/^(.*?)(\d{1,2})\s*-\s*(\d{1,2})(.*)$/);
    if (m && !/\d/.test(m[1]) && /[a-z\u0900-\u097f]/.test(m[1] + m[4])) {
      left = parsePartial(`${m[1]} ${m[2]} ${m[4]}`, ctx.order);
      right = parsePartial(`${m[1]} ${m[3]} ${m[4]}`, ctx.order);
    } else {
      const single = parsePartial(text, ctx.order);
      if (!single) return notADate;
      const r = resolve(single, ctx);
      return 'error' in r
        ? { ok: false, error: r.error }
        : { ok: true, start: r.date, end: null, calendar: single.calendar!, ambiguous: !!single.ambiguous };
    }
  } else {
    return notADate;
  }
  if (!left || !right) return notADate;

  // Fill each side's gaps from the other: month/calendar usually sit on one side, the year on the end.
  const leftYearGiven = left.year !== undefined;
  const rightYearGiven = right.year !== undefined;
  if (left.month === undefined) Object.assign(left, { month: right.month, calendar: right.calendar });
  if (right.month === undefined) Object.assign(right, { month: left.month, calendar: left.calendar });
  if (left.year === undefined && right.calendar === left.calendar) left.year = right.year;
  if (right.year === undefined && right.calendar === left.calendar) right.year = left.year;

  let a = resolve(left, ctx);
  if ('error' in a) return { ok: false, error: a.error };
  let b = resolve(right, ctx);
  if ('error' in b) return { ok: false, error: b.error };
  // The range crosses a year end and the year was only written on one side (or not at all):
  // "Chaitra 30 to Baisakh 2, 2083" starts the year before; "Dec 30 to Jan 2, 2026" likewise;
  // "Chaitra 30 to Baisakh 2" (no year) ends the year after.
  if (b.date < a.date && !leftYearGiven && left.year !== undefined) {
    const earlier = resolve({ ...left, year: left.year - 1 }, ctx);
    if ('date' in earlier) a = earlier;
  } else if (b.date < a.date && !rightYearGiven) {
    const base = right.year ?? (right.calendar === 'BS' ? bsYearFor(ctx.defaultYear, right.month!, right.day) : ctx.defaultYear);
    const later = resolve({ ...right, year: base + 1 }, ctx);
    if ('date' in later) b = later;
  }
  return {
    ok: true,
    start: a.date,
    end: b.date === a.date ? null : b.date,
    calendar: left.calendar!,
    ambiguous: !!(left.ambiguous || right.ambiguous),
  };
}

/** True when `text` reads as a date or range (used to spot the date column). */
export function looksLikeDate(text: string, ctx: DateContext): boolean {
  return /\d/.test(normaliseDateText(text)) && parseHolidayDate(text, ctx).ok;
}

/** Weekday names ("Friday", "शुक्रबार") — a "Day" column, not a holiday name. */
export function isWeekdayName(text: string): boolean {
  return WEEKDAYS.has(normaliseDateText(text));
}
