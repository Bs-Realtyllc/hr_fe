import { describe, expect, it } from 'vitest';
import { ratingBand } from './AppraisalResultsReport';

describe('ratingBand', () => {
  it('is below under 2.5', () => {
    expect(ratingBand(1)).toBe('below');
    expect(ratingBand(2.49)).toBe('below');
  });
  it('meets from 2.5 through 3.5', () => {
    expect(ratingBand(2.5)).toBe('meets');
    expect(ratingBand(3.5)).toBe('meets');
  });
  it('exceeds above 3.5', () => {
    expect(ratingBand(3.51)).toBe('exceeds');
    expect(ratingBand(5)).toBe('exceeds');
  });
  it('has no band without a rating', () => {
    expect(ratingBand(null)).toBeNull();
    expect(ratingBand(undefined)).toBeNull();
  });
});
