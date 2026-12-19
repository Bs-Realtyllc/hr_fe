'use client';
import { useMemo, useState } from 'react';
import { errorMessage } from '@/lib/api';
import { showToast } from '@/lib/toast';
import { useInternDuration, type InternDurationRow, type InternStatus } from '../api';
import { INTERN_STATUS_LABELS, downloadInternSheet, sheetDate } from '../internDuration';
import type { ReportColumn } from '../table';
import ReportShell from './ReportShell';
import ReportTable from './ReportTable';
import DepartmentFilter from './DepartmentFilter';

const STATUS_BADGE: Record<InternStatus, string> = {
  active: 'badge badge-info',
  completed: 'badge badge-success',
  converted: 'badge badge-accent',
  terminated: 'badge badge-error',
};

const noDate = <span className="text-muted">—</span>;

/** The company's intern sheet; Leave and Absent are on screen only, to show where Days Completed comes from. */
const COLUMNS: ReportColumn<InternDurationRow>[] = [
  { key: 'name', header: 'Name', value: r => r.employeeName, render: r => <strong>{r.employeeName}</strong> },
  {
    key: 'joined', header: 'Joining Date', value: r => r.joiningDate,
    render: r => (r.joiningDate ? sheetDate(r.joiningDate) : <span className="text-muted">Not set</span>),
  },
  { key: 'duration', header: 'Internship Duration', value: r => r.internshipDays, render: r => `${r.internshipDays} days` },
  { key: 'leave', header: 'Leave', value: r => r.leaveDays, format: 'number', render: r => (r.joiningDate ? r.leaveDays : noDate) },
  { key: 'absent', header: 'Absent', value: r => r.absentDays, format: 'number', render: r => (r.joiningDate ? r.absentDays : noDate) },
  {
    key: 'completed', header: 'Days Completed', value: r => r.daysCompleted, format: 'number',
    render: r => (r.joiningDate ? <strong>{r.daysCompleted}</strong> : noDate),
  },
  {
    key: 'remaining', header: 'Days Remaining', value: r => r.daysRemaining, format: 'number',
    render: r => (r.joiningDate ? r.daysRemaining : noDate),
  },
  {
    key: 'status', header: 'Internship Status', value: r => INTERN_STATUS_LABELS[r.status],
    render: r => <span className={STATUS_BADGE[r.status]}>{INTERN_STATUS_LABELS[r.status]}</span>,
  },
];

const longDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export default function InternDurationReport() {
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const { data, isLoading, error } = useInternDuration(departmentId);
  const rows = useMemo(() => data?.rows ?? [], [data]);

  const download = async () => {
    if (!data) return;
    try {
      await downloadInternSheet(rows, data.asOf);
    } catch (err) {
      showToast('error', errorMessage(err, 'Could not create the intern sheet.'));
    }
  };

  return (
    <ReportShell
      reportId="intern-duration"
      filters={<DepartmentFilter value={departmentId} onChange={setDepartmentId} />}
      onExport={download}
      exportDisabled={!rows.length}
      summary={data && (
        <div className="card report-notice">
          <p>
            As of {longDate(data.asOf)}. Days completed = days since joining − leave − absent days
            {data.absencesFrom ? ` (absences counted from ${longDate(data.absencesFrom)}, when clock-in tracking started)` : ''}.
            Set an intern&apos;s duration and status on their employee page.
          </p>
        </div>
      )}
    >
      <ReportTable
        rows={rows}
        columns={COLUMNS}
        rowKey={r => r.employeeId}
        loading={isLoading}
        error={error ? errorMessage(error, 'Could not load the intern report.') : null}
        emptyText="No interns to show."
        initialSort={{ key: 'name', dir: 'asc' }}
      />
    </ReportShell>
  );
}
