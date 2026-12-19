import { describe, expect, it } from 'vitest';
import { daysUntil, dueTone } from './TaxSummaryReport';

describe('daysUntil', () => {
  const today = new Date(2027, 0, 22); // 22 Jan 2027
  it('counts whole days ahead', () => expect(daysUntil('2027-01-29', today)).toBe(7));
  it('is 0 on the day', () => expect(daysUntil('2027-01-22', today)).toBe(0));
  it('is negative once passed', () => expect(daysUntil('2027-01-20', today)).toBe(-2));
});

describe('dueTone', () => {
  it('is amber within 7 days', () => {
    expect(dueTone(7)).toBe('soon');
    expect(dueTone(0)).toBe('soon');
  });
  it('is plain further out', () => expect(dueTone(8)).toBe('later'));
  it('is red once passed', () => expect(dueTone(-1)).toBe('overdue'));
});
