import { describe, expect, it } from 'vitest';
import { workingDaysLabel } from './weekDays';

describe('workingDaysLabel', () => {
  it('reads one unbroken run as a range', () => {
    expect(workingDaysLabel([6])).toBe('Sun–Fri');
    expect(workingDaysLabel([6], 'long')).toBe('Sunday–Friday');
    expect(workingDaysLabel([0, 6])).toBe('Mon–Fri');
    expect(workingDaysLabel([5, 6])).toBe('Sun–Thu');
  });

  it('wraps a run across the end of the week', () => {
    expect(workingDaysLabel([3, 4])).toBe('Fri–Tue');
  });

  it('lists the days when there are gaps', () => {
    expect(workingDaysLabel([1, 3, 5])).toBe('Sun, Tue, Thu, Sat');
  });

  it('handles a single working day, no days off and every day off', () => {
    expect(workingDaysLabel([0, 1, 2, 3, 4, 6])).toBe('Fri');
    expect(workingDaysLabel([])).toBe('Every day');
    expect(workingDaysLabel([0, 1, 2, 3, 4, 5, 6])).toBe('No working days');
  });
});
