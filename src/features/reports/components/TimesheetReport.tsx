'use client';
import { useMemo, useState } from 'react';
import { errorMessage } from '@/lib/api';
import { showToast } from '@/lib/toast';
import {
  TIMESHEET_MAX_DAYS, useTimesheet, type TimesheetDay, type TimesheetDayStatus, type TimesheetEmployee, type TimesheetStatusKind,
} from '../api';
import { GUESSED_MARK, downloadTimesheet, eachDay, punchTaskDetail } from '../timesheet';
import type { ReportColumn } from '../table';
import { defaultRange, rangeError } from '../dateRange';
import ReportShell from './ReportShell';
import ReportTable from './ReportTable';
import DepartmentFilter from './DepartmentFilter';
import DateRangeFilter from './DateRangeFilter';

/** One row of the Daily view: an employee on a day, with that day's punch if any. */
interface DayRow {
  key: string;
  date: string;
  employeeName: string;
  designation: string | null;
  department: string | null;
  punch: TimesheetDay | null;
  /** Why there's no punch, when there's a reason. */
  status: TimesheetDayStatus | null;
}

const STATUS_BADGE: Record<TimesheetStatusKind, string> = {
  absent: 'badge badge-error',
  leave: 'badge badge-warning',
  holiday: 'badge badge-success',
  weekly_off: 'badge badge-neutral',
  not_joined: 'badge badge-neutral',
};

/** ISO timestamp → '9:00 AM' in Nepal time, matching the Excel. */
function timeLabel(iso: string | null | undefined): string | null {
  if (!iso) return null;
  return new Date(iso).toLocaleTimeString('en-US', { timeZone: 'Asia/Kathmandu', hour: 'numeric', minute: '2-digit' });
}

/** 510 → '8h 30m'. */
function durationLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}

const hours = (minutes: number) => Math.round((minutes / 60) * 100) / 100;

/** Short flags for a punched day (on screen only): late, split shifts, desktop tracker. */
function punchNotes(p: TimesheetDay, lateTracking: boolean): string[] {
  const out: string[] = [];
  if (lateTracking && p.late) out.push('Late');
  if (p.shifts > 1) out.push(`${p.shifts} shifts`);
  if (p.sources.includes('desktop')) out.push('Desktop');
  return out;
}

/** '2026-12-03' → 'Thu, 3 Dec'. */
const dayLabel = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

const SUMMARY_COLUMNS: ReportColumn<TimesheetEmployee>[] = [
  { key: 'name', header: 'Employee Name', value: r => r.employeeName, render: r => <strong>{r.employeeName}</strong> },
  { key: 'role', header: 'Role', value: r => r.designation },
  { key: 'regular', header: 'Regular Hrs', value: r => r.regularHours, format: 'number', total: true },
  { key: 'overtime', header: 'Overtime Hrs', value: r => r.overtimeHours, format: 'number', total: true },
  { key: 'total', header: 'Total Worked Hour', value: r => r.totalHours, format: 'number', total: true },
];

const dailyColumns = (lateTracking: boolean): ReportColumn<DayRow>[] => [
  { key: 'date', header: 'Date', value: r => r.date, render: r => dayLabel(r.date) },
  {
    key: 'name', header: 'Employee Name', value: r => r.employeeName,
    render: r => (
      <div>
        <div style={{ fontWeight: 600 }}>{r.employeeName}</div>
        {r.designation && <div className="text-muted" style={{ fontSize: 12 }}>{r.designation}</div>}
      </div>
    ),
  },
  { key: 'department', header: 'Department', value: r => r.department },
  { key: 'in', header: 'Time In', value: r => timeLabel(r.punch?.firstIn) },
  { key: 'lunchOut', header: 'Lunch Out', value: r => timeLabel(r.punch?.lunchOut) },
  { key: 'lunchIn', header: 'Lunch In', value: r => timeLabel(r.punch?.lunchIn) },
  {
    key: 'out', header: 'Time Out',
    value: r => timeLabel(r.punch?.lastOut) ?? (r.punch?.stillClockedIn ? 'Still in' : null),
  },
  {
    key: 'break', header: 'Break (h)', format: 'number', total: true,
    value: r => (r.punch ? hours(r.punch.breakMinutes) : null),
    render: r => (r.punch?.breakMinutes ? durationLabel(r.punch.breakMinutes) : <span className="text-muted">—</span>),
  },
  {
    key: 'worked', header: 'Total Worked Hour', format: 'number', total: true,
    value: r => (r.punch ? hours(r.punch.workedMinutes) : null),
  },
  {
    key: 'notes', header: 'Notes', value: r => (r.punch ? punchNotes(r.punch, lateTracking).join(', ') : null),
    render: r => (
      <span className="report-pct">
        {r.punch && punchNotes(r.punch, lateTracking).map(n => (
          <span key={n} className={n === 'Late' ? 'badge badge-warning' : 'badge badge-neutral'}>{n}</span>
        ))}
      </span>
    ),
  },
  {
    // As in the Excel: the stand-up line, or why there's no punch.
    key: 'task', header: 'Task Detail', value: r => (r.punch ? punchTaskDetail(r.punch) : r.status?.label),
    render: r => {
      if (r.status) return <span className={STATUS_BADGE[r.status.kind]}>{r.status.label}</span>;
      const guessed = r.punch?.clockOutEstimated
        ? <span className="badge badge-error" title="Forgot to clock out: the app closed the shift at 11:59 PM, so Time Out and hours are not real.">{GUESSED_MARK}</span>
        : null;
      const task = r.punch?.taskDetail
        ? <span className="report-task-detail" title={r.punch.taskDetail}>{r.punch.taskDetail}</span>
        : null;
      if (!guessed && !task) return <span className="text-muted">—</span>;
      return <span className="report-pct">{guessed}{task}</span>;
    },
  },
];

