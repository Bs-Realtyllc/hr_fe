'use client';
import { useMemo, useState } from 'react';
import { errorMessage } from '@/lib/api';
import { useAttendanceSummary, type AttendanceSummaryRow } from '../api';
import { exportXlsx, formatCell, type ReportColumn } from '../table';
import ReportShell from './ReportShell';
import ReportTable from './ReportTable';
import DepartmentFilter from './DepartmentFilter';
import MonthFilter, { currentMonth, monthLabel } from './MonthFilter';

function fmtDate(d: string): string {
  return new Date(`${d}T00:00:00`).toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
}

export default function AttendanceSummaryReport() {
  const [period, setPeriod] = useState(currentMonth);
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const { data, isLoading, error } = useAttendanceSummary(period.year, period.month, departmentId);

  const threshold = data?.thresholdPct ?? 85;
  const lateTracking = data?.lateTracking ?? true;

  const columns = useMemo<ReportColumn<AttendanceSummaryRow>[]>(() => [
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
    { key: 'working', header: 'Working days', value: r => r.workingDays, format: 'number' },
    { key: 'present', header: 'Present', value: r => r.present, format: 'number' },
    ...(lateTracking ? [{ key: 'late', header: 'Late', value: (r: AttendanceSummaryRow) => r.late, format: 'number' as const }] : []),
    { key: 'leave', header: 'On leave', value: r => r.leave, format: 'number' },
    { key: 'absent', header: 'Absent', value: r => r.absent, format: 'number' },
    {
      key: 'pct', header: 'Attendance', value: r => r.attendancePct, format: 'percent',
      render: r => r.attendancePct === null ? <span className="text-muted">—</span> : (
        <span className="report-pct">
          <strong style={{ color: r.belowThreshold ? 'var(--color-error)' : undefined }}>
            {formatCell(r.attendancePct, 'percent')}
          </strong>
          {r.belowThreshold && <span className="badge badge-error">Below {threshold}%</span>}
        </span>
      ),
    },
  ], [lateTracking, threshold]);

  const allRows = useMemo(() => data?.rows ?? [], [data]);
  const rows = useMemo(() => (onlyFlagged ? allRows.filter(r => r.belowThreshold) : allRows), [allRows, onlyFlagged]);

  const scored = allRows.filter(r => r.attendancePct !== null);
  const avg = scored.length ? scored.reduce((s, r) => s + (r.attendancePct ?? 0), 0) / scored.length : null;
  const flagged = allRows.filter(r => r.belowThreshold).length;
  const totalLate = allRows.reduce((s, r) => s + r.late, 0);
  const hasPeriod = data ? data.from <= data.to : true;

  return (
    <ReportShell
      reportId="attendance-summary"
      filters={(
        <>
          <MonthFilter value={period} onChange={setPeriod} />
          <DepartmentFilter value={departmentId} onChange={setDepartmentId} />
          <label className="report-check">
            <input type="checkbox" checked={onlyFlagged} onChange={e => setOnlyFlagged(e.target.checked)} />
            Only below {threshold}%
          </label>
        </>
      )}
      onExport={() => exportXlsx(
        `attendance_${period.year}_${String(period.month).padStart(2, '0')}`,
        `Attendance ${monthLabel(period)}`,
        rows,
        [...columns, { key: 'designation', header: 'Designation', value: r => r.designation }],
      )}
      exportDisabled={!rows.length}
      summary={data && (
        <>
          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-card-label">Average attendance</div>
              <div className="stat-card-value">{avg === null ? '—' : formatCell(avg, 'percent')}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Below {threshold}%</div>
              <div className="stat-card-value" style={{ color: flagged ? 'var(--color-error)' : undefined }}>{flagged}</div>
            </div>
            {lateTracking && (
              <div className="stat-card">
                <div className="stat-card-label">Late arrivals</div>
                <div className="stat-card-value">{totalLate}</div>
              </div>
            )}
            <div className="stat-card">
              <div className="stat-card-label">Period</div>
              <div className="stat-card-value report-stat-text">
                {hasPeriod ? `${fmtDate(data.from)} – ${fmtDate(data.to)}` : 'Not started'}
              </div>
              <div className="stat-card-sub">
                Sun–Fri{data.holidays ? `, ${data.holidays} holiday${data.holidays === 1 ? '' : 's'} excluded` : ''}
              </div>
            </div>
          </div>

          <div className="card report-notice">
            <p>
              Working days are Sunday–Friday, minus public holidays and approved leave. The current month is
              counted through yesterday. Admins don&apos;t clock in, so they aren&apos;t listed.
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
        rowKey={r => r.employeeId}
        loading={isLoading}
        error={error ? errorMessage(error, 'Could not load the attendance summary.') : null}
        emptyText={onlyFlagged ? `Nobody is below ${threshold}% for these filters.` : 'No employees match these filters.'}
        initialSort={{ key: 'pct', dir: 'asc' }}
      />
    </ReportShell>
  );
}
