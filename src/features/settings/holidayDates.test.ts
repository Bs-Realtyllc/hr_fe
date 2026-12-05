import { describe, expect, it } from 'vitest';
import { adToBsLabel, bsToAd, bsYearsOf, formatBsRange, parseHolidayDate, type DateContext } from './holidayDates';

const ctx: DateContext = { defaultYear: 2026, order: 'dmy' };
const read = (text: string, c: DateContext = ctx) => {
  const r = parseHolidayDate(text, c);
  return r.ok ? [r.start, r.end, r.calendar, ...(r.ambiguous ? ['ambiguous'] : [])] : r.error;
};

describe('parseHolidayDate — English (AD)', () => {
  it.each([
    ['2026-10-02', ['2026-10-02', null, 'AD']],
    ['2026/10/2', ['2026-10-02', null, 'AD']],
    ['2 Oct 2026', ['2026-10-02', null, 'AD']],
    ['October 2nd, 2026', ['2026-10-02', null, 'AD']],
    ['Friday, 2 October 2026', ['2026-10-02', null, 'AD']],
    ['Oct 2', ['2026-10-02', null, 'AD']],
    ['25/12/2026', ['2026-12-25', null, 'AD']],
    ['12/25/2026', ['2026-12-25', null, 'AD']],
    ['2026-10-02 A.D.', ['2026-10-02', null, 'AD']],
  ])('%s', (text, expected) => expect(read(text)).toEqual(expected));

  it('uses the chosen order for dates that could swap, and says so', () => {
    expect(read('02/10/2026')).toEqual(['2026-10-02', null, 'AD', 'ambiguous']);
    expect(read('02/10/2026', { ...ctx, order: 'mdy' })).toEqual(['2026-02-10', null, 'AD', 'ambiguous']);
    expect(read('05/05/2026')).toEqual(['2026-05-05', null, 'AD']);
  });

  it('rejects impossible dates and non-dates', () => {
    expect(read('2026-02-30')).toMatch(/isn't a date we can read|isn't a valid date/);
    expect(read('next friday')).toMatch(/isn't a date we can read/);
    expect(read('Dashain')).toMatch(/isn't a date we can read/);
    expect(read('')).toBe('Date is missing');
  });
});

describe('parseHolidayDate — Nepali (BS)', () => {
  it.each([
    ['2083-06-16', ['2026-10-02', null, 'BS']],
    ['2083/6/16', ['2026-10-02', null, 'BS']],
    ['16 Asoj 2083', ['2026-10-02', null, 'BS']],
    ['Ashwin 16, 2083 B.S.', ['2026-10-02', null, 'BS']],
    ['Asoj 16', ['2026-10-02', null, 'BS']],
    ['२०८३/०६/१६', ['2026-10-02', null, 'BS']],
    ['असोज १६ गते', ['2026-10-02', null, 'BS']],
    ['वि.सं. २०८३ असोज १६', ['2026-10-02', null, 'BS']],
  ])('%s', (text, expected) => expect(read(text)).toEqual(expected));

  it('picks the BS year that falls in the default AD year when none is written', () => {
    // Magh is Jan–Feb: Magh of BS 2082 falls in AD 2026.
    expect(read('Magh 1')).toEqual(['2026-01-15', null, 'BS']);
  });

  it('rejects days a Nepali month does not have', () => {
    expect(read('32 Asoj 2083')).toMatch(/isn't a valid Nepali date/);
    expect(read('Asoj 16, 2026')).toMatch(/English year but the month is Nepali/);
  });
});

describe('parseHolidayDate — ranges', () => {
  it.each([
    ['2026-10-02 to 2026-10-06', ['2026-10-02', '2026-10-06', 'AD']],
    ['2026-10-02 – 2026-10-06', ['2026-10-02', '2026-10-06', 'AD']],
    ['Oct 2 to 6', ['2026-10-02', '2026-10-06', 'AD']],
    ['Oct 2-6, 2026', ['2026-10-02', '2026-10-06', 'AD']],
    ['16-20 Asoj 2083', ['2026-10-02', '2026-10-06', 'BS']],
    ['Asoj 16 till 20', ['2026-10-02', '2026-10-06', 'BS']],
    ['असोज १६ देखि २० सम्म', ['2026-10-02', '2026-10-06', 'BS']],
    ['Asoj 30 to Kartik 2, 2083', ['2026-10-16', '2026-10-19', 'BS']],
    ['Dec 31 to Jan 1, 2027', ['2026-12-31', '2027-01-01', 'AD']],
    ['Dec 31 to Jan 1', ['2026-12-31', '2027-01-01', 'AD']],
  ])('%s', (text, expected) => expect(read(text)).toEqual(expected));
});

describe('conversions', () => {
  it('round-trips BS and AD', () => {
    expect(bsToAd(2083, 6, 16)).toBe('2026-10-02');
    expect(bsToAd(2083, 6, 32)).toBeNull();
    expect(bsToAd(2095, 1, 1)).toBeNull();
    expect(adToBsLabel('2026-10-02')).toBe('16 Asoj 2083');
  });
});

describe('BS display', () => {
  it('writes ranges as briefly as reads clearly', () => {
    expect(formatBsRange('2026-10-02', null)).toBe('16 Asoj 2083');
    expect(formatBsRange('2026-10-02', '2026-10-06')).toBe('16–20 Asoj 2083');
    expect(formatBsRange('2026-10-16', '2026-10-19')).toBe('30 Asoj – 2 Kartik 2083');
    expect(formatBsRange('2026-04-13', '2026-04-15')).toMatch(/^\d+ Chaitra 2082 – \d+ Baisakh 2083$/);
  });

  it('gives the BS years an AD year overlaps', () => {
    expect(bsYearsOf(2026)).toBe('2082–2083');
  });
});
