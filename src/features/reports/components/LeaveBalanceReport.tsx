'use client';
import { useMemo, useState } from 'react';
import { errorMessage } from '@/lib/api';
import { useLeaveBalance, type BalanceLeaveType, type LeaveBalanceRow } from '../api';
import { exportXlsx, type ReportColumn } from '../table';
import ReportShell from './ReportShell';
import ReportTable from './ReportTable';
import DepartmentFilter from './DepartmentFilter';

const TYPE_LABEL: Record<BalanceLeaveType, string> = {
  sick: 'Sick',
  bereavement: 'Bereavement',
  maternity: 'Maternity',
  paternity: 'Paternity',
};

function remainingCell(row: LeaveBalanceRow, type: BalanceLeaveType) {
  const b = row.balances[type];
  if (!b) return <span className="text-muted">—</span>;
  return (
    <span title={`${b.taken} of ${b.total} days taken`}>
      <strong style={{ color: b.remaining <= 0 ? 'var(--color-error)' : undefined }}>{b.remaining}</strong>
      <span className="text-muted"> / {b.total}</span>
    </span>
  );
}

export default function LeaveBalanceReport() {
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const { data, isLoading, error } = useLeaveBalance(year, departmentId);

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
        header: `${TYPE_LABEL[t]} left`,
        value: r => r.balances[t]?.remaining,
        render: r => remainingCell(r, t),
        format: 'number',
      })),
    ];
  }, [data?.leaveTypes]);

  // The export spells out taken / total / remaining per type — the screen packs them into one cell.
  const exportColumns = useMemo<ReportColumn<LeaveBalanceRow>[]>(() => [
    { key: 'name', header: 'Employee', value: r => r.employeeName },
    { key: 'designation', header: 'Designation', value: r => r.designation },
    { key: 'department', header: 'Department', value: r => r.department },
    ...(data?.leaveTypes ?? []).flatMap((t): ReportColumn<LeaveBalanceRow>[] => [
      { key: `${t}-total`, header: `${TYPE_LABEL[t]} total`, value: r => r.balances[t]?.total },
      { key: `${t}-taken`, header: `${TYPE_LABEL[t]} taken`, value: r => r.balances[t]?.taken },
      { key: `${t}-left`, header: `${TYPE_LABEL[t]} left`, value: r => r.balances[t]?.remaining },
    ]),
  ], [data?.leaveTypes]);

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
        initialSort={{ key: 'name', dir: 'asc' }}
      />
    </ReportShell>
  );
}
