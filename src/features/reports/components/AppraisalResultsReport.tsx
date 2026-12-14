'use client';
import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { errorMessage } from '@/lib/api';
import { useAppraisalResults, type AppraisalRow, type ReviewStatus } from '../api';
import { exportXlsx, type ReportColumn } from '../table';
import { axisTick, dayName, tooltipStyle } from '../chartStyle';
import ReportShell from './ReportShell';
import ReportTable from './ReportTable';
import DepartmentFilter from './DepartmentFilter';

// Same labels as the Performance page.
const CATEGORY_LABELS: Record<string, string> = {
  technical: 'Technical',
  communication: 'Communication',
  teamwork: 'Teamwork',
  ownership: 'Ownership',
  problem_solving: 'Problem solving',
};

const STATUS: Record<ReviewStatus, { label: string; badge: string }> = {
  draft: { label: 'Draft', badge: 'badge-neutral' },
  submitted: { label: 'Submitted', badge: 'badge-info' },
  acknowledged: { label: 'Acknowledged', badge: 'badge-success' },
};

const rating = (n: number | null | undefined) => (n === null || n === undefined ? '—' : n.toFixed(1));

export type RatingBand = 'below' | 'meets' | 'exceeds';

/** Calibration bands (out of 5): below 2.5 · 2.5–3.5 · above 3.5. Null = not rated yet. */
export function ratingBand(n: number | null | undefined): RatingBand | null {
  if (n === null || n === undefined) return null;
  if (n < 2.5) return 'below';
  if (n <= 3.5) return 'meets';
  return 'exceeds';
}

export const TOP_PERFORMER_MIN = 4;

const BANDS: { key: RatingBand; label: string; badge: string; fill: string }[] = [
  { key: 'below', label: 'Below expectations (< 2.5)', badge: 'badge-error', fill: 'var(--color-error)' },
  { key: 'meets', label: 'Meets expectations (2.5–3.5)', badge: 'badge-warning', fill: 'var(--color-warning)' },
  { key: 'exceeds', label: 'Exceeds expectations (> 3.5)', badge: 'badge-success', fill: 'var(--color-success)' },
];
const BAND_SHORT: Record<RatingBand, string> = { below: 'Below', meets: 'Meets', exceeds: 'Exceeds' };

