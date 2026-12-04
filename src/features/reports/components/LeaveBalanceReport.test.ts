import { describe, expect, it } from 'vitest';
import { balanceTone } from './LeaveBalanceReport';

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
