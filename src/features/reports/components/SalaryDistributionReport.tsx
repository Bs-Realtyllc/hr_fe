'use client';
import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { errorMessage } from '@/lib/api';
import { useSalaryDistribution, type SalaryDistributionReport as Report } from '../api';
import { exportXlsx, formatCell, type ReportColumn } from '../table';
import { BAR_RADIUS, SINGLE_SERIES, axisTick, tooltipStyle } from '../chartStyle';
import ReportShell from './ReportShell';
import ReportTable from './ReportTable';
import DepartmentFilter from './DepartmentFilter';

type Bin = Report['bins'][number] & { label: string };

/** 120000 → '120k' */
const short = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));

const columns: ReportColumn<Bin>[] = [
  { key: 'range', header: 'Monthly salary', value: r => r.from, render: r => `Rs. ${r.from.toLocaleString()} – ${r.to.toLocaleString()}` },
  { key: 'count', header: 'Employees', value: r => r.count, format: 'number', total: true },
];

const exportColumns: ReportColumn<Bin>[] = [
  { key: 'from', header: 'From (Rs.)', value: r => r.from },
  { key: 'to', header: 'To (Rs.)', value: r => r.to },
  { key: 'count', header: 'Employees', value: r => r.count },
];

export default function SalaryDistributionReport() {
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const { data, isLoading, error } = useSalaryDistribution(departmentId);

  const bins = useMemo<Bin[]>(
    () => (data?.bins ?? []).map(b => ({ ...b, label: `${short(b.from)}–${short(b.to)}` })),
    [data],
  );
  const stats = data?.stats;

  return (
    <ReportShell
      reportId="salary-distribution"
      filters={<DepartmentFilter value={departmentId} onChange={setDepartmentId} />}
      onExport={() => exportXlsx('salary_distribution', 'Salary distribution', bins, exportColumns)}
      exportDisabled={!bins.length}
      summary={stats && (
        <>
          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-card-label">Median</div>
              <div className="stat-card-value">{formatCell(stats.median, 'money')}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Average</div>
              <div className="stat-card-value">{formatCell(stats.average, 'money')}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Range</div>
              <div className="stat-card-value report-stat-text">
                {stats.min === null ? '—' : `${formatCell(stats.min, 'money')} – ${formatCell(stats.max, 'money')}`}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Employees counted</div>
              <div className="stat-card-value">{stats.count}</div>
              {data.missingSalary > 0 && <div className="stat-card-sub">{data.missingSalary} with no salary set</div>}
            </div>
          </div>
          <div className="card report-notice">
            <p>
              Current monthly salaries (weekly and bi-weekly pay converted to monthly). Counts only — no names
              are shown. Employees with no salary set are left out.
            </p>
          </div>
          {bins.length > 0 && (
            <div className="card report-chart">
              <h2 className="reports-section-title">Employees per salary band (Rs.)</h2>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={bins} margin={{ top: 8, right: 16, left: 0, bottom: 4 }} barCategoryGap={2}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
                  <XAxis dataKey="label" tick={axisTick} tickLine={false} />
                  <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} width={36} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    cursor={{ fill: 'var(--gray-light-hover)' }}
                    labelFormatter={(_, p) => {
                      const b = p?.[0]?.payload as Bin | undefined;
                      return b ? `Rs. ${b.from.toLocaleString()} – ${b.to.toLocaleString()}` : '';
                    }}
                    formatter={v => [v, 'Employees']}
                  />
                  <Bar dataKey="count" fill={SINGLE_SERIES} radius={BAR_RADIUS} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </>
      )}
    >
      <ReportTable
        rows={bins}
        columns={columns}
        rowKey={r => r.from}
        loading={isLoading}
        error={error ? errorMessage(error, 'Could not load the salary distribution.') : null}
        emptyText="No salaries are set for these employees yet."
        showTotals
      />
    </ReportShell>
  );
}
