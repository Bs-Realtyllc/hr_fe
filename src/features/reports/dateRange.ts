// Date ranges for reports that take a from–to period. Dates are local
// 'YYYY-MM-DD' strings; the backend caps a range at MAX_RANGE_DAYS.
import NepaliDate from 'nepali-date-converter';

export const MAX_RANGE_DAYS = 731;

export type RangePreset =
  | 'this-month' | 'last-month' | 'this-quarter' | 'this-year' | 'last-12-months'
  | 'this-fiscal-year' | 'last-fiscal-year' | 'custom';

export interface DateRange {
  from: string;
  to: string;
}

export interface DateRangeValue extends DateRange {
  preset: RangePreset;
}

export const PRESET_LABELS: Record<RangePreset, string> = {
  'this-month': 'This month',
  'last-month': 'Last month',
  'this-quarter': 'This quarter',
  'this-year': 'This year',
  'last-12-months': 'Last 12 months',
  'this-fiscal-year': 'This fiscal year',
  'last-fiscal-year': 'Last fiscal year',
  custom: 'Custom',
};

/** Shrawan is the 4th Nepali month (0-based index 3); the fiscal year starts on its 1st. */
const SHRAWAN = 3;

/**
 * Nepal's fiscal year (1 Shrawan – last day of Asar) containing `today`,
 * or the one before it with `offset = -1`. `startYear` is the BS year it starts in.
 */
export function fiscalYear(today = new Date(), offset = 0): DateRange & { startYear: number; label: string } {
  const bs = new NepaliDate(today);
  const startYear = (bs.getMonth() >= SHRAWAN ? bs.getYear() : bs.getYear() - 1) + offset;
  const from = new NepaliDate(startYear, SHRAWAN, 1).toJsDate();
  const nextFrom = new NepaliDate(startYear + 1, SHRAWAN, 1).toJsDate();
  const to = new Date(nextFrom.getFullYear(), nextFrom.getMonth(), nextFrom.getDate() - 1);
  return {
    from: isoDate(from),
    to: isoDate(to),
    startYear,
    label: `FY ${startYear}/${String((startYear + 1) % 100).padStart(2, '0')}`,
  };
}

/** Preset name for the select; fiscal-year presets name the year, e.g. 'This fiscal year (FY 2083/84)'. */
export function presetLabel(preset: RangePreset, today = new Date()): string {
  if (preset === 'this-fiscal-year') return `${PRESET_LABELS[preset]} (${fiscalYear(today).label})`;
  if (preset === 'last-fiscal-year') return `${PRESET_LABELS[preset]} (${fiscalYear(today, -1).label})`;
  return PRESET_LABELS[preset];
}

export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** The dates a preset stands for, as of `today`. Ranges end on the period's last day; the server stops at yesterday. */
export function presetRange(preset: Exclude<RangePreset, 'custom'>, today = new Date()): DateRange {
  const y = today.getFullYear();
  const m = today.getMonth();
  switch (preset) {
    case 'this-month':
      return { from: isoDate(new Date(y, m, 1)), to: isoDate(new Date(y, m + 1, 0)) };
    case 'last-month':
      return { from: isoDate(new Date(y, m - 1, 1)), to: isoDate(new Date(y, m, 0)) };
    case 'this-quarter': {
      const q = Math.floor(m / 3) * 3;
      return { from: isoDate(new Date(y, q, 1)), to: isoDate(new Date(y, q + 3, 0)) };
    }
    case 'this-year':
      return { from: `${y}-01-01`, to: `${y}-12-31` };
    case 'last-12-months':
      return { from: isoDate(new Date(y, m - 11, 1)), to: isoDate(new Date(y, m + 1, 0)) };
    case 'this-fiscal-year':
    case 'last-fiscal-year': {
      const fy = fiscalYear(today, preset === 'last-fiscal-year' ? -1 : 0);
      return { from: fy.from, to: fy.to };
    }
  }
}

export function defaultRange(preset: Exclude<RangePreset, 'custom'> = 'this-month'): DateRangeValue {
  return { preset, ...presetRange(preset) };
}

export function rangeDays({ from, to }: DateRange): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
}

/** Why a range can't be used, or null when it's fine. `maxDays` defaults to the backend-wide cap. */
export function rangeError(range: DateRange, maxDays = MAX_RANGE_DAYS): string | null {
  if (!range.from || !range.to) return 'Pick both dates.';
  if (range.from > range.to) return 'The start date is after the end date.';
  if (rangeDays(range) > maxDays) {
    return maxDays === MAX_RANGE_DAYS ? 'Pick a range of two years or less.' : `Pick a range of ${maxDays} days or less.`;
  }
  return null;
}

/** '2026-10-01'–'2026-12-31' → '1 Oct – 31 Dec 2026'; adds the first year only when it differs. */
export function rangeLabel({ from, to }: DateRange): string {
  const f = new Date(`${from}T00:00:00`);
  const t = new Date(`${to}T00:00:00`);
  const sameYear = f.getFullYear() === t.getFullYear();
  const fmt = (d: Date, withYear: boolean) =>
    d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}) });
  return `${fmt(f, !sameYear)} – ${fmt(t, true)}`;
}
