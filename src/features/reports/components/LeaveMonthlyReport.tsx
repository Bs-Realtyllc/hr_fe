'use client';
import { useMemo, useState } from 'react';
import { errorMessage } from '@/lib/api';
import { useLeaveMonthly, type LeaveMonthlyReport as Report, type LeaveMonthlyRow } from '../api';
import { exportPdf, exportXlsx, type ReportColumn } from '../table';
import ReportShell from './ReportShell';
import ReportTable from './ReportTable';
import DepartmentFilter from './DepartmentFilter';
import MonthFilter from './MonthFilter';

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Columns for the sheet: employee, (carried over, adjusted), one per month, days off,
 * unpaid, (earned, taken, left). Months that haven't started are left out.
 */
export function monthlyColumns(data: Pick<Report, 'keepsBalance' | 'monthsSoFar'>): ReportColumn<LeaveMonthlyRow>[] {
  const balance = data.keepsBalance;
  const months = MONTHS.slice(0, Math.max(data.monthsSoFar, 1));
  return [
    {
      key: 'name', header: 'Employee', value: r => r.employeeName,
      render: r => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.employeeName}</div>
          {r.department && <div className="text-muted" style={{ fontSize: 12 }}>{r.department}</div>}
        </div>
      ),
    },
    ...(balance
      ? [
          { key: 'carried', header: 'Carried over', value: (r: LeaveMonthlyRow) => r.carriedOver, format: 'number' as const, total: true },
          { key: 'adjusted', header: 'Adjusted', value: (r: LeaveMonthlyRow) => r.adjusted, format: 'number' as const, total: true },
        ]
      : []),
    ...months.map((m, i): ReportColumn<LeaveMonthlyRow> => ({
      key: `m${i}`,
      header: m,
      value: r => r.months[i],
      render: r => (r.months[i] ? r.months[i] : <span className="text-muted">·</span>),
      format: 'number',
      total: true,
    })),
    { key: 'daysOff', header: 'Days off', value: r => r.daysOff, format: 'number', total: true },
    {
      key: 'unpaid', header: 'Unpaid', value: r => r.unpaid, format: 'number', total: true,
      render: r => (r.unpaid ? <strong style={{ color: 'var(--color-error)' }}>{r.unpaid}</strong> : <span className="text-muted">0</span>),
    },
    ...(balance
      ? [
          { key: 'earned', header: 'Earned', value: (r: LeaveMonthlyRow) => r.earned, format: 'number' as const, total: true },
          { key: 'taken', header: 'Taken (paid)', value: (r: LeaveMonthlyRow) => r.taken, format: 'number' as const, total: true },
          {
            key: 'left', header: 'Left', value: (r: LeaveMonthlyRow) => r.remaining, format: 'number' as const, total: true,
            render: (r: LeaveMonthlyRow) => <strong style={{ color: (r.remaining ?? 0) <= 0 ? 'var(--color-error)' : undefined }}>{r.remaining}</strong>,
          },
        ]
      : []),
  ];
}

const sum = (xs: number[], to: number) => xs.slice(0, to).reduce((s, x) => s + x, 0);
const r1 = (n: number) => Math.round(n * 10) / 10;

/** One month of a row, like the company's monthly leave sheet. Balance figures are null for a type without a balance. */
export function monthFigures(row: LeaveMonthlyRow, month: number) {
  const earned = row.earnedMonths?.[month] ?? null;
  const adjusted = row.adjustedMonths?.[month] ?? null;
  const taken = row.paidMonths[month];
  let fromLastMonth: number | null = null;
  let remaining: number | null = null;
  if (row.earnedMonths && row.adjustedMonths && row.carriedOver != null) {
    // Carried over from last year, plus every earlier month's earning and adjustments, less the paid days taken.
    fromLastMonth = r1(row.carriedOver + sum(row.earnedMonths, month) + sum(row.adjustedMonths, month) - sum(row.paidMonths, month));
    remaining = r1(fromLastMonth + (earned ?? 0) + (adjusted ?? 0) - taken);
  }
  return { fromLastMonth, earned, adjusted, taken, unpaid: row.unpaidMonths[month], daysOff: row.months[month], remaining };
}

