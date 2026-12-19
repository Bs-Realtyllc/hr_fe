'use client';
import { useMemo, useState } from 'react';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { useLeaveBalance, type BalanceLeaveType, type LeaveBalanceAmounts, type LeaveBalanceRow } from '../api';
import { exportXlsx, type ReportColumn } from '../table';
import ReportShell from './ReportShell';
import ReportTable from './ReportTable';
import DepartmentFilter from './DepartmentFilter';
import AdjustBalanceModal from './AdjustBalanceModal';
import Button from '@/components/ui/Button/Button';

/** Leave type name from the report ("Sick"), or a tidied key for one that's gone. */
function typeLabel(names: Record<string, string> | undefined, type: BalanceLeaveType): string {
  return names?.[type] ?? type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/** "Sick leave", but "Paid Leave" stays as it is. */
function withLeave(label: string): string {
  return /leave$/i.test(label) ? label : `${label} leave`;
}

/** "3 taken of 9 so far (4 carried from last year, 16 by December)". */
export function balanceNote(b: LeaveBalanceAmounts): string {
  const extra = [b.carriedOver > 0 ? `${b.carriedOver} carried from last year` : '', b.yearTotal !== b.total ? `${b.yearTotal} by December` : '']
    .filter(Boolean)
    .join(', ');
  return `${b.taken} taken of ${b.total} so far${extra ? ` (${extra})` : ''}`;
}

function remainingCell(row: LeaveBalanceRow, type: BalanceLeaveType) {
  const b = row.balances[type];
  if (!b) return <span className="text-muted" title="Doesn't apply to this employee">—</span>;
  return (
    <span title={balanceNote(b)}>
      <strong style={{ color: b.remaining <= 0 ? 'var(--color-error)' : undefined }}>{b.remaining}</strong>
      <span className="text-muted"> / {b.total}</span>
    </span>
  );
}

/** Bar colour by share of the allotment still left: >50% green, >20% amber, else red. */
export function balanceTone(remaining: number, total: number): 'good' | 'low' | 'critical' {
  const pct = total > 0 ? (remaining / total) * 100 : 0;
  if (pct > 50) return 'good';
  if (pct > 20) return 'low';
  return 'critical';
}

/** Employee / intern view: their own balance as one card per leave type. */
function MyLeaveBalance() {
  const year = new Date().getFullYear();
  const { data, isLoading, error } = useLeaveBalance(year, null);
  const row = data?.rows[0];

  let body;
  if (isLoading) body = <div className="card empty-state"><p>Loading your leave balance…</p></div>;
  else if (error) body = <div className="card empty-state"><p>{errorMessage(error, 'Could not load your leave balance.')}</p></div>;
  else if (!row) body = <div className="card empty-state"><p>No leave balance found for {year}.</p></div>;
  else {
    body = (
      <div className="leave-balance-cards">
        {(data?.leaveTypes ?? []).map(type => {
          const b = row.balances[type];
          if (!b) return null;
          const pct = b.total > 0 ? Math.max(0, Math.min(100, (b.remaining / b.total) * 100)) : 0;
          return (
            <div key={type} className="card leave-balance-card">
              <div className="leave-balance-card-type">{withLeave(typeLabel(data?.leaveTypeNames, type))}</div>
              <div className="leave-balance-card-value">
                <strong>{b.remaining}</strong> {b.remaining === 1 ? 'day' : 'days'} remaining
                <span className="text-muted"> of {b.total} available so far</span>
              </div>
              <div
                className="leave-balance-bar"
                role="progressbar"
                aria-label={`${withLeave(typeLabel(data?.leaveTypeNames, type))} remaining`}
                aria-valuemin={0}
                aria-valuemax={b.total}
                aria-valuenow={b.remaining}
              >
                <div className={`leave-balance-bar-fill is-${balanceTone(b.remaining, b.total)}`} style={{ width: `${pct}%` }} />
              </div>
              <div className="text-muted leave-balance-card-taken">{balanceNote(b)}</div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <ReportShell reportId="leave-balance">
      {row && <p className="text-muted report-period">{row.totalTaken} day{row.totalTaken === 1 ? '' : 's'} of leave taken in {year}.</p>}
      {body}
    </ReportShell>
  );
}

export default function LeaveBalanceReport() {
  const { user } = useAuth();
  if (user && user.role !== 'admin' && user.role !== 'lead') return <MyLeaveBalance />;
  return <TeamLeaveBalance />;
}

/** Admin / lead view: everyone they may see, one row per employee. */
function TeamLeaveBalance() {
  const { user } = useAuth();
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const { data, isLoading, error } = useLeaveBalance(year, departmentId);
  // Admins correct this year's balances here (Adjust); everyone else only reads.
  const canAdjust = user?.role === 'admin' && year === thisYear;
  const [adjusting, setAdjusting] = useState<LeaveBalanceRow | null>(null);
  const types = useMemo(
    () => (data?.leaveTypes ?? []).map(key => ({ key, name: typeLabel(data?.leaveTypeNames, key) })),
    [data?.leaveTypes, data?.leaveTypeNames],
  );

  const columns = useMemo<ReportColumn<LeaveBalanceRow>[]>(() => {
    const types = data?.leaveTypes ?? [];
    return [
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
      ...types.map((t): ReportColumn<LeaveBalanceRow> => ({
        key: t,
        header: `${typeLabel(data?.leaveTypeNames, t)} left`,
        value: r => r.balances[t]?.remaining,
        render: r => remainingCell(r, t),
        format: 'number',
      })),
      { key: 'totalTaken', header: 'Total taken', value: r => r.totalTaken, format: 'number', total: true },
      ...(canAdjust
        ? [{
            key: 'adjust', header: '', value: () => null, noExport: true,
            render: (r: LeaveBalanceRow) => (
              <Button variant="text" size="small" type="button" onClick={() => setAdjusting(r)}>Adjust</Button>
            ),
          }]
        : []),
    ];
  }, [data?.leaveTypes, data?.leaveTypeNames, canAdjust]);

  // The export spells out taken / total / remaining per type — the screen packs them into one cell.
  const exportColumns = useMemo<ReportColumn<LeaveBalanceRow>[]>(() => [
    { key: 'name', header: 'Employee', value: r => r.employeeName },
    { key: 'designation', header: 'Designation', value: r => r.designation },
    { key: 'department', header: 'Department', value: r => r.department },
    ...(data?.leaveTypes ?? []).flatMap((t): ReportColumn<LeaveBalanceRow>[] => [
      { key: `${t}-carried`, header: `${typeLabel(data?.leaveTypeNames, t)} carried over`, value: r => r.balances[t]?.carriedOver },
      { key: `${t}-total`, header: `${typeLabel(data?.leaveTypeNames, t)} available so far`, value: r => r.balances[t]?.total },
      { key: `${t}-taken`, header: `${typeLabel(data?.leaveTypeNames, t)} taken`, value: r => r.balances[t]?.taken },
      { key: `${t}-left`, header: `${typeLabel(data?.leaveTypeNames, t)} left`, value: r => r.balances[t]?.remaining },
    ]),
    { key: 'totalTaken', header: 'Total taken', value: r => r.totalTaken },
  ], [data?.leaveTypes, data?.leaveTypeNames]);

  const rows = data?.rows ?? [];
  const years = Array.from({ length: 5 }, (_, i) => thisYear - i);

  return (
    <ReportShell
      reportId="leave-balance"
      filters={(
        <>
          <select
            className="form-select report-select"
            aria-label="Year"
            value={year}
            onChange={e => setYear(Number(e.target.value))}
          >
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <DepartmentFilter value={departmentId} onChange={setDepartmentId} />
        </>
      )}
      onExport={() => exportXlsx(`leave_balance_${year}`, `Leave Balance ${year}`, rows, exportColumns)}
      exportDisabled={!rows.length}
    >
      <ReportTable
        rows={rows}
        columns={columns}
        rowKey={r => r.employeeId}
        loading={isLoading}
        error={error ? errorMessage(error, 'Could not load the leave balance report.') : null}
        emptyText="No employees match these filters."
        showTotals
        initialSort={{ key: 'name', dir: 'asc' }}
      />
      {adjusting && (
        <AdjustBalanceModal
          employeeId={adjusting.employeeId}
          employeeName={adjusting.employeeName}
          types={types}
          onClose={() => setAdjusting(null)}
        />
      )}
    </ReportShell>
  );
}
