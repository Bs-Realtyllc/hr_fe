import { describe, expect, it } from 'vitest';
import NepaliDate from 'nepali-date-converter';
import { fiscalYear, presetLabel, presetRange, rangeDays, rangeError, rangeLabel } from './dateRange';

const today = new Date(2026, 11, 4); // 4 Dec 2026

describe('presetRange', () => {
  it('this month', () => expect(presetRange('this-month', today)).toEqual({ from: '2026-12-01', to: '2026-12-31' }));
  it('last month', () => expect(presetRange('last-month', today)).toEqual({ from: '2026-11-01', to: '2026-11-30' }));
  it('last month across a year boundary', () =>
    expect(presetRange('last-month', new Date(2027, 0, 10))).toEqual({ from: '2026-12-01', to: '2026-12-31' }));
  it('this quarter', () => expect(presetRange('this-quarter', today)).toEqual({ from: '2026-10-01', to: '2026-12-31' }));
  it('this year', () => expect(presetRange('this-year', today)).toEqual({ from: '2026-01-01', to: '2026-12-31' }));
  it('last 12 months includes the current month', () =>
    expect(presetRange('last-12-months', today)).toEqual({ from: '2026-01-01', to: '2026-12-31' }));
});

describe('rangeError', () => {
  it('accepts a normal range', () => expect(rangeError({ from: '2026-10-01', to: '2026-12-31' })).toBeNull());
  it('accepts a single day', () => expect(rangeError({ from: '2026-12-01', to: '2026-12-01' })).toBeNull());
  it('rejects an empty date', () => expect(rangeError({ from: '', to: '2026-12-31' })).toMatch(/both/));
  it('rejects an inverted range', () => expect(rangeError({ from: '2026-12-31', to: '2026-12-01' })).toMatch(/after/));
  it('rejects more than two years', () => {
    expect(rangeDays({ from: '2024-01-01', to: '2025-12-31' })).toBe(731);
    expect(rangeError({ from: '2024-01-01', to: '2025-12-31' })).toBeNull();
    expect(rangeError({ from: '2024-01-01', to: '2026-01-01' })).toMatch(/two years/);
  });
  it('honours a smaller per-report limit', () => {
    expect(rangeError({ from: '2026-10-03', to: '2026-12-03' }, 62)).toBeNull(); // 62 days
    expect(rangeError({ from: '2026-10-02', to: '2026-12-03' }, 62)).toBe('Pick a range of 62 days or less.');
  });
});

describe('rangeLabel', () => {
  it('shows the year once within a year', () =>
    expect(rangeLabel({ from: '2026-10-01', to: '2026-12-31' })).toBe('1 Oct – 31 Dec 2026'));
  it('shows both years across years', () =>
    expect(rangeLabel({ from: '2025-12-01', to: '2026-01-31' })).toBe('1 Dec 2025 – 31 Jan 2026'));
});

describe('fiscal year (1 Shrawan – end of Asar)', () => {
  it('Mangsir 2083 is in FY 2083/84', () => {
    const fy = fiscalYear(today);
    expect(fy.label).toBe('FY 2083/84');
    expect(fy.startYear).toBe(2083);
  });
  it('starts on 1 Shrawan and ends the day before the next 1 Shrawan', () => {
    const fy = fiscalYear(today);
    expect(new NepaliDate(new Date(`${fy.from}T00:00:00`)).format('D MMMM YYYY', 'en')).toBe('1 Shrawan 2083');
    const end = new NepaliDate(new Date(`${fy.to}T00:00:00`));
    expect(end.format('MMMM YYYY', 'en')).toBe('Asar 2084');
    const after = new Date(`${fy.to}T00:00:00`);
    after.setDate(after.getDate() + 1);
    expect(new NepaliDate(after).format('D MMMM YYYY', 'en')).toBe('1 Shrawan 2084');
  });
  it('Asar (before Shrawan) still belongs to the previous fiscal year', () => {
    const asar = new NepaliDate(2083, 2, 10).toJsDate(); // 10 Asar 2083
    expect(fiscalYear(asar).label).toBe('FY 2082/83');
  });
  it('last fiscal year and its preset', () => {
    expect(fiscalYear(today, -1).label).toBe('FY 2082/83');
    expect(presetRange('last-fiscal-year', today)).toEqual({ from: fiscalYear(today, -1).from, to: fiscalYear(today, -1).to });
    expect(presetLabel('this-fiscal-year', today)).toBe('This fiscal year (FY 2083/84)');
  });
});
