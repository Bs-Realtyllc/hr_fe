'use client';
import { useMemo, useState } from 'react';
import { errorMessage } from '@/lib/api';
import { useTaxSummary, type TaxSummaryRow } from '../api';
import { columnTotals, exportPdf, exportXlsx, formatCell, type ReportColumn } from '../table';
import ReportShell from './ReportShell';
import ReportTable from './ReportTable';
import DepartmentFilter from './DepartmentFilter';
import MonthFilter, { currentMonth, monthLabel } from './MonthFilter';

const columns: ReportColumn<TaxSummaryRow>[] = [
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
    key: 'pan', header: 'PAN', value: r => r.panNo,
    render: r => (r.panNo ? r.panNo : <span className="badge badge-error">Missing</span>),
  },
  { key: 'gross', header: 'Monthly gross', value: r => r.monthlyGross, format: 'money', total: true },
  { key: 'annualGross', header: 'Annualised gross', value: r => r.annualisedGross, format: 'money', total: true },
  {
    key: 'tds', header: 'Monthly TDS', value: r => r.monthlyTds, format: 'money', total: true,
    render: r => <strong>{formatCell(r.monthlyTds, 'money')}</strong>,
  },
  { key: 'annualTds', header: 'Est. annual TDS', value: r => r.estimatedAnnualTds, format: 'money', total: true },
  {
    key: 'source', header: 'TDS source', value: r => (r.taxSource === 'profile' ? 'Tax profile' : 'Estimated'),
    render: r => (r.taxSource === 'profile'
      ? <span className="badge badge-success">Tax profile</span>
      : <span className="badge badge-warning">Estimated</span>),
  },
];

// IRD's eTDS upload needs PAN, so the export leads with it.
const exportColumns: ReportColumn<TaxSummaryRow>[] = [
  { key: 'pan', header: 'PAN', value: r => r.panNo },
  { key: 'name', header: 'Employee', value: r => r.employeeName },
  { key: 'designation', header: 'Designation', value: r => r.designation },
  ...columns.slice(1).filter(c => c.key !== 'pan'),
];

/** Whole days from today (local) until an AD 'YYYY-MM-DD' date; negative once it has passed. */
export function daysUntil(date: string, today = new Date()): number {
  const [y, m, d] = date.split('-').map(Number);
  const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((Date.UTC(y, m - 1, d) - start) / 86_400_000);
}

/** Card colour: red once passed, amber within 7 days (guide rule), plain otherwise. */
export function dueTone(days: number): 'overdue' | 'soon' | 'later' {
  if (days < 0) return 'overdue';
  if (days <= 7) return 'soon';
  return 'later';
}

const adDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export default function TaxSummaryReport() {
  const [period, setPeriod] = useState(currentMonth);
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const [onlyMissingPan, setOnlyMissingPan] = useState(false);
  const { data, isLoading, error } = useTaxSummary(period.year, period.month, departmentId);

  const allRows = useMemo(() => data?.rows ?? [], [data]);
  const rows = useMemo(() => (onlyMissingPan ? allRows.filter(r => !r.panNo) : allRows), [allRows, onlyMissingPan]);
  const totals = useMemo(() => columnTotals(allRows, columns), [allRows]);
  const missingPan = allRows.filter(r => !r.panNo).length;
  const estimated = allRows.filter(r => r.taxSource === 'estimate').length;
  const fileName = `tax_summary_${period.year}_${String(period.month).padStart(2, '0')}`;
  const etds = data?.etds;
  const daysLeft = etds ? daysUntil(etds.dueDate) : 0;
  const tone = dueTone(daysLeft);
  const dueColor = tone === 'overdue' ? 'var(--color-error)' : tone === 'soon' ? 'var(--color-warning)' : undefined;
  let dueSub = '';
  if (etds) {
    if (daysLeft < 0) dueSub = `${adDate(etds.dueDate)} · passed ${-daysLeft} day${daysLeft === -1 ? '' : 's'} ago`;
    else if (daysLeft === 0) dueSub = `${adDate(etds.dueDate)} · due today`;
    else dueSub = `${adDate(etds.dueDate)} · in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`;
  }

  return (
    <ReportShell
      reportId="tax-summary"
      filters={(
        <>
          <MonthFilter value={period} onChange={setPeriod} />
          <DepartmentFilter value={departmentId} onChange={setDepartmentId} />
          <label className="report-check">
            <input type="checkbox" checked={onlyMissingPan} onChange={e => setOnlyMissingPan(e.target.checked)} />
            Only missing PAN
          </label>
        </>
      )}
      onExport={() => exportXlsx(fileName, `TDS ${monthLabel(period)}`, rows, exportColumns)}
      onExportPdf={() => exportPdf(
        `Tax Summary (TDS) — ${monthLabel(period)}`,
        `${rows.length} employee${rows.length === 1 ? '' : 's'} · live figures, generated ${new Date().toLocaleDateString()}`,
        rows,
        exportColumns,
        { totals: true, landscape: true },
      )}
      exportDisabled={!rows.length}
      summary={data && (
        <>
          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-card-label">TDS this month</div>
              <div className="stat-card-value">{formatCell(totals.tds, 'money')}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Estimated annual TDS</div>
              <div className="stat-card-value">{formatCell(totals.annualTds, 'money')}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Missing PAN</div>
              <div className="stat-card-value" style={{ color: missingPan ? 'var(--color-error)' : undefined }}>
                {missingPan}
              </div>
              <div className="stat-card-sub">of {allRows.length} employees</div>
            </div>
            {etds && (
              <div className="stat-card">
                <div className="stat-card-label">eTDS due</div>
                <div className="stat-card-value report-stat-text" style={{ color: dueColor }}>{etds.dueDateBs.label}</div>
                <div className="stat-card-sub">{dueSub}</div>
              </div>
            )}
          </div>
          <div className="card report-notice">
            <p>
              Live figures — the same as the Salary Sheet for {monthLabel(period)}. Monthly TDS is the amount stored on
              the employee&apos;s tax profile for the month, or otherwise an estimate from the tax brackets on their
              current annual salary
              {estimated ? ` (${estimated} of ${allRows.length} are estimated)` : ''}. Annual figures are the monthly
              figure × 12. Check every PAN before filing eTDS.
            </p>
            {etds && data && (
              <p>
                {monthLabel(period)} is {data.periodBs.from.label} – {data.periodBs.to.label}. Salary is paid on{' '}
                {adDate(etds.payDate)} ({etds.payDateBs.label}), so this month&apos;s TDS is due by day {etds.dueDay} of
                the next Nepali month: {etds.dueDateBs.label} ({adDate(etds.dueDate)}).
              </p>
            )}
          </div>
        </>
      )}
    >
      <ReportTable
        rows={rows}
        columns={columns}
        rowKey={r => r.employeeId}
        loading={isLoading}
        error={error ? errorMessage(error, 'Could not load the tax summary.') : null}
        emptyText={onlyMissingPan ? 'Everyone has a PAN on file.' : 'No employees match these filters.'}
        showTotals
        initialSort={{ key: 'name', dir: 'asc' }}
      />
    </ReportShell>
  );
}
