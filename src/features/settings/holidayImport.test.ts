import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import type { DateContext } from './holidayDates';
import { checkAgainst, parsePastedText, parseTable, type ImportRow } from './holidayImport';

const ctx: DateContext = { defaultYear: 2026, order: 'dmy' };
/** [start, end, name, note] or the row's error, for compact expectations. */
const brief = (rows: ImportRow[]) =>
  rows.map((r) => (r.start ? [r.start, r.end, r.name, r.note] : `${r.source}: ${r.dateError}`));

describe('parseTable — header rows', () => {
  it('reads our template', () => {
    const { rows, layout } = parseTable([
      ['Date', 'End date (optional)', 'Name', 'Note (optional)'],
      ['2026-10-02', '2026-10-06', 'Dashain', 'Office closed'],
      ['2026-11-08', '', 'Laxmi Puja', ''],
    ], ctx);
    expect(brief(rows)).toEqual([
      ['2026-10-02', '2026-10-06', 'Dashain', 'Office closed'],
      ['2026-11-08', null, 'Laxmi Puja', null],
    ]);
    expect(layout).toContain('Date → A “Date”');
  });

  it('reads a typical notice table in any column order, ignoring S.N. and Day', () => {
    const { rows, layout } = parseTable([
      ['Holiday List 2083'],
      ['S.N.', 'Occasion', 'Day', 'Date (BS)', 'Date (AD)', 'Remarks'],
      [1, 'Dashain', 'Friday', 'Asoj 16-20', '', 'Office closed'],
      [2, 'Laxmi Puja', 'Sunday', '2083/07/22', '2026-11-08', ''],
    ], ctx);
    expect(brief(rows)).toEqual([
      ['2026-10-02', '2026-10-06', 'Dashain', 'Office closed'],
      ['2026-11-08', null, 'Laxmi Puja', null],
    ]);
    expect(layout).toContain('Date → E “Date (AD)”');
    expect(layout).toContain('Date (if blank) → D “Date (BS)”');
    expect(layout).toContain('Ignored: S.N., Day');
  });

  it('reads Nepali headers and dates', () => {
    const { rows } = parseTable([
      ['क्र.स.', 'बिदाको विवरण', 'मिति', 'कैफियत'],
      ['१', 'दशैं', 'असोज १६ देखि २० सम्म', ''],
      ['२', 'तिहार', '२०८३/०७/२२', 'लक्ष्मी पूजा'],
    ], ctx);
    expect(brief(rows)).toEqual([
      ['2026-10-02', '2026-10-06', 'दशैं', null],
      ['2026-11-08', null, 'तिहार', 'लक्ष्मी पूजा'],
    ]);
  });

  it('reads From / To columns', () => {
    const { rows } = parseTable([
      ['Holiday', 'From', 'To'],
      ['Dashain', '16 Asoj 2083', '20 Asoj 2083'],
    ], ctx);
    expect(brief(rows)).toEqual([['2026-10-02', '2026-10-06', 'Dashain', null]]);
  });
});

describe('parseTable — no header', () => {
  it('guesses the date and name columns, skipping S.N. and weekday columns', () => {
    const { rows, layout } = parseTable([
      [1, 'Friday', 'Dashain', '2083-06-16 to 2083-06-20'],
      [2, 'Sunday', 'Laxmi Puja', '2083-07-22'],
      [3, 'Friday', 'Christmas', '25 Dec 2026'],
    ], ctx);
    expect(brief(rows)).toEqual([
      ['2026-10-02', '2026-10-06', 'Dashain', null],
      ['2026-11-08', null, 'Laxmi Puja', null],
      ['2026-12-25', null, 'Christmas', null],
    ]);
    expect(layout).toMatch(/Date → D, Holiday → C\..*guessed/);
  });

  it('treats a second date column that repeats the first (BS beside AD) as the same day', () => {
    const { rows } = parseTable([
      ['Dashain', '2083-06-16', '2026-10-02'],
      ['Laxmi Puja', '2083-07-22', '2026-11-08'],
    ], ctx);
    expect(brief(rows)).toEqual([
      ['2026-10-02', null, 'Dashain', null],
      ['2026-11-08', null, 'Laxmi Puja', null],
    ]);
  });

  it('falls back to reading rows as lines when there are no clear columns', () => {
    const { rows } = parseTable([['Dashain from Asoj 16 to 20'], ['Christmas 25 Dec']], ctx);
    expect(brief(rows)).toEqual([
      ['2026-10-02', '2026-10-06', 'Dashain from', null],
      ['2026-12-25', null, 'Christmas', null],
    ]);
  });
});

