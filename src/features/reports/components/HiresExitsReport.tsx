'use client';
import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { errorMessage } from '@/lib/api';
import { useHiresExits, type ExitRow, type HireRow, type HiresExitsReport as Report } from '../api';
import { exportXlsx, type ReportColumn } from '../table';
import { BAR_RADIUS, SERIES_1, SERIES_2, axisTick, dayName, monthName, tooltipStyle } from '../chartStyle';
import ReportShell from './ReportShell';
import ReportTable from './ReportTable';
import DepartmentFilter from './DepartmentFilter';
import DateRangeFilter from './DateRangeFilter';
import { defaultRange, rangeError } from '../dateRange';
import DataGapsNotice from './DataGapsNotice';

type TrendRow = Report['trend'][number];

const EXIT_TYPE: Record<string, string> = {
  resignation: 'Resignation',
  termination: 'Termination',
  end_of_contract: 'End of contract',
  non_renewal: 'Non-renewal',
};

const personColumn = <R extends HireRow>(): ReportColumn<R> => ({
  key: 'name', header: 'Employee', value: r => r.employeeName,
  render: r => (
    <div>
      <div style={{ fontWeight: 600 }}>{r.employeeName}</div>
      {r.designation && <div className="text-muted" style={{ fontSize: 12 }}>{r.designation}</div>}
    </div>
  ),
});

const hireColumns: ReportColumn<HireRow>[] = [
  personColumn<HireRow>(),
  { key: 'department', header: 'Department', value: r => r.department },
  { key: 'date', header: 'Start date', value: r => r.date, render: r => dayName(r.date) },
];

const exitColumns: ReportColumn<ExitRow>[] = [
  personColumn<ExitRow>(),
  { key: 'department', header: 'Department', value: r => r.department },
  { key: 'date', header: 'Last working day', value: r => r.date, render: r => dayName(r.date) },
  { key: 'type', header: 'Exit type', value: r => (r.exitType ? EXIT_TYPE[r.exitType] ?? r.exitType : null) },
];

const trendColumns: ReportColumn<TrendRow>[] = [
  { key: 'month', header: 'Month', value: r => r.month, render: r => monthName(r.month) },
  { key: 'hires', header: 'Hires', value: r => r.hires, format: 'number', total: true },
  { key: 'exits', header: 'Exits', value: r => r.exits, format: 'number', total: true },
  { key: 'net', header: 'Net change', value: r => r.net, format: 'number', total: true },
];

export default function HiresExitsReport() {
  const [range, setRange] = useState(() => defaultRange('last-12-months'));
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const validRange = rangeError(range) === null;
  const { data, isLoading, error } = useHiresExits(range.from, range.to, departmentId, validRange);

  const trend = useMemo(() => data?.trend ?? [], [data]);
  const hires = useMemo(() => data?.hires ?? [], [data]);
  const exits = useMemo(() => data?.exits ?? [], [data]);
  const errorText = !validRange
    ? rangeError(range)
    : error ? errorMessage(error, 'Could not load hires and exits.') : null;
  // A range entirely in the future: nothing can have happened yet.
  const notStarted = !!data && data.from > data.to;
  const net = hires.length - exits.length;

  return (
    <ReportShell
      reportId="hires-exits"
      filters={(
        <>
          <DateRangeFilter value={range} onChange={setRange} />
          <DepartmentFilter value={departmentId} onChange={setDepartmentId} />
        </>
      )}
      onExport={() => exportXlsx(`hires_exits_${range.from}_to_${range.to}`, 'Hires and exits', trend, trendColumns)}
      exportDisabled={!trend.length}
      summary={data && (
        <>
          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-card-label">Hires</div>
              <div className="stat-card-value">{hires.length}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Exits</div>
              <div className="stat-card-value">{exits.length}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Net change</div>
              <div className="stat-card-value">{net > 0 ? `+${net}` : net}</div>
              <div className="stat-card-sub">
                {notStarted ? 'This range hasn\'t started yet' : `${dayName(data.from)} – ${dayName(data.to)}`}
              </div>
            </div>
          </div>
          <DataGapsNotice gaps={data.dataGaps} />
          {trend.length > 0 && <div className="card report-chart">
            <h2 className="reports-section-title">Hires and exits by month</h2>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={trend} margin={{ top: 8, right: 16, left: 0, bottom: 4 }} barGap={2}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
                <XAxis dataKey="month" tickFormatter={monthName} tick={axisTick} tickLine={false} />
                <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} width={36} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--gray-light-hover)' }} labelFormatter={l => monthName(String(l))} />
                <Legend wrapperStyle={{ fontSize: 12, color: 'var(--color-text-body)' }} />
                <Bar dataKey="hires" name="Hires" fill={SERIES_1} radius={BAR_RADIUS} maxBarSize={24} />
                <Bar dataKey="exits" name="Exits" fill={SERIES_2} radius={BAR_RADIUS} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>}
        </>
      )}
    >
      <div className="report-two-col">
        <section>
          <h2 className="reports-section-title">Joined ({hires.length})</h2>
          <ReportTable
            rows={hires} columns={hireColumns} rowKey={r => r.employeeId}
            loading={isLoading} error={errorText} emptyText="Nobody joined in this period."
          />
        </section>
        <section>
          <h2 className="reports-section-title">Left ({exits.length})</h2>
          <ReportTable
            rows={exits} columns={exitColumns} rowKey={r => r.employeeId}
            loading={isLoading} error={errorText} emptyText="Nobody left in this period."
          />
        </section>
      </div>
      <section className="reports-section" style={{ marginTop: 20 }}>
        <h2 className="reports-section-title">Month by month</h2>
        <ReportTable rows={trend} columns={trendColumns} rowKey={r => r.month} loading={isLoading} error={errorText} showTotals />
      </section>
    </ReportShell>
  );
}
