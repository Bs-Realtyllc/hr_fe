import { describe, expect, it } from 'vitest';
import { monthFigures, monthlyColumns, singleMonthColumns } from './LeaveMonthlyReport';
import type { LeaveMonthlyRow } from '../api';

const keys = (cols: { key: string }[]) => cols.map((c) => c.key);

describe('monthlyColumns', () => {
  it('shows balance columns and months so far for a balance type', () => {
    expect(keys(monthlyColumns({ keepsBalance: true, monthsSoFar: 3 }))).toEqual([
      'name', 'carried', 'adjusted', 'm0', 'm1', 'm2', 'daysOff', 'unpaid', 'earned', 'taken', 'left',
    ]);
  });
  it('shows only days for a type without a balance, all 12 months for a past year', () => {
    const cols = keys(monthlyColumns({ keepsBalance: false, monthsSoFar: 12 }));
    expect(cols).toHaveLength(15);
    expect(cols).not.toContain('left');
  });
  it('keeps January for a future year', () => {
    expect(keys(monthlyColumns({ keepsBalance: false, monthsSoFar: 0 }))).toContain('m0');
  });
});

const zeros = () => Array<number>(12).fill(0);
const row = (over: Partial<LeaveMonthlyRow>): LeaveMonthlyRow => ({
  employeeId: 1, employeeName: 'Sita', department: null, designation: null,
  months: zeros(), paidMonths: zeros(), unpaidMonths: zeros(), earnedMonths: zeros(), adjustedMonths: zeros(),
  daysOff: 0, unpaid: 0, carriedOver: 0, adjusted: 0, earned: 0, taken: 0, remaining: 0, ...over,
});

describe('monthFigures', () => {
  it('carries each month into the next, like the leave sheet', () => {
    const r = row({
      carriedOver: 4,
      earnedMonths: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      paidMonths: [0, 2, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0],
      months: [0, 2, 0, 1.5, 0, 0, 0, 0, 0, 0, 0, 0],
      unpaidMonths: [0, 0, 0, 0.5, 0, 0, 0, 0, 0, 0, 0, 0],
      adjustedMonths: [0, 0, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    });
    // Jan: 4 + 1 = 5. Feb: 5 + 1 − 2 = 4. Mar: 4 + 1 − 1 (adjusted) = 4. Apr: 4 + 1 − 1 = 4, with 0.5 unpaid.
    expect(monthFigures(r, 1)).toMatchObject({ fromLastMonth: 5, earned: 1, taken: 2, remaining: 4 });
    expect(monthFigures(r, 2)).toMatchObject({ fromLastMonth: 4, adjusted: -1, remaining: 4 });
    expect(monthFigures(r, 3)).toMatchObject({ fromLastMonth: 4, taken: 1, unpaid: 0.5, daysOff: 1.5, remaining: 4 });
  });
  it('has no balance figures for a type without a balance', () => {
    const r = row({ earnedMonths: null, adjustedMonths: null, carriedOver: null, months: [3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] });
    expect(monthFigures(r, 0)).toMatchObject({ fromLastMonth: null, remaining: null, daysOff: 3 });
  });
});

describe('singleMonthColumns', () => {
  it('matches the sheet, showing Adjusted only in a month that has one', () => {
    const rows = [row({ adjustedMonths: [0, 0, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0] })];
    expect(keys(singleMonthColumns({ keepsBalance: true, rows }, 1))).toEqual(['name', 'from', 'earned', 'taken', 'unpaid', 'left']);
    expect(keys(singleMonthColumns({ keepsBalance: true, rows }, 2))).toContain('adjusted');
    expect(keys(singleMonthColumns({ keepsBalance: false, rows }, 2))).toEqual(['name', 'daysOff', 'unpaid']);
  });
});
