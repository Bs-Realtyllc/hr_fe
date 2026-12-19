// The add/edit form for one leave type (Settings → Leave Policy).
import { keepsBalance, type LeaveAccrual, type LeaveAppliesTo, type LeaveCarryOver, type LeaveType } from '@/features/leaves/leaveTypes';

/** Numbers are strings so a field can be cleared while typing. */
export interface LeaveTypeForm {
  name: string;
  accrual: LeaveAccrual;
  days: string;
  carry_over: LeaveCarryOver;
  carry_over_limit: string;
  paid: boolean;
  applies_to: LeaveAppliesTo;
}

export const EMPTY_LEAVE_TYPE_FORM: LeaveTypeForm = {
  name: '',
  accrual: 'monthly',
  days: '',
  carry_over: 'none',
  carry_over_limit: '',
  paid: true,
  applies_to: 'all',
};

export function toLeaveTypeForm(t: LeaveType): LeaveTypeForm {
  return {
    name: t.name,
    accrual: t.accrual,
    days: t.accrual === 'none' ? '' : String(t.days),
    carry_over: t.carry_over,
    carry_over_limit: t.carry_over_limit == null ? '' : String(t.carry_over_limit),
    paid: t.paid,
    applies_to: t.applies_to,
  };
}

function halfDayError(raw: string, label: string, max: number): string | null {
  const n = Number(raw);
  if (raw.trim() === '' || !Number.isFinite(n)) return `${label}: enter a number of days.`;
  if (n <= 0) return `${label}: must be more than 0.`;
  if (n > max) return `${label}: can be at most ${max}.`;
  if (!Number.isInteger(n * 2)) return `${label}: use whole or half days (e.g. 1 or 1.5).`;
  return null;
}

/** The first problem with the form, or null when it can be saved. */
export function leaveTypeFormError(f: LeaveTypeForm): string | null {
  const name = f.name.trim();
  if (!name) return 'Enter a name for the leave type.';
  if (name.length > 80) return 'The name can be at most 80 characters.';
  if (f.accrual === 'none') return null;
  const daysLabel = f.accrual === 'monthly' ? 'Days a month' : f.accrual === 'yearly' ? 'Days a year' : 'Days each time';
  const daysError = halfDayError(f.days, daysLabel, f.accrual === 'monthly' ? 31 : 366);
  if (daysError) return daysError;
  if (keepsBalance(f.accrual) && f.carry_over === 'limit') return halfDayError(f.carry_over_limit, 'Carry-over limit', 366);
  return null;
}

/** Request body for POST /leave-types and PUT /leave-types/:key (call only when there's no error). */
export function toLeaveTypeBody(f: LeaveTypeForm) {
  const tracked = f.accrual !== 'none';
  const carryOver = keepsBalance(f.accrual) ? f.carry_over : 'none';
  return {
    name: f.name.trim(),
    accrual: f.accrual,
    days: tracked ? Number(f.days) : 0,
    carry_over: carryOver,
    carry_over_limit: carryOver === 'limit' ? Number(f.carry_over_limit) : null,
    paid: f.paid,
    applies_to: f.applies_to,
  };
}
