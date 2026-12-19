import { describe, expect, it } from 'vitest';
import { balanceNote, balanceTone } from './LeaveBalanceReport';

describe('balanceTone', () => {
  it('is green above half left', () => expect(balanceTone(6, 10)).toBe('good'));
  it('is amber at exactly half and down to just over 20%', () => {
    expect(balanceTone(5, 10)).toBe('low');
    expect(balanceTone(3, 10)).toBe('low');
  });
  it('is red at 20% or less, and with no allotment', () => {
    expect(balanceTone(2, 10)).toBe('critical');
    expect(balanceTone(0, 10)).toBe('critical');
    expect(balanceTone(0, 0)).toBe('critical');
  });
});

describe('balanceNote', () => {
  it('mentions carry-over and the year-end amount only when they add something', () => {
    expect(balanceNote({ total: 9, taken: 3, remaining: 6, carriedOver: 4, adjusted: 0, yearTotal: 16 })).toBe(
      '3 taken of 9 so far (4 carried from last year, 16 by December)',
    );
    expect(balanceNote({ total: 12, taken: 0, remaining: 12, carriedOver: 0, adjusted: 0, yearTotal: 12 })).toBe('0 taken of 12 so far');
  });
});
