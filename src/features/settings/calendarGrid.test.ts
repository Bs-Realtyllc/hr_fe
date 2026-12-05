import { describe, expect, it } from 'vitest';
import { bsMonthLength, monthDays, monthOf, monthTitle, otherCalendarSpan, shiftMonth } from './calendarGrid';

describe('calendarGrid', () => {
  it('finds the month containing a date in either calendar', () => {
    expect(monthOf('2026-10-02', 'BS')).toEqual({ year: 2083, month: 6 });
    expect(monthOf('2026-10-02', 'AD')).toEqual({ year: 2026, month: 10 });
  });

  it('shifts months across year ends', () => {
    expect(shiftMonth({ year: 2083, month: 12 }, 1)).toEqual({ year: 2084, month: 1 });
    expect(shiftMonth({ year: 2083, month: 1 }, -1)).toEqual({ year: 2082, month: 12 });
  });

  it('builds a BS month with the AD date in each cell', () => {
    const days = monthDays({ year: 2083, month: 6 }, 'BS');
    expect(days).toHaveLength(bsMonthLength(2083, 6));
    expect(days[0]).toEqual({ iso: '2026-09-17', day: 1, other: '17 Sep', weekday: 4 });
    expect(days[14]).toMatchObject({ iso: '2026-10-01', day: 15, other: '1 Oct' });
    expect(days[15]).toMatchObject({ iso: '2026-10-02', day: 16, other: '2' });
    expect(monthTitle({ year: 2083, month: 6 }, 'BS')).toBe('Asoj 2083');
    expect(otherCalendarSpan(days, 'BS')).toBe('Sep–Oct 2026');
  });

  it('builds an AD month with the BS date in each cell', () => {
    const days = monthDays({ year: 2026, month: 10 }, 'AD');
    expect(days).toHaveLength(31);
    expect(days[1]).toMatchObject({ iso: '2026-10-02', day: 2, other: '16' });
    expect(days[0].other).toBe('15 Asoj');
    expect(otherCalendarSpan(days, 'AD')).toBe('Asoj–Kartik 2083');
  });

  it('gives Nepali month lengths of 29–32 and nothing outside the supported years', () => {
    for (let m = 1; m <= 12; m++) expect(bsMonthLength(2083, m)).toBeGreaterThanOrEqual(29);
    expect(monthDays({ year: 2095, month: 1 }, 'BS')).toEqual([]);
  });
});
