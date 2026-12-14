'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { errorMessage } from '@/lib/api';
import { useSalarySheet, type EmploymentType, type SalarySheetRow } from '../api';
import { columnTotals, exportPdf, exportXlsx, formatCell, type ReportColumn } from '../table';
import ReportShell from './ReportShell';
import ReportTable from './ReportTable';
import DepartmentFilter from './DepartmentFilter';
import MonthFilter, { currentMonth, monthLabel } from './MonthFilter';

const columns: ReportColumn<SalarySheetRow>[] = [
  {
    key: 'name', header: 'Employee', value: r => r.employeeName,
    render: r => (
      <div>
        <div style={{ fontWeight: 600 }}>{r.employeeName}</div>
        {r.designation && <div className="text-muted" style={{ fontSize: 12 }}>{r.designation}</div>}
        {!r.salarySet && <span className="badge badge-warning">No salary set</span>}
      </div>
    ),
  },
  { key: 'department', header: 'Department', value: r => r.department },
  { key: 'base', header: 'Base salary', value: r => r.baseSalary, format: 'money', total: true },
  { key: 'overtime', header: 'Overtime', value: r => r.overtimePay, format: 'money', total: true },
  { key: 'gross', header: 'Gross', value: r => r.grossPay, format: 'money', total: true },
  { key: 'leave', header: 'Leave deduction', value: r => r.leaveDeduction, format: 'money', total: true },
  { key: 'tax', header: 'Tax (TDS)', value: r => r.tax, format: 'money', total: true },
  { key: 'deductions', header: 'Total deductions', value: r => r.totalDeductions, format: 'money', total: true },
  {
    key: 'net', header: 'Net pay', value: r => r.netPay, format: 'money', total: true,
    render: r => <strong>{formatCell(r.netPay, 'money')}</strong>,
  },
];

const exportColumns: ReportColumn<SalarySheetRow>[] = [
  { key: 'name', header: 'Employee', value: r => r.employeeName },
  { key: 'designation', header: 'Designation', value: r => r.designation },
  ...columns.slice(1),
];

export default function SalarySheetReport() {
  const [period, setPeriod] = useState(currentMonth);
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const [employmentType, setEmploymentType] = useState<EmploymentType | null>(null);
  const [search, setSearch] = useState('');
  const { data, isLoading, error } = useSalarySheet(period.year, period.month, departmentId, employmentType);

  // The name search narrows the table, the stat cards, the totals and both exports alike.
  const rows = useMemo(() => {
    const all = data?.rows ?? [];
    const q = search.trim().toLowerCase();
    return q ? all.filter(r => r.employeeName.toLowerCase().includes(q)) : all;
  }, [data, search]);
  const totals = useMemo(() => columnTotals(rows, columns), [rows]);
  const missingSalary = useMemo(() => rows.filter(r => !r.salarySet), [rows]);
  const fileName = `salary_sheet_${period.year}_${String(period.month).padStart(2, '0')}`;

  return (
    <ReportShell
      reportId="salary-sheet"
      filters={(
        <>
          <MonthFilter value={period} onChange={setPeriod} />
          <DepartmentFilter value={departmentId} onChange={setDepartmentId} />
          <select
            className="form-select report-select"
            aria-label="Employment type"
            value={employmentType ?? ''}
            onChange={e => setEmploymentType((e.target.value || null) as EmploymentType | null)}
          >
            <option value="">All employees</option>
            <option value="staff">Staff</option>
            <option value="intern">Interns</option>
          </select>
          <input
            type="search"
            className="form-input report-search"
            aria-label="Search employee"
            placeholder="Search employee"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </>
      )}
      onExport={() => exportXlsx(fileName, `Salary ${monthLabel(period)}`, rows, exportColumns)}
      onExportPdf={() => exportPdf(
        `Salary Sheet — ${monthLabel(period)}`,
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
              <div className="stat-card-label">Gross pay</div>
              <div className="stat-card-value">{formatCell(totals.gross, 'money')}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Total deductions</div>
              <div className="stat-card-value">{formatCell(totals.deductions, 'money')}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Net pay</div>
              <div className="stat-card-value">{formatCell(totals.net, 'money')}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Employees</div>
              <div className="stat-card-value">{rows.length}</div>
            </div>
          </div>
          {missingSalary.length > 0 && (
            <div className="card report-notice">
              <p>
                <strong>{missingSalary.length}</strong>{' '}
                {missingSalary.length === 1 ? 'employee has' : 'employees have'} no salary set for{' '}
                {monthLabel(period)}, so their pay shows as 0:{' '}
                {missingSalary.map(r => r.employeeName).join(', ')}.{' '}
                <Link href="/payroll">Set salaries in Payroll</Link>
              </p>
            </div>
          )}
          <div className="card report-notice">
            <p>
              Live figures: each employee&apos;s salary as it stood at the end of {monthLabel(period)}, plus overtime
              and minus leave deductions approved for that month, minus tax. Someone whose salary was entered later
              shows that first salary for earlier months.
            </p>
          </div>
        </>
      )}
    >
      <ReportTable
        rows={rows}
        columns={columns}
        rowKey={r => r.employeeId}
        loading={isLoading}
        error={error ? errorMessage(error, 'Could not load the salary sheet.') : null}
        emptyText={search.trim() ? `No employee matches "${search.trim()}".` : 'No employees match these filters.'}
        showTotals
        initialSort={{ key: 'name', dir: 'asc' }}
      />
    </ReportShell>
  );
}
