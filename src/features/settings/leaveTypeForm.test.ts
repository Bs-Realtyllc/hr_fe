import { describe, expect, it } from 'vitest';
import { EMPTY_LEAVE_TYPE_FORM, leaveTypeFormError, toLeaveTypeBody, toLeaveTypeForm } from './leaveTypeForm';
import type { LeaveType } from '@/features/leaves/leaveTypes';

const form = (over: Partial<typeof EMPTY_LEAVE_TYPE_FORM>) => ({ ...EMPTY_LEAVE_TYPE_FORM, name: 'Paid Leave', days: '1.5', ...over });

describe('leaveTypeFormError', () => {
  it('accepts whole and half days', () => {
    expect(leaveTypeFormError(form({}))).toBeNull();
    expect(leaveTypeFormError(form({ accrual: 'yearly', days: '12' }))).toBeNull();
  });
  it('needs a name', () => {
    expect(leaveTypeFormError(form({ name: '  ' }))).toMatch(/name/);
  });
  it('rejects quarter days, zero and too many', () => {
    expect(leaveTypeFormError(form({ days: '1.25' }))).toMatch(/half days/);
    expect(leaveTypeFormError(form({ days: '0' }))).toMatch(/more than 0/);
    expect(leaveTypeFormError(form({ days: '32' }))).toMatch(/at most 31/);
    expect(leaveTypeFormError(form({ accrual: 'yearly', days: '367' }))).toMatch(/at most 366/);
  });
  it('needs a carry-over limit only when limited', () => {
    expect(leaveTypeFormError(form({ carry_over: 'limit' }))).toMatch(/Carry-over limit/);
    expect(leaveTypeFormError(form({ carry_over: 'limit', carry_over_limit: '6' }))).toBeNull();
  });
  it('ignores days for a type without a balance', () => {
    expect(leaveTypeFormError(form({ accrual: 'none', days: '' }))).toBeNull();
  });
});

describe('per occasion', () => {
  it('needs days each time and never carries over', () => {
    expect(leaveTypeFormError(form({ accrual: 'per_leave', days: '' }))).toMatch(/Days each time/);
    expect(toLeaveTypeBody(form({ accrual: 'per_leave', days: '3', carry_over: 'all' }))).toMatchObject({ days: 3, carry_over: 'none' });
  });
});

describe('toLeaveTypeBody', () => {
  it('sends numbers and drops a limit that is not used', () => {
    expect(toLeaveTypeBody(form({ carry_over_limit: '5' }))).toEqual({
      name: 'Paid Leave', accrual: 'monthly', days: 1.5, carry_over: 'none', carry_over_limit: null, paid: true, applies_to: 'all',
    });
    expect(toLeaveTypeBody(form({ carry_over: 'limit', carry_over_limit: '5' })).carry_over_limit).toBe(5);
  });
  it('clears days and carry-over for a type without a balance', () => {
    const body = toLeaveTypeBody(form({ accrual: 'none', carry_over: 'all', paid: false }));
    expect(body).toMatchObject({ days: 0, carry_over: 'none', carry_over_limit: null, paid: false });
  });
  it('round-trips an existing type', () => {
    const t: LeaveType = { key: 'sick', name: 'Sick', accrual: 'yearly', days: 12, carry_over: 'limit', carry_over_limit: 6, paid: true, applies_to: 'all', active: true };
    expect(toLeaveTypeBody(toLeaveTypeForm(t))).toEqual({ name: 'Sick', accrual: 'yearly', days: 12, carry_over: 'limit', carry_over_limit: 6, paid: true, applies_to: 'all' });
  });
});