describe('parsePastedText — typed lists', () => {
  it('finds the date anywhere in the line', () => {
    const { rows } = parsePastedText([
      'Holidays for 2083',
      '1. Dashain: Asoj 16-20 (Office closed)',
      '2026-11-08, Laxmi Puja, Office closed',
      '• Christmas – 25 Dec 2026',
      'Teej 2083 Bhadra 30',
      '',
      'Team outing next month',
    ].join('\n'), ctx);
    // Line 1 is a title (it reads like a header), so it's skipped rather than flagged.
    expect(brief(rows)).toEqual([
      ['2026-10-02', '2026-10-06', 'Dashain', 'Office closed'],
      ['2026-11-08', null, 'Laxmi Puja', 'Office closed'],
      ['2026-12-25', null, 'Christmas', null],
      ['2026-09-15', null, 'Teej', null],
      'Line 7: No date found in this line',
    ]);
  });

  it('skips a header line', () => {
    expect(parsePastedText('Date, Holiday\n2026-12-25, Christmas', ctx).rows).toHaveLength(1);
  });

  it('reads cells copied from a spreadsheet as a table', () => {
    const { rows } = parsePastedText('S.N.\tHoliday\tDate\n1\tDashain\tAsoj 16-20\n2\tChristmas\t25/12/2026', ctx);
    expect(brief(rows)).toEqual([
      ['2026-10-02', '2026-10-06', 'Dashain', null],
      ['2026-12-25', null, 'Christmas', null],
    ]);
  });

  it('marks dates that could swap day and month', () => {
    const [row] = parsePastedText('02/10/2026 Dashain', ctx).rows;
    expect(row.ambiguous).toBe(true);
    expect(row.start).toBe('2026-10-02');
    expect(parsePastedText('02/10/2026 Dashain', { ...ctx, order: 'mdy' }).rows[0].start).toBe('2026-02-10');
  });
});

describe('checkAgainst', () => {
  it('flags own problems, saved holidays and days used twice', () => {
    const { rows } = parsePastedText(
      ['Dashain 2026-10-02 to 2026-10-06', 'Picnic 2026-10-05', 'Christmas 2026-12-25', '2026-12-26', 'Long 2026-10-01 to 2026-11-15'].join('\n'),
      ctx,
    );
    expect(checkAgainst(rows, new Map([['2026-12-25', 'Christmas Day']])).map((r) => r.errors)).toEqual([
      [],
      ['2026-10-05 is also in Line 1 (Dashain)'],
      ['2026-12-25 is already a holiday (Christmas Day)'],
      ['Name is missing'],
      ['A range can be at most 31 days'],
    ]);
  });
});

describe('reading real files with xlsx', () => {
  // Same read options as useBulkHolidays.readFile.
  const readBack = (data: ArrayBuffer | string, type: 'array' | 'string') => {
    const book = XLSX.read(data, { type });
    return parseTable(XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[book.SheetNames[0]], { header: 1, raw: true, defval: '' }), ctx);
  };

  it('reads text dates and real Excel date cells, and S.N. numbers are not dates', () => {
    const sheet = XLSX.utils.aoa_to_sheet([
      ['S.N.', 'Date', 'End date', 'Holiday'],
      [1, '2026-10-02', '2026-10-06', 'Dashain'],
      [2, new Date(2026, 10, 8), '', 'Laxmi Puja'],
      [3, new Date(2026, 11, 31), new Date(2027, 0, 1), 'New Year'],
    ], { cellDates: true });
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Holidays');
    expect(brief(readBack(XLSX.write(book, { type: 'array', bookType: 'xlsx' }), 'array').rows)).toEqual([
      ['2026-10-02', '2026-10-06', 'Dashain', null],
      ['2026-11-08', null, 'Laxmi Puja', null],
      ['2026-12-31', '2027-01-01', 'New Year', null],
    ]);
  });

  it('reads a CSV', () => {
    const { rows } = readBack('Holiday,Date,Remarks\nDashain,Asoj 16-20,\nLaxmi Puja,2026-11-08,Closed\n', 'string');
    expect(brief(rows)).toEqual([
      ['2026-10-02', '2026-10-06', 'Dashain', null],
      ['2026-11-08', null, 'Laxmi Puja', 'Closed'],
    ]);
  });
});
