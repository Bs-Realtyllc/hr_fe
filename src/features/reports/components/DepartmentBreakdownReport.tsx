'use client';
import { useMemo, useState } from 'react';
import { errorMessage } from '@/lib/api';
import { useDepartmentBreakdown, type DepartmentBreakdownReport as Report } from '../api';
import { exportXlsx, type ReportColumn } from '../table';
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BAR_RADIUS, SERIES_1, SERIES_2, axisTick, dayName, tooltipStyle } from '../chartStyle';
import ReportShell from './ReportShell';
import ReportTable from './ReportTable';
import DateRangeFilter from './DateRangeFilter';
import { defaultRange, rangeError } from '../dateRange';
import DataGapsNotice from './DataGapsNotice';

type Row = Report['rows'][number];

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

const columns: ReportColumn<Row>[] = [
  { key: 'department', header: 'Department', value: r => r.department },
  { key: 'headcount', header: 'Headcount today', value: r => r.headcount, format: 'number', total: true },
  { key: 'joined', header: 'Joined', value: r => r.joined, format: 'number', total: true },
  { key: 'left', header: 'Left', value: r => r.left, format: 'number', total: true },
  {
    key: 'net', header: 'Net change', value: r => r.net, format: 'number', total: true,
    render: r => <span style={{ color: r.net < 0 ? 'var(--color-error)' : undefined }}>{signed(r.net)}</span>,
  },
];

export default function DepartmentBreakdownReport() {
  const [range, setRange] = useState(() => defaultRange('last-12-months'));
  const validRange = rangeError(range) === null;
  const { data, isLoading, error } = useDepartmentBreakdown(range.from, range.to, validRange);
  const rows = useMemo(() => data?.rows ?? [], [data]);
  // Chart only departments that had any movement; the table still lists all of them.
  const moved = useMemo(() => rows.filter(r => r.joined > 0 || r.left > 0), [rows]);

  return (
    <ReportShell
      reportId="department-breakdown"
      filters={<DateRangeFilter value={range} onChange={setRange} />}
      onExport={() => exportXlsx(`department_breakdown_${range.from}_to_${range.to}`, 'Departments', rows, columns)}
      exportDisabled={!rows.length}
      summary={data && (
        <>
          <p className="text-muted report-period">
            Joined and left between {dayName(data.from)} and {dayName(data.to)}
            {data.to === data.asOf ? ' (today)' : ''}. Headcount is as of today.
          </p>
          <DataGapsNotice gaps={data.dataGaps} />
          <div className="card report-chart">
            <h2 className="reports-section-title">Joined and left by department</h2>
            {moved.length === 0 ? (
              <p className="text-muted">Nobody joined or left in this range.</p>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <ComposedChart data={moved} margin={{ top: 8, right: 16, left: 0, bottom: 4 }} barGap={2}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
                  <XAxis dataKey="department" tick={axisTick} tickLine={false} interval={0} />
                  <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} width={36} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    cursor={{ fill: 'var(--gray-light-hover)' }}
                    formatter={(v, name) => [name === 'Net change' ? signed(Number(v)) : v, name]}
                  />
                  <Legend wrapperStyle={{ fontSize: 12, color: 'var(--color-text-body)' }} />
                  <Bar dataKey="joined" name="Joined" fill={SERIES_1} radius={BAR_RADIUS} maxBarSize={24} />
                  <Bar dataKey="left" name="Left" fill={SERIES_2} radius={BAR_RADIUS} maxBarSize={24} />
                  <Line
                    dataKey="net"
                    name="Net change"
                    type="monotone"
                    stroke="var(--color-text-h)"
                    strokeWidth={2}
                    dot={{ r: 3, fill: 'var(--color-text-h)' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </>
      )}
    >
      <ReportTable
        rows={rows}
        columns={columns}
        rowKey={r => r.department}
        loading={isLoading}
        error={!validRange ? rangeError(range) : error ? errorMessage(error, 'Could not load the department breakdown.') : null}
        emptyText="No employees yet."
        showTotals
        initialSort={{ key: 'headcount', dir: 'desc' }}
      />
    </ReportShell>
  );
}
