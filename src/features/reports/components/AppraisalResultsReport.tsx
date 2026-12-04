'use client';
import { useMemo, useState } from 'react';
import { errorMessage } from '@/lib/api';
import { useAppraisalResults, type AppraisalRow, type ReviewStatus } from '../api';
import { exportXlsx, type ReportColumn } from '../table';
import { dayName } from '../chartStyle';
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

export default function AppraisalResultsReport() {
  const [period, setPeriod] = useState<string | null>(null);
  const [includeDrafts, setIncludeDrafts] = useState(false);
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const { data, isLoading, error } = useAppraisalResults(period, includeDrafts, departmentId);

  const rows = useMemo(() => data?.rows ?? [], [data]);
  const categories = useMemo(() => data?.categories ?? [], [data]);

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
            <div className="stat-card-label">Acknowledged</div>
            <div className="stat-card-value">{acknowledged}</div>
            <div className="stat-card-sub">by the employee</div>
          </div>
        </div>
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
      />
    </ReportShell>
  );
}
