'use client';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export interface MonthValue {
  year: number;
  /** 1–12 */
  month: number;
}

export function currentMonth(): MonthValue {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

export function monthLabel({ year, month }: MonthValue): string {
  return `${MONTHS[month - 1]} ${year}`;
}

/** Month + year selects. Offers the current year and the `yearsBack` before it. */
export default function MonthFilter({ value, onChange, yearsBack = 4 }: {
  value: MonthValue;
  onChange: (value: MonthValue) => void;
  yearsBack?: number;
}) {
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: yearsBack + 1 }, (_, i) => thisYear - i);

  return (
    <div className="report-month-filter">
      <select
        className="form-select report-select"
        aria-label="Month"
        value={value.month}
        onChange={e => onChange({ ...value, month: Number(e.target.value) })}
      >
        {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
      </select>
      <select
        className="form-select report-select"
        aria-label="Year"
        value={value.year}
        onChange={e => onChange({ ...value, year: Number(e.target.value) })}
      >
        {years.map(y => <option key={y} value={y}>{y}</option>)}
      </select>
    </div>
  );
}
