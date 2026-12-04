'use client';
import { useMemo, useState } from 'react';
import { errorMessage } from '@/lib/api';
import { useDepartmentBreakdown, type DepartmentBreakdownReport as Report } from '../api';
import { exportXlsx, type ReportColumn } from '../table';
import { dayName } from '../chartStyle';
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
