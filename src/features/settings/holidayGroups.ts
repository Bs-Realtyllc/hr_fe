// Settings → Holidays list: back-to-back days with the same name and note
// (e.g. a 5-day Dashain added as a range) are shown and removed as one entry.

export interface HolidayLike {
  id: number;
  name: string;
  message: string | null;
  /** YYYY-MM-DD (may carry a time part from the API). */
  holiday_date: string;
}

export interface HolidayGroup {
  ids: number[];
  name: string;
  message: string | null;
  start: string;
  end: string;
  days: number;
}

function nextDay(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
}

/** Groups holidays sorted by date into runs of consecutive days with the same name and note. */
export function groupHolidays(holidays: readonly HolidayLike[]): HolidayGroup[] {
  const sorted = [...holidays].sort((a, b) => a.holiday_date.localeCompare(b.holiday_date));
  const groups: HolidayGroup[] = [];
  for (const h of sorted) {
    const date = h.holiday_date.slice(0, 10);
    const last = groups[groups.length - 1];
    if (last && last.name === h.name && (last.message ?? '') === (h.message ?? '') && nextDay(last.end) === date) {
      last.ids.push(h.id);
      last.end = date;
      last.days++;
    } else {
      groups.push({ ids: [h.id], name: h.name, message: h.message, start: date, end: date, days: 1 });
    }
  }
  return groups;
}

/** "2026-12-25" → "Fri, 25 Dec 2026", read as a calendar date (no time-zone shift). */
export function formatDay(value: string, withYear = true): string {
  const [y, m, d] = value.slice(0, 10).split('-').map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${weekday}, ${d} ${MONTHS[m - 1]}${withYear ? ` ${y}` : ''}`;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Fri, 2 Oct – Tue, 6 Oct 2026"; one day reads like formatDay; across years both carry the year. */
export function formatRange(start: string, end: string | null): string {
  if (!end || end.slice(0, 10) === start.slice(0, 10)) return formatDay(start);
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  return `${formatDay(start, !sameYear)} – ${formatDay(end)}`;
}
