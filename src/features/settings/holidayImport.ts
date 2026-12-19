// Bulk add for Settings → Holidays: turns whatever the admin uploads or pastes into
// preview rows. Nothing here talks to the server; the preview is the safety net.
//
// Tables (Excel/CSV, or cells pasted from a spreadsheet): columns are found by their
// header (Date / From / मिति, To / End, Holiday / Name / विवरण, Remarks / Note …, in any
// order), or by their content when there is no header. S.N. and Day columns are ignored.
// Lists (typed or pasted text): one holiday per line, the date anywhere in the line:
//   "Dashain: Asoj 16-20", "2026-11-08, Laxmi Puja, Office closed", "1. Christmas – 25 Dec".
// Dates may be English (AD) or Nepali (BS); see holidayDates.ts.

import { isWeekdayName, looksLikeDate, parseHolidayDate, type Calendar, type DateContext } from './holidayDates';

export const MAX_RANGE_DAYS = 31;
export const MAX_BULK_ROWS = 100;

export interface ImportRow {
  /** Where it came from, for messages: "Row 3" or "Line 2". */
  source: string;
  name: string;
  /** AD YYYY-MM-DD, or null when the date couldn't be read. */
  start: string | null;
  /** Last day for a range, else null. */
  end: string | null;
  note: string | null;
  /** The date as written, e.g. "16 Asoj 2083". */
  dateText: string;
  /** Calendar it was written in; null when unread or edited by hand. */
  calendar: Calendar | null;
  /** Day and month could swap (02/10/2026) and were read using the chosen order. */
  ambiguous: boolean;
  /** Why the date couldn't be read; null once it has a start date. */
  dateError: string | null;
}

export interface ParseResult {
  rows: ImportRow[];
  /** How the input was read, shown above the preview so a wrong guess is visible. */
  layout: string;
}

export type CheckedRow = ImportRow & { errors: string[] };

const DAY_MS = 86_400_000;
const EXCEL_EPOCH_MS = Date.UTC(1899, 11, 30);
// Excel serials for 2000-01-01 … 2099-12-31: a plain number outside this is not a date (e.g. an S.N.).
const SERIAL_MIN = 36526;
const SERIAL_MAX = 73050;

/** Days from `from` to `to`, inclusive. */
export function daysInclusive(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS) + 1;
}

/** Every date from `from` to `to`, inclusive (YYYY-MM-DD). */
export function eachDate(from: string, to: string): string[] {
  const out: string[] = [];
  for (let t = Date.parse(`${from}T00:00:00Z`), end = Date.parse(`${to}T00:00:00Z`); t <= end; t += DAY_MS) {
    out.push(new Date(t).toISOString().slice(0, 10));
  }
  return out;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function text(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\s+/g, ' ').trim();
}

