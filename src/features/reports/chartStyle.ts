// Shared look for report charts. Series colours are the validated
// categorical palette slots 1–2 (blue, orange); single-series charts use
// the brand primary. Every chart also has a table view, which covers the
// orange's sub-3:1 contrast against the white surface.
export const axisTick = { fontSize: 11, fill: 'var(--color-text-muted)' };
export const tooltipStyle = { fontSize: 12, borderRadius: 8, border: '1px solid var(--color-border)' };
export const SERIES_1 = '#257de0';
export const SERIES_2 = '#f47230';
export const SINGLE_SERIES = 'var(--color-primary)';
/** 4px rounded data-end, square at the baseline. */
export const BAR_RADIUS: [number, number, number, number] = [4, 4, 0, 0];

/** '2026-12' → 'Dec 2026' */
export function monthName(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

/** '2026-10-25' → '25 Oct 2026' */
export function dayName(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