export default function AppraisalResultsReport() {
  const [period, setPeriod] = useState<string | null>(null);
  const [includeDrafts, setIncludeDrafts] = useState(false);
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const { data, isLoading, error } = useAppraisalResults(period, includeDrafts, departmentId);

  const rows = useMemo(() => data?.rows ?? [], [data]);
  // Known categories in the Performance page's order; any others after them, A–Z.
  const categories = useMemo(() => {
    const known = Object.keys(CATEGORY_LABELS);
    const rank = (c: string) => (known.includes(c) ? known.indexOf(c) : known.length);
    return [...(data?.categories ?? [])].sort((x, y) => rank(x) - rank(y) || x.localeCompare(y));
  }, [data]);

  const columns = useMemo<ReportColumn<AppraisalRow>[]>(() => [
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
    { key: 'period', header: 'Period', value: r => r.period },
    { key: 'reviewer', header: 'Reviewer', value: r => r.reviewerName },
    {
      key: 'overall', header: 'Overall', value: r => r.overallRating, format: 'number',
      render: r => <strong>{rating(r.overallRating)}</strong>,
    },
    {
      key: 'band', header: 'Band', value: r => { const b = ratingBand(r.overallRating); return b ? BAND_SHORT[b] : null; },
      render: r => {
        const b = BANDS.find(x => x.key === ratingBand(r.overallRating));
        return b ? <span className={`badge ${b.badge}`}>{BAND_SHORT[b.key]}</span> : <span className="text-muted">—</span>;
      },
    },
    ...categories.map((c): ReportColumn<AppraisalRow> => ({
      key: `cat-${c}`,
      header: CATEGORY_LABELS[c] ?? c,
      value: r => r.categoryRatings[c],
      render: r => rating(r.categoryRatings[c]),
      format: 'number',
    })),
    {
      key: 'status', header: 'Status', value: r => STATUS[r.status].label,
      render: r => <span className={`badge ${STATUS[r.status].badge}`}>{STATUS[r.status].label}</span>,
    },
    { key: 'submitted', header: 'Submitted', value: r => r.submittedAt?.slice(0, 10), render: r => (r.submittedAt ? dayName(r.submittedAt.slice(0, 10)) : '—') },
  ], [categories]);

  const acknowledged = rows.filter(r => r.status === 'acknowledged').length;
  const topPerformers = rows.filter(r => r.overallRating !== null && r.overallRating >= TOP_PERFORMER_MIN).length;
  const bandCounts = BANDS.map(b => ({ ...b, count: rows.filter(r => ratingBand(r.overallRating) === b.key).length }));
  const below = bandCounts[0].count;
  const rated = bandCounts.reduce((s, b) => s + b.count, 0);

  return (
    <ReportShell
      reportId="appraisal-results"
      filters={(
        <>
          <select
            className="form-select report-select"
            aria-label="Review period"
            value={period ?? ''}
            onChange={e => setPeriod(e.target.value || null)}
          >
            <option value="">All periods</option>
            {(data?.periods ?? []).map(p => <option key={p} value={p}>{p}</option>)}
          </select>
          <DepartmentFilter value={departmentId} onChange={setDepartmentId} />
          <label className="report-check">
            <input type="checkbox" checked={includeDrafts} onChange={e => setIncludeDrafts(e.target.checked)} />
            Include drafts
          </label>
        </>
      )}
      onExport={() => exportXlsx(`appraisal_results${period ? `_${period}` : ''}`, 'Appraisal results', rows, columns)}
      exportDisabled={!rows.length}
      summary={data && (
        <>
        <div className="stat-grid">
          <div className="stat-card">
            <div className="stat-card-label">Reviews</div>
            <div className="stat-card-value">{rows.length}</div>
          </div>
          <div className="stat-card">
            <div className="stat-card-label">Average rating</div>
            <div className="stat-card-value">{rating(data.averageRating)}</div>
            <div className="stat-card-sub">out of 5</div>
          </div>
          <div className="stat-card">
            <div className="stat-card-label">Top performers</div>
            <div className="stat-card-value" style={{ color: topPerformers ? 'var(--color-success)' : undefined }}>{topPerformers}</div>
            <div className="stat-card-sub">rated {TOP_PERFORMER_MIN.toFixed(1)} or higher</div>
          </div>
          <div className="stat-card">
            <div className="stat-card-label">Below expectations</div>
            <div className="stat-card-value" style={{ color: below ? 'var(--color-error)' : undefined }}>{below}</div>
            <div className="stat-card-sub">rated under 2.5</div>
          </div>
          <div className="stat-card">
            <div className="stat-card-label">Acknowledged</div>
            <div className="stat-card-value">{acknowledged}</div>
            <div className="stat-card-sub">by the employee</div>
          </div>
        </div>
        {rated > 0 && (
          <div className="card report-chart">
            <h2 className="reports-section-title">Reviews per rating band</h2>
            <ResponsiveContainer width="100%" height={150}>
              <BarChart data={bandCounts} layout="vertical" margin={{ top: 4, right: 24, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--color-border)" />
                <XAxis type="number" allowDecimals={false} tick={axisTick} tickLine={false} />
                <YAxis type="category" dataKey="label" tick={axisTick} tickLine={false} axisLine={false} width={190} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--gray-light-hover)' }} formatter={v => [v, 'Reviews']} />
                <Bar dataKey="count" radius={[0, 4, 4, 0]} maxBarSize={22}>
                  {bandCounts.map(b => <Cell key={b.key} fill={b.fill} />)}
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
        rowKey={r => r.reviewId}
        loading={isLoading}
        error={error ? errorMessage(error, 'Could not load appraisal results.') : null}
        emptyText={includeDrafts ? 'No reviews match these filters.' : 'No submitted reviews match these filters.'}
        initialSort={{ key: 'overall', dir: 'desc' }}
        rowClassName={r => { const b = ratingBand(r.overallRating); return b ? `report-row-${b}` : undefined; }}
      />
    </ReportShell>
  );
}