/**
 * The timesheet template on screen for a date range: a Summary view (the
 * "Monthly Summary" sheet) and a Daily view (the day sheets, one row per
 * employee per day). Export XLSX downloads the whole workbook.
 */
export default function TimesheetReport() {
  const [range, setRange] = useState(() => defaultRange('this-month'));
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const [view, setView] = useState<'summary' | 'daily'>('summary');
  const [search, setSearch] = useState('');
  const rangeProblem = rangeError(range, TIMESHEET_MAX_DAYS);
  const { data, isLoading, error } = useTimesheet(range.from, range.to, departmentId, rangeProblem === null);
  const lateTracking = data?.lateTracking ?? true;
  const columns = useMemo(() => dailyColumns(lateTracking), [lateTracking]);

  // The name search narrows both views on screen. The Excel
  // is always the whole template (everyone), whatever the search.
  const query = search.trim().toLowerCase();
  const employees = useMemo(
    () => (data?.employees ?? []).filter(e => !query || e.employeeName.toLowerCase().includes(query)),
    [data, query],
  );

  // Everyone on every day of the range, as in the Excel's day sheets.
  const dailyRows = useMemo<DayRow[]>(() => {
    if (!data) return [];
    const byKey = new Map(data.days.map(d => [`${d.employeeId}|${d.date}`, d]));
    const statusByKey = new Map(data.statuses.map(s => [`${s.employeeId}|${s.date}`, s]));
    return eachDay(data.from, data.to).flatMap(date => employees.map(e => ({
      key: `${e.employeeId}|${date}`,
      date,
      employeeName: e.employeeName,
      designation: e.designation,
      department: e.department,
      punch: byKey.get(`${e.employeeId}|${date}`) ?? null,
      status: statusByKey.get(`${e.employeeId}|${date}`) ?? null,
    })));
  }, [data, employees]);


  const download = async () => {
    if (!data) return;
    try {
      await downloadTimesheet(data);
    } catch (err) {
      showToast('error', errorMessage(err, 'Could not create the timesheet file.'));
    }
  };

  const loadError = rangeProblem ?? (error ? errorMessage(error, 'Could not load the timesheet.') : null);

  return (
    <ReportShell
      reportId="timesheet"
      filters={(
        <>
          <DateRangeFilter
            value={range}
            onChange={setRange}
            presets={['this-month', 'last-month']}
            maxDays={TIMESHEET_MAX_DAYS}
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
      onExport={download}
      exportDisabled={!data?.employees.length || rangeProblem !== null}
      summary={(
        <>
          {data && (
            <div className="card report-notice">
              <p>
                Summary and Daily match the Excel&apos;s sheets; days without a punch show Leave, Holiday, Weekly off
                or Absent. &quot;Clock-out guessed&quot; means the person forgot to clock out, so that day&apos;s hours aren&apos;t real.
              </p>
              {!lateTracking && (
                <p>Company work hours aren&apos;t set, so nobody is marked late. An admin can set them in company settings.</p>
              )}
            </div>
          )}
          <div className="report-day-tabs" role="group" aria-label="Timesheet view">
            <button type="button" className="report-day-tab" aria-pressed={view === 'summary'} onClick={() => setView('summary')}>
              Summary
            </button>
            <button type="button" className="report-day-tab" aria-pressed={view === 'daily'} onClick={() => setView('daily')}>
              Daily
            </button>
          </div>
        </>
      )}
    >
      {view === 'summary' ? (
        <ReportTable
          rows={employees}
          columns={SUMMARY_COLUMNS}
          rowKey={r => r.employeeId}
          loading={isLoading}
          error={loadError}
          emptyText={query ? `No employee matches "${search.trim()}".` : 'No employees to show.'}
          showTotals
          initialSort={{ key: 'name', dir: 'asc' }}
        />
      ) : (
        <ReportTable
          rows={dailyRows}
          columns={columns}
          rowKey={r => r.key}
          loading={isLoading}
          error={loadError}
          emptyText={query ? `No employee matches "${search.trim()}".` : 'No employees to show.'}
          showTotals
          initialSort={{ key: 'date', dir: 'asc' }}
        />
      )}
    </ReportShell>
  );
}