/** A real Excel date cell (serial number or Date) as YYYY-MM-DD, else null. */
function cellDate(value: unknown): string | null {
  if (value instanceof Date) {
    return isNaN(value.getTime()) ? null : `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
  }
  if (typeof value === 'number' && value >= SERIAL_MIN && value <= SERIAL_MAX) {
    return new Date(EXCEL_EPOCH_MS + Math.floor(value) * DAY_MS).toISOString().slice(0, 10);
  }
  return null;
}

/** Reads a date cell or text into the date fields of a row. */
function readDate(value: unknown, ctx: DateContext): Pick<ImportRow, 'start' | 'end' | 'dateText' | 'calendar' | 'ambiguous' | 'dateError'> {
  const fromCell = cellDate(value);
  if (fromCell) return { start: fromCell, end: null, dateText: fromCell, calendar: 'AD', ambiguous: false, dateError: null };
  const raw = text(value);
  const parsed = parseHolidayDate(raw, ctx);
  return parsed.ok
    ? { start: parsed.start, end: parsed.end, dateText: raw, calendar: parsed.calendar, ambiguous: parsed.ambiguous, dateError: null }
    : { start: null, end: null, dateText: raw, calendar: null, ambiguous: false, dateError: parsed.error };
}

function isDateCell(value: unknown, ctx: DateContext): boolean {
  return cellDate(value) !== null || (typeof value === 'string' && looksLikeDate(value, ctx));
}

// ── Tables ──────────────────────────────────────────────────────────────────

type Role = 'start' | 'startBs' | 'end' | 'name' | 'note' | 'ignore';

/** What a header cell names, or null if it isn't a known header. */
function headerRole(header: string): Role | null {
  const h = header.toLowerCase().replace(/\s+/g, ' ').trim();
  if (!h) return null;
  if (/^(s\.? ?n\.?|s\.? ?no\.?|sl\.? ?no\.?|no\.?|#|sr\.? ?no\.?|क्र\.? ?स\.?|क्रम ?संख्या|क्र\.? ?सं\.?)$/.test(h)) return 'ignore';
  if (/^(day|days|weekday|बार|दिन|no\.? of days|number of days|total days|total)$/.test(h)) return 'ignore';
  if (/\b(to|end|ends|till|until)\b|सम्म|अन्तिम/.test(h)) return 'end';
  if (/nepali|\bbs\b|b\.s|वि\.? ?सं|नेपाली/.test(h)) return 'startBs';
  if (/date|\bfrom\b|start|मिति|गते|तिथि/.test(h)) return 'start';
  if (/holiday|name|occasion|festival|event|title|particular|बिदा|पर्व|चाड|विवरण|नाम|description/.test(h)) return 'name';
  if (/note|remark|comment|कैफियत|detail|reason|टिप्पणी/.test(h)) return 'note';
  return null;
}

const COLUMN_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const letter = (i: number) => COLUMN_LETTERS[i] ?? `#${i + 1}`;

interface Columns {
  start: number;
  /** Second date column used when the first is empty (e.g. BS date when AD is blank). */
  fallback?: number;
  end?: number;
  name: number;
  note?: number;
}

/** Columns from a header row, or null when it doesn't name both a date and a holiday column. */
function columnsFromHeader(header: unknown[]): { columns: Columns; ignored: string[] } | null {
  const roles = header.map((h) => headerRole(text(h)));
  const first = (role: Role) => {
    const i = roles.indexOf(role);
    return i === -1 ? undefined : i;
  };
  const adStart = first('start');
  const bsStart = first('startBs');
  const start = adStart ?? bsStart;
  // A lone "Description" column is the name; with a separate name column it's the note.
  const name = first('name');
  if (start === undefined || name === undefined) return null;
  const used = new Set([start, name]);
  const columns: Columns = { start, name };
  if (adStart !== undefined && bsStart !== undefined) columns.fallback = bsStart;
  if (first('end') !== undefined) columns.end = first('end');
  const note = first('note') ?? roles.findIndex((r, i) => r === 'name' && i !== name);
  if (note !== undefined && note !== -1) columns.note = note;
  for (const i of [columns.fallback, columns.end, columns.note]) if (i !== undefined) used.add(i);
  const ignored = header.map(text).filter((h, i) => h && !used.has(i));
  return { columns, ignored };
}

/** Columns guessed from the data: the date-filled column, and the wordiest text column for the name. */
function columnsFromContent(rows: unknown[][], ctx: DateContext): Columns | null {
  const width = Math.max(...rows.map((r) => r.length));
  const stats = Array.from({ length: width }, (_, c) => {
    const cells = rows.map((r) => r[c]).filter((v) => text(v) !== '');
    const dates = cells.filter((v) => isDateCell(v, ctx)).length;
    const words = cells.filter((v) => /[a-z\u0900-\u097f]/i.test(text(v)) && !isDateCell(v, ctx) && !isWeekdayName(text(v)));
    return {
      filled: cells.length,
      dateRate: cells.length ? dates / cells.length : 0,
      textRate: cells.length ? words.length / cells.length : 0,
      avgLength: words.length ? words.reduce<number>((n, v) => n + text(v).length, 0) / words.length : 0,
    };
  });
  const dateCols = stats.map((s, c) => ({ ...s, c })).filter((s) => s.filled && s.dateRate >= 0.6);
  const nameCol = stats
    .map((s, c) => ({ ...s, c }))
    .filter((s) => s.filled && s.textRate >= 0.6 && !dateCols.some((d) => d.c === s.c))
    .sort((a, b) => b.avgLength - a.avgLength)[0];
  if (!dateCols.length || !nameCol) return null;

  const columns: Columns = { start: dateCols[0].c, name: nameCol.c };
  const second = dateCols[1];
  if (second) {
    // Two date columns: the same day in both calendars (AD | BS), or a start and an end.
    const same = rows.filter((r) => {
      const a = readDate(r[columns.start], ctx).start;
      return a !== null && a === readDate(r[second.c], ctx).start;
    }).length;
    if (same >= rows.filter((r) => text(r[columns.start])).length * 0.8) columns.fallback = second.c;
    else columns.end = second.c;
  }
  return columns;
}

function describe(columns: Columns, header: unknown[] | null, ignored: string[]): string {
  const label = (i: number) => `${letter(i)}${header && text(header[i]) ? ` “${text(header[i])}”` : ''}`;
  const parts = [`Date → ${label(columns.start)}`];
  if (columns.fallback !== undefined) parts.push(`Date (if blank) → ${label(columns.fallback)}`);
  if (columns.end !== undefined) parts.push(`End date → ${label(columns.end)}`);
  parts.push(`Holiday → ${label(columns.name)}`);
  if (columns.note !== undefined) parts.push(`Note → ${label(columns.note)}`);
  return `Columns used: ${parts.join(', ')}.${ignored.length ? ` Ignored: ${ignored.join(', ')}.` : ''}`;
}

/** A table of raw cells (`sheet_to_json(ws, { header: 1, raw: true })`, or tab-separated paste). */
export function parseTable(cells: unknown[][], ctx: DateContext, sourceLabel = 'Row'): ParseResult {
  const rows = cells
    .map((r, i) => ({ cells: r, source: `${sourceLabel} ${i + 1}` }))
    .filter((r) => r.cells.some((v) => text(v) !== ''));
  if (!rows.length) return { rows: [], layout: '' };

  // A header is one of the first few rows that names columns and holds no dates.
  let header: { at: number; columns: Columns; ignored: string[] } | null = null;
  for (let at = 0; at < Math.min(5, rows.length) && !header; at++) {
    if (rows[at].cells.some((v) => isDateCell(v, ctx))) continue;
    const found = columnsFromHeader(rows[at].cells);
    if (found) header = { at, ...found };
  }

  const data = header ? rows.slice(header.at + 1) : rows;
  const columns = header?.columns ?? columnsFromContent(data.map((r) => r.cells), ctx);
  if (!columns) {
    // No recognisable columns (e.g. one column of free text): read every row as a line.
    return parseLines(data.map((r) => r.cells.map(text).filter(Boolean).join(' ')), ctx, data.map((r) => r.source));
  }

  const out: ImportRow[] = [];
  for (const { cells: r, source } of data) {
    const primary = r[columns.start];
    const dateCell = text(primary) === '' && columns.fallback !== undefined ? r[columns.fallback] : primary;
    const name = text(r[columns.name]);
    if (!name && text(dateCell) === '') continue;
    const date = readDate(dateCell, ctx);
    const endCell = columns.end !== undefined ? r[columns.end] : undefined;
    if (date.start && !date.end && text(endCell) !== '') {
      const end = readDate(endCell, ctx);
      if (end.start) date.end = end.start === date.start ? null : end.start;
      else date.dateError = `End date: ${end.dateError}`;
    }
    out.push({ source, name, note: columns.note !== undefined ? text(r[columns.note]) || null : null, ...date });
  }
  const layout = header
    ? describe(columns, rows[header.at].cells, header.ignored)
    : `${describe(columns, null, [])} (no header row, so columns were guessed from their contents)`;
  return { rows: out, layout };
}

// ── Lists ───────────────────────────────────────────────────────────────────

const EDGE = /^[\s,:;|\-–—.]+|[\s,:;|\-–—]+$/g;
const LIST_MARKER = /^\s*(?:[-*•●▪◦]|\(?[\d०-९]{1,3}[.)])\s+/;

/** Name and optional note from the words around the date: "Laxmi Puja, Office closed", "Dashain (Office closed)". */
function nameAndNote(before: string, after: string): { name: string; note: string | null } {
  const parts = [before, after].map((p) => p.replace(EDGE, '').trim()).filter(Boolean);
  let [name = '', note = ''] = parts.length === 2 ? parts : [parts[0] ?? '', ''];
  if (!note) {
    const paren = name.match(/^(.*?)\s*\((.+)\)\s*$/);
    const split = name.match(/^(.*?)\s*[,;|]\s*(.+)$/);
    if (paren) [name, note] = [paren[1], paren[2]];
    else if (split) [name, note] = [split[1], split[2]];
  }
  note = note.replace(/^\((.*)\)$/, '$1').replace(EDGE, '').trim();
  return { name: name.replace(EDGE, '').trim(), note: note || null };
}

/** One line of a typed list: finds the longest stretch of words that reads as a date or range. */
function parseLine(line: string, source: string, ctx: DateContext): ImportRow | null {
  const cleaned = line.replace(LIST_MARKER, '').trim();
  if (!cleaned) return null;
  const tokens = cleaned.split(/\s+/);

  let best: { i: number; j: number } | null = null;
  for (let i = 0; i < tokens.length; i++) {
    for (let j = Math.min(tokens.length, i + 12); j > i; j--) {
      if (best && j - i <= best.j - best.i) break;
      const span = tokens.slice(i, j).join(' ').replace(EDGE, '');
      if (span && looksLikeDate(span, ctx)) {
        best = { i, j };
        break;
      }
    }
  }

  if (!best) {
    // A header line ("Date, Holiday") is skipped; anything else is shown with the reason.
    if (cleaned.split(/[,\t|]/).every((part) => headerRole(part) !== null)) return null;
    return { source, name: cleaned, note: null, start: null, end: null, dateText: '', calendar: null, ambiguous: false, dateError: 'No date found in this line' };
  }

  const dateText = tokens.slice(best.i, best.j).join(' ').replace(EDGE, '');
  const { name, note } = nameAndNote(tokens.slice(0, best.i).join(' '), tokens.slice(best.j).join(' '));
  return { source, name, note, ...readDate(dateText, ctx) };
}

function parseLines(lines: string[], ctx: DateContext, sources?: string[]): ParseResult {
  const rows = lines.flatMap((line, i) => parseLine(line, sources?.[i] ?? `Line ${i + 1}`, ctx) ?? []);
  return { rows, layout: 'Read as a list: one holiday per line, with the date anywhere in the line.' };
}

/** Pasted text: cells copied from a spreadsheet (tab-separated) are read as a table, anything else as a list. */
export function parsePastedText(input: string, ctx: DateContext): ParseResult {
  const lines = input.split(/\r?\n/);
  if (lines.some((l) => l.includes('\t'))) return parseTable(lines.map((l) => l.split('\t')), ctx, 'Line');
  return parseLines(lines, ctx);
}

// ── Checks ──────────────────────────────────────────────────────────────────

/** Problems with the row on its own (before checking other holidays). */
export function rowErrors(row: ImportRow): string[] {
  const errors: string[] = [];
  if (!row.start) errors.push(row.dateError ?? 'Date is missing');
  if (!row.name) errors.push('Name is missing');
  if (row.start && row.end && row.end < row.start) errors.push('End date is before the start date');
  else if (row.start && row.end && daysInclusive(row.start, row.end) > MAX_RANGE_DAYS) errors.push(`A range can be at most ${MAX_RANGE_DAYS} days`);
  return errors;
}

/** Days a row covers; empty when it has problems of its own. */
export function rowDates(row: ImportRow): string[] {
  if (!row.start || rowErrors(row).length) return [];
  return row.end ? eachDate(row.start, row.end) : [row.start];
}

/**
 * Every row with its problems, including days that are already holidays
 * (`existing`: date → name) or already used by an earlier row.
 */
export function checkAgainst(rows: ImportRow[], existing: ReadonlyMap<string, string>): CheckedRow[] {
  const taken = new Map<string, string>();
  return rows.map((row) => {
    const errors = rowErrors(row);
    const dates = rowDates(row);
    const clash = dates.find((d) => existing.has(d));
    const twice = dates.find((d) => taken.has(d));
    if (clash) errors.push(`${clash} is already a holiday (${existing.get(clash)})`);
    else if (twice) errors.push(`${twice} is also in ${taken.get(twice)}`);
    if (!errors.length) for (const d of dates) taken.set(d, `${row.source} (${row.name})`);
    return { ...row, errors };
  });
}
