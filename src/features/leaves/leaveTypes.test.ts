import { describe, expect, it } from 'vitest';
import { allowanceLabel, carryOverLabel, leaveTypeColor, leaveTypeName, offeredTo, type LeaveType } from './leaveTypes';

const sick: LeaveType = { key: 'sick', name: 'Sick', accrual: 'yearly', days: 12, carry_over: 'none', carry_over_limit: null, paid: true, applies_to: 'all', active: true };
const maternity: LeaveType = { ...sick, key: 'maternity', name: 'Maternity', applies_to: 'female' };

describe('leave type labels', () => {
  it('describes how days are earned', () => {
    expect(allowanceLabel({ accrual: 'monthly', days: 1.5 })).toBe('1.5 days a month (18 a year)');
    expect(allowanceLabel({ accrual: 'yearly', days: 1 })).toBe('1 day a year');
    expect(allowanceLabel({ accrual: 'none', days: 0 })).toBe('No balance kept');
    expect(allowanceLabel({ accrual: 'per_leave', days: 3 })).toBe('3 days each time');
  });
  it('describes carry-over', () => {
    expect(carryOverLabel({ accrual: 'yearly', carry_over: 'limit', carry_over_limit: 6.5 })).toBe('Up to 6.5 days');
    expect(carryOverLabel({ accrual: 'yearly', carry_over: 'all', carry_over_limit: null })).toBe('All unused days');
    expect(carryOverLabel({ accrual: 'none', carry_over: 'all', carry_over_limit: null })).toBe('None');
    expect(carryOverLabel({ accrual: 'per_leave', carry_over: 'all', carry_over_limit: null })).toBe('None');
  });
  it('names a type, even one no longer listed', () => {
    expect(leaveTypeName([sick], 'sick')).toBe('Sick');
    expect(leaveTypeName([sick], 'home_leave')).toBe('Home Leave');
  });
  it('offers gendered types to the right people, and both when unknown', () => {
    expect(offeredTo(maternity, 'male')).toBe(false);
    expect(offeredTo(maternity, 'Female')).toBe(true);
    expect(offeredTo(maternity, null)).toBe(true);
  });
  it('colours by position and greys out unknown types', () => {
    expect(leaveTypeColor([sick, maternity], 'maternity').color).toBe('var(--color-error)');
    expect(leaveTypeColor([sick], 'gone').color).toBe('var(--color-text-muted)');
  });
});
