'use client';
import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { errorMessage } from '@/lib/api';
import { useOvertime, type OvertimeRow } from '../api';
import { exportXlsx, formatCell, type ReportColumn } from '../table';
import { SERIES_1, axisTick, tooltipStyle } from '../chartStyle';
import ReportShell from './ReportShell';
import ReportTable from './ReportTable';
import DepartmentFilter from './DepartmentFilter';
import MonthFilter, { currentMonth, monthLabel } from './MonthFilter';

const EXCEEDED_FILL = 'var(--color-error)';

/** 12.5 → '12.5 h', 40 → '40 h' */
export const hrs = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)} h`;

export default function OvertimeReport() {
  const [period, setPeriod] = useState(currentMonth);
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const [onlyExceeded, setOnlyExceeded] = useState(false);
  const { data, isLoading, error } = useOvertime(period.year, period.month, departmentId);
  const cap = data?.capHours ?? 40;

  const columns = useMemo<ReportColumn<OvertimeRow>[]>(() => [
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
    {
      key: 'hours', header: 'OT hours', value: r => r.hours, format: 'number', total: true,
      render: r => <strong style={{ color: r.exceeded ? 'var(--color-error)' : undefined }}>{hrs(r.hours)}</strong>,
    },
    { key: 'cap', header: 'Cap', value: () => cap, format: 'number', render: () => hrs(cap) },
    {
      key: 'over', header: 'Over cap by', value: r => r.overCapBy, format: 'number',
      render: r => (r.overCapBy > 0 ? hrs(r.overCapBy) : <span className="text-muted">—</span>),
    },
    {
      key: 'status', header: 'Status', value: r => (r.exceeded ? 'Exceeded' : 'Within cap'),
      render: r => (r.exceeded
        ? <span className="badge badge-error">Exceeded</span>
        : <span className="badge badge-success">Within cap</span>),
    },
    {
      key: 'pending', header: 'Pending approval', value: r => r.pendingHours, format: 'number', total: true,
      render: r => (r.pendingHours > 0 ? hrs(r.pendingHours) : <span className="text-muted">—</span>),
    },
    {
      key: 'awaiting', header: 'Planned, not reconciled', value: r => r.awaitingHours, format: 'number', total: true,
      render: r => (r.awaitingHours > 0 ? hrs(r.awaitingHours) : <span className="text-muted">—</span>),
    },
  ], [cap]);

  const allRows = useMemo(() => data?.rows ?? [], [data]);
  const rows = useMemo(() => (onlyExceeded ? allRows.filter(r => r.exceeded) : allRows), [allRows, onlyExceeded]);
  // The chart shows only people with approved hours; pending-only rows stay in the table.
  const chartRows = useMemo(() => allRows.filter(r => r.hours > 0), [allRows]);

  const totalHours = allRows.reduce((s, r) => s + r.hours, 0);
  const exceededCount = allRows.filter(r => r.exceeded).length;
  const top = chartRows[0];

  return (
    <ReportShell
      reportId="overtime"
      filters={(
        <>
          <MonthFilter value={period} onChange={setPeriod} />
          <DepartmentFilter value={departmentId} onChange={setDepartmentId} />
          <label className="report-check">
            <input type="checkbox" checked={onlyExceeded} onChange={e => setOnlyExceeded(e.target.checked)} />
            Only over the cap
          </label>
        </>
      )}
      onExport={() => exportXlsx(
        `overtime_${period.year}_${String(period.month).padStart(2, '0')}`,
        `Overtime ${monthLabel(period)}`,
        rows,
        [...columns, { key: 'designation', header: 'Designation', value: r => r.designation }],
      )}
      exportDisabled={!rows.length}
      summary={data && (
        <>
          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-card-label">Approved OT hours</div>
              <div className="stat-card-value">{hrs(Math.round(totalHours * 10) / 10)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Over the {cap} h cap</div>
              <div className="stat-card-value" style={{ color: exceededCount ? 'var(--color-error)' : undefined }}>
                {exceededCount}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Most overtime</div>
              <div className="stat-card-value report-stat-text">{top ? top.employeeName : '—'}</div>
              {top && <div className="stat-card-sub">{hrs(top.hours)}</div>}
            </div>
          </div>

          <div className="card report-notice">
            <p>
              Approved overtime with a work date in {monthLabel(period)}, against a cap of {cap} hours per person per
              month. Planned overtime counts once it is reconciled against clocked hours. Pending requests and planned
              hours not yet reconciled are shown separately and don&apos;t count toward the cap.
            </p>
          </div>

          {chartRows.length > 0 && (
            <div className="card report-chart">
              <h2 className="reports-section-title">Approved overtime per employee (hours)</h2>
              <ResponsiveContainer width="100%" height={Math.max(200, chartRows.length * 36 + 40)}>
                <BarChart data={chartRows} layout="vertical" margin={{ top: 16, right: 24, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--color-border)" />
                  <XAxis
                    type="number"
                    tick={axisTick}
                    tickLine={false}
                    domain={[0, (max: number) => Math.ceil(Math.max(max, cap) * 1.1)]}
                  />
                  <YAxis type="category" dataKey="employeeName" tick={axisTick} tickLine={false} axisLine={false} width={130} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    cursor={{ fill: 'var(--gray-light-hover)' }}
                    formatter={v => [hrs(Number(v)), 'Approved OT']}
                  />
                  <ReferenceLine
                    x={cap}
                    stroke={EXCEEDED_FILL}
                    strokeDasharray="4 4"
                    label={{ value: `Cap ${cap} h`, position: 'top', fontSize: 11, fill: 'var(--color-text-muted)' }}
                  />
                  <Bar dataKey="hours" radius={[0, 4, 4, 0]} maxBarSize={22}>
                    {chartRows.map(r => <Cell key={r.employeeId} fill={r.exceeded ? EXCEEDED_FILL : SERIES_1} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </>
      )}
    >
      <ReportTable
        rows={rows}
        columns={columns}
        rowKey={r => r.employeeId}
        loading={isLoading}
        error={error ? errorMessage(error, 'Could not load the overtime report.') : null}
        emptyText={onlyExceeded ? 'Nobody is over the cap this month.' : `No overtime requests for ${monthLabel(period)}.`}
        showTotals
        initialSort={{ key: 'hours', dir: 'desc' }}
      />
    </ReportShell>
  );
}
