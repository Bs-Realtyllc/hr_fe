import { describe, expect, it } from 'vitest';
import { formatRange, groupHolidays } from './holidayGroups';

const h = (id: number, holiday_date: string, name: string, message: string | null = null) => ({ id, holiday_date, name, message });

describe('groupHolidays', () => {
  it('joins back-to-back days with the same name and note', () => {
    const groups = groupHolidays([h(3, '2026-10-04', 'Dashain'), h(1, '2026-10-02', 'Dashain'), h(2, '2026-10-03', 'Dashain'), h(9, '2026-11-08', 'Laxmi Puja')]);
    expect(groups).toEqual([
      { ids: [1, 2, 3], name: 'Dashain', message: null, start: '2026-10-02', end: '2026-10-04', days: 3 },
      { ids: [9], name: 'Laxmi Puja', message: null, start: '2026-11-08', end: '2026-11-08', days: 1 },
    ]);
  });

  it('keeps runs apart when there is a gap, a different name or a different note', () => {
    const groups = groupHolidays([
      h(1, '2026-10-02', 'Dashain'), h(2, '2026-10-04', 'Dashain'),
      h(3, '2026-10-05', 'Tihar'), h(4, '2026-10-06', 'Tihar', 'note'),
    ]);
    expect(groups.map((g) => g.ids)).toEqual([[1], [2], [3], [4]]);
  });

  it('accepts dates with a time part', () => {
    expect(groupHolidays([h(1, '2026-10-02T00:00:00.000Z', 'A'), h(2, '2026-10-03T00:00:00.000Z', 'A')])[0].days).toBe(2);
  });
});

describe('formatRange', () => {
  it('shows the year once when start and end share it', () => {
    expect(formatRange('2026-10-02', '2026-10-06')).toBe('Fri, 2 Oct – Tue, 6 Oct 2026');
    expect(formatRange('2026-10-02', null)).toBe('Fri, 2 Oct 2026');
    expect(formatRange('2026-12-31', '2027-01-01')).toBe('Thu, 31 Dec 2026 – Fri, 1 Jan 2027');
  });
});
