import { describe, expect, it } from 'vitest';
import { canAccessRoute, managesPayroll } from './permissions';

const as = (role: 'admin' | 'lead' | 'employee' | 'intern') => ({ id: 1, role });

describe('canAccessRoute', () => {
  it('denies everything when nobody is signed in', () => {
    expect(canAccessRoute(null, '/')).toBe(false);
  });

  it('matches the top-level segment for nested paths', () => {
    expect(canAccessRoute(as('employee'), '/employees/5')).toBe(false);
    expect(canAccessRoute(as('lead'), '/employees/5')).toBe(true);
  });

  it('uses the longest matching prefix under /payroll', () => {
    expect(canAccessRoute(as('employee'), '/payroll')).toBe(false);
    expect(canAccessRoute(as('employee'), '/payroll/slips')).toBe(true);
    expect(canAccessRoute(as('intern'), '/payroll/slips')).toBe(true);
    expect(canAccessRoute(as('employee'), '/payroll/runs')).toBe(false);
    expect(canAccessRoute(as('lead'), '/payroll/runs/7')).toBe(true);
    expect(canAccessRoute(as('lead'), '/payroll')).toBe(false);
    expect(canAccessRoute(as('admin'), '/payroll/runs/7')).toBe(true);
  });

  it('leaves routes missing from the map open, and gates the root', () => {
    expect(canAccessRoute(as('intern'), '/some-new-page')).toBe(true);
    expect(canAccessRoute(as('intern'), '/')).toBe(true);
  });
});

describe('managesPayroll', () => {
  it('is admin or lead only', () => {
    expect(managesPayroll(as('admin'))).toBe(true);
    expect(managesPayroll(as('lead'))).toBe(true);
    expect(managesPayroll(as('employee'))).toBe(false);
    expect(managesPayroll(null)).toBe(false);
  });
});
