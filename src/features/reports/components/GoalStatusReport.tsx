'use client';
import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { errorMessage } from '@/lib/api';
import { useGoalStatus, type GoalCategory, type GoalStatusPeriod } from '../api';
import { exportXlsx, formatCell, type ReportColumn } from '../table';
import { axisTick, tooltipStyle } from '../chartStyle';
import ReportShell from './ReportShell';
import ReportTable from './ReportTable';
import DepartmentFilter from './DepartmentFilter';

// Outcome is a status, so it uses the status colours (not the series palette),
// always alongside the legend and the table.
const OUTCOMES = [
  { key: 'achieved', label: 'Achieved', color: 'var(--color-success)' },
  { key: 'inProgress', label: 'In progress', color: 'var(--gray-light-active)' },
  { key: 'missed', label: 'Missed', color: 'var(--color-error)' },
] as const;

const columns: ReportColumn<GoalStatusPeriod>[] = [
  { key: 'period', header: 'Period (due date)', value: r => r.period },
  { key: 'total', header: 'Goals', value: r => r.total, format: 'number', total: true },
  { key: 'achieved', header: 'Achieved', value: r => r.achieved, format: 'number', total: true },
  { key: 'inProgress', header: 'In progress', value: r => r.inProgress, format: 'number', total: true },
  { key: 'atRisk', header: '…of which at risk', value: r => r.atRisk, format: 'number', total: true },
  { key: 'missed', header: 'Missed', value: r => r.missed, format: 'number', total: true },
  { key: 'pct', header: 'Achieved %', value: r => r.achievedPct, format: 'percent' },
];

export default function GoalStatusReport() {
  const [category, setCategory] = useState<GoalCategory | null>(null);
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const { data, isLoading, error } = useGoalStatus(category, departmentId);

  const periods = useMemo(() => data?.periods ?? [], [data]);
  const sum = (k: keyof GoalStatusPeriod) => periods.reduce((s, p) => s + (p[k] as number), 0);
  const total = sum('total');

  return (
    <ReportShell
      reportId="goal-status"
      filters={(
        <>
          <select
            className="form-select report-select"
            aria-label="Goal category"
            value={category ?? ''}
            onChange={e => setCategory((e.target.value || null) as GoalCategory | null)}
          >
            <option value="">All categories</option>
            <option value="individual">Individual</option>
            <option value="team">Team</option>
            <option value="company">Company</option>
          </select>
          <DepartmentFilter value={departmentId} onChange={setDepartmentId} />
        </>
      )}
      onExport={() => exportXlsx('goal_status', 'Goal status', periods, columns)}
      exportDisabled={!periods.length}
      summary={data && (
        <>
          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-card-label">Goals</div>
              <div className="stat-card-value">{total}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Achieved</div>
              <div className="stat-card-value">{total ? formatCell((sum('achieved') / total) * 100, 'percent') : '—'}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">At risk</div>
              <div className="stat-card-value">{sum('atRisk')}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Missed</div>
              <div className="stat-card-value">{sum('missed')}</div>
            </div>
          </div>
          <div className="card report-notice">
            <p>
              Goals are grouped by the half-year of their due date (e.g. 2026-H1 = January–June), the same periods
              used for reviews. &quot;In progress&quot; includes goals not started yet and goals at risk.
            </p>
          </div>
          {periods.length > 0 && (
            <div className="card report-chart">
              <h2 className="reports-section-title">Goal outcome by period</h2>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={periods} stackOffset="expand" margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
                  <XAxis dataKey="period" tick={axisTick} tickLine={false} />
                  <YAxis tickFormatter={v => `${Math.round(Number(v) * 100)}%`} tick={axisTick} tickLine={false} axisLine={false} width={44} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    cursor={{ fill: 'var(--gray-light-hover)' }}
                    formatter={(v, name, item) => {
                      const p = item?.payload as GoalStatusPeriod | undefined;
                      const pct = p?.total ? Math.round((Number(v) / p.total) * 100) : 0;
                      return [`${v} (${pct}%)`, name];
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12, color: 'var(--color-text-body)' }} />
                  {OUTCOMES.map(o => (
                    <Bar key={o.key} dataKey={o.key} name={o.label} stackId="outcome" fill={o.color} stroke="var(--color-surface)" strokeWidth={2} maxBarSize={56} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </>
      )}
    >
      <ReportTable
        rows={periods}
        columns={columns}
        rowKey={r => r.period}
        loading={isLoading}
        error={error ? errorMessage(error, 'Could not load goal status.') : null}
        emptyText="No goals match these filters."
        showTotals
      />
    </ReportShell>
  );
}
