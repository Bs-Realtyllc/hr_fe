'use client';
import { useMemo, useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { errorMessage } from '@/lib/api';
import { useHeadcount, type HeadcountPoint } from '../api';
import { exportXlsx, type ReportColumn } from '../table';
import { SINGLE_SERIES, axisTick, monthName, tooltipStyle } from '../chartStyle';
import ReportShell from './ReportShell';
import ReportTable from './ReportTable';
import DepartmentFilter from './DepartmentFilter';

const PERIODS = [6, 12, 24];

type DeptRow = { department: string; count: number; share: number };

const deptColumns: ReportColumn<DeptRow>[] = [
  { key: 'department', header: 'Department', value: r => r.department },
  { key: 'count', header: 'Employees', value: r => r.count, format: 'number', total: true },
  { key: 'share', header: 'Share', value: r => r.share, format: 'percent' },
];

const trendColumns: ReportColumn<HeadcountPoint>[] = [
  { key: 'month', header: 'Month', value: r => r.month, render: r => monthName(r.month) },
  { key: 'headcount', header: 'Headcount (month end)', value: r => r.headcount, format: 'number' },
  { key: 'hires', header: 'Hires', value: r => r.hires, format: 'number', total: true },
  { key: 'exits', header: 'Exits', value: r => r.exits, format: 'number', total: true },
];

export default function HeadcountReport() {
  const [months, setMonths] = useState(12);
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const { data, isLoading, error } = useHeadcount(months, departmentId);

  const trend = useMemo(() => data?.trend ?? [], [data]);
  const deptRows = useMemo<DeptRow[]>(() => {
    const total = data?.current.total ?? 0;
    return (data?.current.byDepartment ?? []).map(d => ({
      ...d,
      share: total ? (d.count / total) * 100 : 0,
    }));
  }, [data]);

  const rankedDepts = useMemo(
    () => [...deptRows]
      .sort((a, b) => b.count - a.count || a.department.localeCompare(b.department))
      .map(d => ({ ...d, label: `${d.count} · ${d.share.toFixed(0)}%` })),
    [deptRows],
  );

  const hires = trend.reduce((s, p) => s + p.hires, 0);
  const exits = trend.reduce((s, p) => s + p.exits, 0);
  const net = hires - exits;
  const gaps = data?.dataGaps;
  const errorText = error ? errorMessage(error, 'Could not load the headcount report.') : null;

  return (
    <ReportShell
      reportId="headcount"
      filters={(
        <>
          <select
            className="form-select report-select"
            aria-label="Period"
            value={months}
            onChange={e => setMonths(Number(e.target.value))}
          >
            {PERIODS.map(p => <option key={p} value={p}>Last {p} months</option>)}
          </select>
          <DepartmentFilter value={departmentId} onChange={setDepartmentId} />
        </>
      )}
      onExport={() => exportXlsx(`headcount_${data?.asOf ?? ''}`, 'Headcount', trend, trendColumns)}
      exportDisabled={!trend.length}
      summary={data && (
        <>
          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-card-label">Current headcount</div>
              <div className="stat-card-value">{data.current.total}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Hires ({months} mo)</div>
              <div className="stat-card-value">{hires}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Exits ({months} mo)</div>
              <div className="stat-card-value">{exits}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Net change ({months} mo)</div>
              <div className="stat-card-value">{net > 0 ? `+${net}` : net}</div>
            </div>
          </div>

          {gaps && (gaps.missingStartDate > 0 || gaps.missingExitDate > 0) && (
            <div className="card report-notice">
              {gaps.missingStartDate > 0 && (
                <p>
                  <strong>{gaps.missingStartDate}</strong> {gaps.missingStartDate === 1 ? 'employee has' : 'employees have'} no
                  start date, so they are counted in every month. Add start dates in their profiles for an accurate trend.
                </p>
              )}
              {gaps.missingExitDate > 0 && (
                <p>
                  <strong>{gaps.missingExitDate}</strong> terminated {gaps.missingExitDate === 1 ? 'employee has' : 'employees have'} no
                  recorded exit date (no completed offboarding), so they are left out of the trend.
                </p>
              )}
            </div>
          )}

          {deptRows.length > 0 && (
            <div className="card report-chart">
              <h2 className="reports-section-title">Headcount by department (today)</h2>
              {/* Ranked bars rather than a donut: close counts are easy to compare along one baseline. */}
              <ResponsiveContainer width="100%" height={Math.max(140, rankedDepts.length * 36 + 24)}>
                <BarChart data={rankedDepts} layout="vertical" margin={{ top: 4, right: 72, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--color-border)" />
                  <XAxis type="number" allowDecimals={false} tick={axisTick} tickLine={false} />
                  <YAxis type="category" dataKey="department" tick={axisTick} tickLine={false} axisLine={false} width={120} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    cursor={{ fill: 'var(--gray-light-hover)' }}
                    formatter={(v, _n, item) => [`${v} (${(item.payload as DeptRow).share.toFixed(0)}%)`, 'Employees']}
                  />
                  <Bar dataKey="count" fill={SINGLE_SERIES} radius={[0, 4, 4, 0]} maxBarSize={22}>
                    <LabelList dataKey="label" position="right" style={{ fontSize: 11, fill: 'var(--color-text-body)' }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="card report-chart">
            <h2 className="reports-section-title">Headcount at month end</h2>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={trend} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
                <XAxis dataKey="month" tickFormatter={monthName} tick={axisTick} tickLine={false} />
                <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} width={36} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  labelFormatter={label => monthName(String(label))}
                  formatter={value => [value, 'Headcount']}
                />
                <Line
                  type="monotone"
                  dataKey="headcount"
                  stroke="var(--color-primary)"
                  strokeWidth={2}
                  dot={{ r: 4, strokeWidth: 2, fill: 'var(--color-surface)' }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    >
      <div className="report-two-col">
        <section>
          <h2 className="reports-section-title">By department (today)</h2>
          <ReportTable
            rows={deptRows}
            columns={deptColumns}
            rowKey={r => r.department}
            loading={isLoading}
            error={errorText}
            emptyText="No employees match these filters."
            showTotals
            initialSort={{ key: 'count', dir: 'desc' }}
          />
        </section>
        <section>
          <h2 className="reports-section-title">Month by month</h2>
          <ReportTable
            rows={trend}
            columns={trendColumns}
            rowKey={r => r.month}
            loading={isLoading}
            error={errorText}
            showTotals
          />
        </section>
      </div>
    </ReportShell>
  );
}
