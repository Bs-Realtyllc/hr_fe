import { describe, expect, it } from 'vitest';
import { adjustError } from './AdjustBalanceModal';

describe('adjustError', () => {
  it('accepts whole and half days either way, with a reason', () => {
    expect(adjustError('-2', 'Leave in March')).toBeNull();
    expect(adjustError('1.5', 'Extra day')).toBeNull();
  });
  it('refuses empty, zero, quarter days, too many and no reason', () => {
    expect(adjustError('', 'x')).toMatch(/Enter the days/);
    expect(adjustError('0', 'x')).toMatch(/Enter the days/);
    expect(adjustError('0.25', 'x')).toMatch(/half days/);
    expect(adjustError('400', 'x')).toMatch(/up to 366/);
    expect(adjustError('1', '  ')).toMatch(/reason/);
  });
});
