'use client';
import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { errorMessage } from '@/lib/api';
import { useTenure, type TenureRow } from '../api';
import { exportXlsx, type ReportColumn } from '../table';
import { BAR_RADIUS, SINGLE_SERIES, axisTick, dayName, tooltipStyle } from '../chartStyle';
import ReportShell from './ReportShell';
import ReportTable from './ReportTable';
import DepartmentFilter from './DepartmentFilter';

export default function TenureReport() {
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const { data, isLoading, error } = useTenure(departmentId);

  const rows = useMemo(() => data?.rows ?? [], [data]);
  const bandLabel = useMemo(
    () => Object.fromEntries((data?.bands ?? []).map(b => [b.key, b.label])),
    [data],
  );
  // The chart shows the four real bands; "No start date" is a tile, not a bar.
  const chartBands = (data?.bands ?? []).filter(b => b.key !== 'unknown');
  const unknown = data?.bands.find(b => b.key === 'unknown')?.count ?? 0;

  const columns = useMemo<ReportColumn<TenureRow>[]>(() => [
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
    { key: 'start', header: 'Start date', value: r => r.startDate, render: r => (r.startDate ? dayName(r.startDate) : '—') },
    { key: 'years', header: 'Years', value: r => r.years, format: 'number' },
    { key: 'band', header: 'Band', value: r => bandLabel[r.band] ?? r.band },
  ], [bandLabel]);

  return (
    <ReportShell
      reportId="tenure"
      filters={<DepartmentFilter value={departmentId} onChange={setDepartmentId} />}
      onExport={() => exportXlsx(`tenure_${data?.asOf ?? ''}`, 'Tenure', rows, columns)}
      exportDisabled={!rows.length}
      summary={data && (
        <>
          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-card-label">Employees</div>
              <div className="stat-card-value">{rows.length}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Average tenure</div>
              <div className="stat-card-value">{data.averageYears === null ? '—' : `${data.averageYears} yrs`}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">No start date</div>
              <div className="stat-card-value">{unknown}</div>
              <div className="stat-card-sub">Not in the chart or average</div>
            </div>
          </div>
          <div className="card report-chart">
            <h2 className="reports-section-title">Employees by tenure</h2>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={chartBands} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
                <XAxis dataKey="label" tick={axisTick} tickLine={false} />
                <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} width={36} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--gray-light-hover)' }} formatter={v => [v, 'Employees']} />
                <Bar dataKey="count" fill={SINGLE_SERIES} radius={BAR_RADIUS} maxBarSize={56} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    >
      <ReportTable
        rows={rows}
        columns={columns}
        rowKey={r => r.employeeId}
        loading={isLoading}
        error={error ? errorMessage(error, 'Could not load the tenure report.') : null}
        emptyText="No employees match these filters."
        initialSort={{ key: 'years', dir: 'desc' }}
      />
    </ReportShell>
  );
}
