// Month grids for the date picker, in English (AD) or Nepali (BS) months.
// Every cell carries its AD date (what gets saved) plus the day in the other
// calendar, so either view shows both.

import { adToBs, bsToAd } from './holidayDates';

export type PickerMode = 'BS' | 'AD';

export interface MonthRef {
  year: number;
  /** 1–12 (Baisakh = 1 in BS, January = 1 in AD). */
  month: number;
}

export interface DayCell {
  /** AD YYYY-MM-DD. */
  iso: string;
  /** Day number in the shown calendar. */
  day: number;
  /** Same day in the other calendar: "17", or with the month on its 1st / the grid's first day ("1 Oct", "1 Kartik"). */
  other: string;
  /** 0 = Sunday … 6 = Saturday. */
  weekday: number;
}

export const BS_MONTHS = ['Baisakh', 'Jestha', 'Asar', 'Shrawan', 'Bhadra', 'Asoj', 'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra'];
export const AD_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const AD_MONTHS_SHORT = AD_MONTHS.map((m) => m.slice(0, 3));

/** BS years the converter supports. */
export const BS_YEAR_RANGE = { min: 2000, max: 2090 } as const;

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function weekdayOf(iso: string): number {
  return new Date(`${iso}T00:00:00Z`).getUTCDay();
}

/** Days in a Nepali month (29–32, it changes every year); 0 outside the supported years. */
export function bsMonthLength(year: number, month: number): number {
  for (let d = 32; d >= 29; d--) if (bsToAd(year, month, d)) return d;
  return 0;
}

function adMonthLength(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** The month (in `mode`) that contains AD date `iso`. */
export function monthOf(iso: string, mode: PickerMode): MonthRef {
  if (mode === 'AD') return { year: Number(iso.slice(0, 4)), month: Number(iso.slice(5, 7)) };
  const bs = adToBs(iso);
  return bs ? { year: bs.year, month: bs.month } : { year: BS_YEAR_RANGE.max, month: 12 };
}

/** The month before (-1) or after (+1). */
export function shiftMonth(ref: MonthRef, by: number): MonthRef {
  const index = ref.year * 12 + (ref.month - 1) + by;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** Every day of the month, in order. Empty outside the supported BS years. */
export function monthDays(ref: MonthRef, mode: PickerMode): DayCell[] {
  const cells: DayCell[] = [];
  if (mode === 'BS') {
    const length = bsMonthLength(ref.year, ref.month);
    for (let day = 1; day <= length; day++) {
      const iso = bsToAd(ref.year, ref.month, day)!;
      const adDay = Number(iso.slice(8, 10));
      const other = adDay === 1 || day === 1 ? `${adDay} ${AD_MONTHS_SHORT[Number(iso.slice(5, 7)) - 1]}` : String(adDay);
      cells.push({ iso, day, other, weekday: weekdayOf(iso) });
    }
    return cells;
  }
  for (let day = 1; day <= adMonthLength(ref.year, ref.month); day++) {
    const iso = `${ref.year}-${pad(ref.month)}-${pad(day)}`;
    const bs = adToBs(iso);
    const other = !bs ? '' : bs.day === 1 || day === 1 ? `${bs.day} ${bs.monthName}` : String(bs.day);
    cells.push({ iso, day, other, weekday: weekdayOf(iso) });
  }
  return cells;
}

/** Title for the month: "Asoj 2083" / "October 2026". */
export function monthTitle(ref: MonthRef, mode: PickerMode): string {
  return `${(mode === 'BS' ? BS_MONTHS : AD_MONTHS)[ref.month - 1]} ${ref.year}`;
}

/** What the other calendar calls this month: "Sep–Oct 2026" for Asoj 2083, "Asoj–Kartik 2083" for October 2026. */
export function otherCalendarSpan(days: DayCell[], mode: PickerMode): string {
  if (!days.length) return '';
  const first = days[0].iso;
  const last = days[days.length - 1].iso;
  if (mode === 'BS') {
    const [fy, fm] = [Number(first.slice(0, 4)), Number(first.slice(5, 7))];
    const [ly, lm] = [Number(last.slice(0, 4)), Number(last.slice(5, 7))];
    return fy === ly ? `${AD_MONTHS_SHORT[fm - 1]}–${AD_MONTHS_SHORT[lm - 1]} ${ly}` : `${AD_MONTHS_SHORT[fm - 1]} ${fy} – ${AD_MONTHS_SHORT[lm - 1]} ${ly}`;
  }
  const a = adToBs(first);
  const b = adToBs(last);
  if (!a || !b) return '';
  return a.year === b.year ? `${a.monthName}–${b.monthName} ${b.year}` : `${a.monthName} ${a.year} – ${b.monthName} ${b.year}`;
}