/** Columns for one month (0 = January): the sheet's "remaining from last month / taken this month / remaining", plus earned and unpaid. */
export function singleMonthColumns(data: Pick<Report, 'keepsBalance' | 'rows'>, month: number): ReportColumn<LeaveMonthlyRow>[] {
  const name: ReportColumn<LeaveMonthlyRow> = {
    key: 'name', header: 'Employee', value: r => r.employeeName,
    render: r => (
      <div>
        <div style={{ fontWeight: 600 }}>{r.employeeName}</div>
        {r.department && <div className="text-muted" style={{ fontSize: 12 }}>{r.department}</div>}
      </div>
    ),
  };
  const unpaid: ReportColumn<LeaveMonthlyRow> = {
    key: 'unpaid', header: 'Unpaid', value: r => monthFigures(r, month).unpaid, format: 'number', total: true,
    render: r => {
      const u = monthFigures(r, month).unpaid;
      return u ? <strong style={{ color: 'var(--color-error)' }}>{u}</strong> : <span className="text-muted">0</span>;
    },
  };
  if (!data.keepsBalance) {
    return [name, { key: 'daysOff', header: 'Days off this month', value: r => monthFigures(r, month).daysOff, format: 'number', total: true }, unpaid];
  }
  // Adjustments are rare, so their column only appears in a month that has some.
  const anyAdjusted = data.rows.some(r => (r.adjustedMonths?.[month] ?? 0) !== 0);
  return [
    name,
    { key: 'from', header: 'Remaining from last month', value: r => monthFigures(r, month).fromLastMonth, format: 'number', total: true },
    { key: 'earned', header: 'Earned this month', value: r => monthFigures(r, month).earned, format: 'number', total: true },
    ...(anyAdjusted
      ? [{ key: 'adjusted', header: 'Adjusted', value: (r: LeaveMonthlyRow) => monthFigures(r, month).adjusted, format: 'number' as const, total: true }]
      : []),
    { key: 'taken', header: 'Taken this month', value: r => monthFigures(r, month).taken, format: 'number', total: true },
    unpaid,
    {
      key: 'left', header: 'Remaining', value: r => monthFigures(r, month).remaining, format: 'number', total: true,
      render: r => {
        const left = monthFigures(r, month).remaining ?? 0;
        return <strong style={{ color: left <= 0 ? 'var(--color-error)' : undefined }}>{left}</strong>;
      },
    },
  ];
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Admin / lead: one leave type for a year, laid out like a monthly leave sheet. */
export default function LeaveMonthlyReport() {
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [leaveType, setLeaveType] = useState<string | null>(null);
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const [view, setView] = useState<'year' | 'month'>('year');
  /** 0 = January; null = the latest month that has started. */
  const [pickedMonth, setPickedMonth] = useState<number | null>(null);
  const { data, isLoading, error } = useLeaveMonthly(year, leaveType, departmentId);

  const lastMonth = Math.max((data?.monthsSoFar ?? 1) - 1, 0);
  const month = Math.min(pickedMonth ?? lastMonth, lastMonth);
  const columns = useMemo(
    () => (!data ? [] : view === 'month' ? singleMonthColumns(data, month) : monthlyColumns(data)),
    [data, view, month],
  );
  const exportCols = useMemo(
    () => [{ key: 'department', header: 'Department', value: (r: LeaveMonthlyRow) => r.department }, ...columns].sort((a, b) =>
      a.key === 'name' ? -1 : b.key === 'name' ? 1 : 0,
    ),
    [columns],
  );
  const rows = data?.rows ?? [];
  const years = Array.from({ length: 5 }, (_, i) => thisYear - i);
  const period = view === 'month' ? `${MONTH_NAMES[month]} ${year}` : String(year);
  const title = `${data?.leaveTypeName ?? 'Leave'} — ${period}`;

  return (
    <ReportShell
      reportId="leave-monthly"
      filters={(
        <>
          <select className="form-select report-select" aria-label="View" value={view} onChange={e => setView(e.target.value as 'year' | 'month')}>
            <option value="year">Whole year</option>
            <option value="month">Single month</option>
          </select>
          {view === 'month' ? (
            // Month and year together; a month that hasn't started yet snaps back to the latest one.
            <MonthFilter
              value={{ year, month: month + 1 }}
              onChange={v => {
                setYear(v.year);
                setPickedMonth(v.month - 1);
              }}
            />
          ) : (
            <select className="form-select report-select" aria-label="Year" value={year} onChange={e => setYear(Number(e.target.value))}>
              {years.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          )}
          <select
            className="form-select report-select"
            aria-label="Leave type"
            value={data?.leaveType ?? leaveType ?? ''}
            onChange={e => setLeaveType(e.target.value)}
          >
            {(data?.leaveTypes ?? []).map(t => <option key={t.key} value={t.key}>{t.name}</option>)}
          </select>
          <DepartmentFilter value={departmentId} onChange={setDepartmentId} />
        </>
      )}
      onExport={() => exportXlsx(`leave_${data?.leaveType ?? 'monthly'}_${period.replace(' ', '_')}`, title.slice(0, 31), rows, exportCols)}
      onExportPdf={() => exportPdf(
        `Monthly Leave: ${title}`,
        `${rows.length} employee${rows.length === 1 ? '' : 's'} · generated ${new Date().toLocaleDateString()}`,
        rows,
        exportCols,
        { totals: true, landscape: true },
      )}
      exportDisabled={!rows.length}
      summary={data && (
        <p className="text-muted report-period">
          {data.keepsBalance && view === 'month'
            ? 'Remaining = remaining from last month + earned this month (+ any adjustment) − taken this month. Unpaid days don’t come off the balance.'
            : data.keepsBalance
            ? 'Left = carried over + adjusted + earned − taken. Days beyond what was available are unpaid and don’t come off the balance.'
            : `${data.leaveTypeName} has no yearly balance; days beyond what's allowed each time (or all days, for an unpaid type) are unpaid.`}
        </p>
      )}
    >
      <ReportTable
        rows={rows}
        columns={columns}
        rowKey={r => r.employeeId}
        loading={isLoading}
        error={error ? errorMessage(error, 'Could not load the monthly leave report.') : null}
        emptyText="No employees match these filters."
        showTotals
        initialSort={{ key: 'name', dir: 'asc' }}
      />
    </ReportShell>
  );
}
