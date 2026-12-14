'use client';
import { useDepartments } from '../api';

/** "All departments" + every department. `null` means no filter. */
export default function DepartmentFilter({ value, onChange }: {
  value: number | null;
  onChange: (value: number | null) => void;
}) {
  const { data: departments = [] } = useDepartments();
  return (
    <select
      className="form-select report-select"
      aria-label="Department"
      value={value ?? ''}
      onChange={e => onChange(e.target.value ? Number(e.target.value) : null)}
    >
      <option value="">All departments</option>
      {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
    </select>
  );
}
