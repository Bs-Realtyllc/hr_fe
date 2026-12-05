'use client';
import { useMemo, useState } from 'react';
import { errorMessage } from '@/lib/api';
import { DAILY_PUNCHES_MAX_DAYS, useDailyPunches, type DailyPunchesRow } from '../api';
import { exportPdf, exportXlsx, formatCell, type ReportColumn } from '../table';
import ReportShell from './ReportShell';
import ReportTable from './ReportTable';
import DepartmentFilter from './DepartmentFilter';
import DateRangeFilter from './DateRangeFilter';
import { defaultRange, rangeError, rangeLabel } from '../dateRange';

/** '2026-12-03' → 'Thu, 3 Dec 2026'. */
function dayLabel(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  });
}

/** ISO timestamp → local 'HH:MM'. */
function timeLabel(iso: string | null): string | null {
  if (!iso) return null;
  return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

/** 510 → '8h 30m'. */
function durationLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}

const hours = (minutes: number) => Math.round((minutes / 60) * 100) / 100;

/** Short flags for a day, used for the badges and the export's Notes column. */
function notes(r: DailyPunchesRow, lateTracking: boolean): string[] {
  const out: string[] = [];
  if (lateTracking && r.late) out.push('Late');
  if (r.stillClockedIn) out.push('Still clocked in');
  if (r.clockOutEstimated) out.push('Clock-out guessed');
  if (r.sources.includes('desktop')) out.push('Desktop');
  return out;
}

const BADGE: Record<string, string> = {
  Late: 'badge badge-warning',
  'Still clocked in': 'badge badge-success',
  'Clock-out guessed': 'badge badge-error',
  Desktop: 'badge badge-neutral',
};

export default function DailyPunchesReport() {
  const [range, setRange] = useState(() => defaultRange('this-month'));
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const rangeProblem = rangeError(range, DAILY_PUNCHES_MAX_DAYS);
  const { data, isLoading, error } = useDailyPunches(range.from, range.to, departmentId, rangeProblem === null);
  const lateTracking = data?.lateTracking ?? true;

  const columns = useMemo<ReportColumn<DailyPunchesRow>[]>(() => [
    { key: 'date', header: 'Date', value: r => r.date, render: r => dayLabel(r.date) },
    {
      key: 'name', header: 'Employee', value: r => r.employeeName,
      render: r => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.employeeName}</div>
          {r.designation && <div className="text-muted" style={{ fontSize: 12 }}>{r.designation}</div>}
        </div>
      ),
    },
    { key: 'department', header: 'Department', value: r => r.department },
    { key: 'in', header: 'First in', value: r => timeLabel(r.firstIn) },
    { key: 'out', header: 'Last out', value: r => timeLabel(r.lastOut) ?? (r.stillClockedIn ? 'Still in' : null) },
    { key: 'shifts', header: 'Shifts', value: r => r.shifts, format: 'number' },
    {
      key: 'break', header: 'Break (h)', value: r => hours(r.breakMinutes), format: 'number', total: true,
      render: r => (r.breakMinutes ? durationLabel(r.breakMinutes) : <span className="text-muted">—</span>),
    },
    {
      key: 'worked', header: 'Worked (h)', value: r => hours(r.workedMinutes), format: 'number', total: true,
      render: r => <strong>{durationLabel(r.workedMinutes)}</strong>,
    },
    {
      key: 'notes', header: 'Notes', value: r => notes(r, lateTracking).join(', '),
      render: r => (
        <span className="report-pct">
          {notes(r, lateTracking).map(n => <span key={n} className={BADGE[n]}>{n}</span>)}
        </span>
      ),
    },
  ], [lateTracking]);

  const exportColumns = useMemo<ReportColumn<DailyPunchesRow>[]>(() => [
    columns[0],
    columns[1],
    { key: 'designation', header: 'Designation', value: r => r.designation },
    ...columns.slice(2),
  ], [columns]);

  // The name search narrows the table, the stat cards and both exports alike.
  const rows = useMemo(() => {
    const all = data?.rows ?? [];
    const q = search.trim().toLowerCase();
    return q ? all.filter(r => r.employeeName.toLowerCase().includes(q)) : all;
  }, [data, search]);

  const people = new Set(rows.map(r => r.employeeId)).size;
  const workedMinutes = rows.reduce((s, r) => s + r.workedMinutes, 0);
  const lateDays = rows.filter(r => r.late).length;
  const guessed = rows.filter(r => r.clockOutEstimated).length;
  const fileName = `daily_punches_${range.from}_to_${range.to}`;

  return (
    <ReportShell
      reportId="daily-punches"
      filters={(
        <>
          <DateRangeFilter
            value={range}
            onChange={setRange}
            presets={['this-month', 'last-month']}
            maxDays={DAILY_PUNCHES_MAX_DAYS}
          />
          <DepartmentFilter value={departmentId} onChange={setDepartmentId} />
          <input
            type="search"
            className="form-input report-search"
            aria-label="Search employee"
            placeholder="Search employee"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </>
      )}
      onExport={() => exportXlsx(fileName, 'Daily punches', rows, exportColumns)}
      onExportPdf={() => exportPdf(
        `Daily Punches — ${rangeLabel(range)}`,
        `${rows.length} day${rows.length === 1 ? '' : 's'} · ${people} employee${people === 1 ? '' : 's'} · generated ${new Date().toLocaleDateString()}`,
        rows,
        exportColumns,
        { totals: true, landscape: true },
      )}
      exportDisabled={!rows.length}
      summary={data && (
        <>
          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-card-label">Days logged</div>
              <div className="stat-card-value">{rows.length}</div>
              <div className="stat-card-sub">{people} employee{people === 1 ? '' : 's'}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Hours worked</div>
              <div className="stat-card-value">{formatCell(hours(workedMinutes), 'number')}</div>
              <div className="stat-card-sub">
                {rows.length ? `${durationLabel(Math.round(workedMinutes / rows.length))} per day on average` : '—'}
              </div>
            </div>
            {lateTracking && (
              <div className="stat-card">
                <div className="stat-card-label">Late arrivals</div>
                <div className="stat-card-value">{lateDays}</div>
              </div>
            )}
            <div className="stat-card">
              <div className="stat-card-label">Clock-outs guessed</div>
              <div className="stat-card-value" style={{ color: guessed ? 'var(--color-error)' : undefined }}>{guessed}</div>
              <div className="stat-card-sub">Forgot to clock out; closed automatically</div>
            </div>
          </div>

          <div className="card report-notice">
            <p>
              One row per person per day they clocked in; days without a punch aren&apos;t listed (see Attendance
              Summary for absences). Worked time is clocked time minus breaks; for closed desktop-tracker shifts only
              verified time counts, as on the Attendance tab. Up to {DAILY_PUNCHES_MAX_DAYS} days at a time. Admins
              don&apos;t clock in, so they aren&apos;t listed.
            </p>
            {!lateTracking && (
              <p>Company work hours aren&apos;t set, so nobody is marked late. An admin can set them in company settings.</p>
            )}
          </div>
        </>
      )}
    >
      <ReportTable
        rows={rows}
        columns={columns}
        rowKey={r => `${r.employeeId}-${r.date}`}
        loading={isLoading}
        error={rangeProblem ?? (error ? errorMessage(error, 'Could not load daily punches.') : null)}
        emptyText={search.trim() ? `No employee matches "${search.trim()}".` : 'No clock-ins for these filters.'}
        showTotals
        initialSort={{ key: 'date', dir: 'desc' }}
      />
    </ReportShell>
  );
}
