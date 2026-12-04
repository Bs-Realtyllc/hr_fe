'use client';

const PERIODS = [6, 12, 24];

/** "Last N months" select. */
export default function PeriodFilter({ value, onChange }: { value: number; onChange: (months: number) => void }) {
  return (
    <select
      className="form-select report-select"
      aria-label="Period"
      value={value}
      onChange={e => onChange(Number(e.target.value))}
    >
      {PERIODS.map(p => <option key={p} value={p}>Last {p} months</option>)}
    </select>
  );
}
