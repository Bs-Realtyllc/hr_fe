// Week days as JS day numbers (0 = Sunday … 6 = Saturday), matching the backend's
// work policy (Settings → Work Week).

export const WEEK_DAYS = [
  { day: 0, short: 'Sun', long: 'Sunday' },
  { day: 1, short: 'Mon', long: 'Monday' },
  { day: 2, short: 'Tue', long: 'Tuesday' },
  { day: 3, short: 'Wed', long: 'Wednesday' },
  { day: 4, short: 'Thu', long: 'Thursday' },
  { day: 5, short: 'Fri', long: 'Friday' },
  { day: 6, short: 'Sat', long: 'Saturday' },
] as const;

/**
 * The working days left after `offDays`, as a label: one unbroken run reads
 * "Sun–Fri" (wrapping the week end, e.g. "Mon–Fri" or "Sat–Wed"); otherwise a list "Sun, Tue, Thu".
 */
export function workingDaysLabel(offDays: readonly number[], style: 'short' | 'long' = 'short'): string {
  const off = new Set(offDays);
  const working = WEEK_DAYS.filter(d => !off.has(d.day));
  if (working.length === 0) return 'No working days';
  if (working.length === 7) return 'Every day';

  const name = (day: number) => WEEK_DAYS[day][style];
  // A run starts on a working day whose previous day is off; walk forward from there.
  const start = working.find(d => off.has((d.day + 6) % 7))!.day;
  let length = 0;
  while (length < 7 && !off.has((start + length) % 7)) length++;

  if (length === working.length) {
    const end = (start + length - 1) % 7;
    return length === 1 ? name(start) : `${name(start)}–${name(end)}`;
  }
  return working.map(d => name(d.day)).join(', ');
}
