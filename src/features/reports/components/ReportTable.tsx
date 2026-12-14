'use client';
import { useMemo, useState } from 'react';
import {
  columnTotals, formatCell, isNumeric, sortRows,
  type ReportColumn, type SortState,
} from '../table';

interface ReportTableProps<Row> {
  rows: Row[];
  columns: ReportColumn<Row>[];
  rowKey: (row: Row) => string | number;
  loading?: boolean;
  error?: string | null;
  emptyText?: string;
  /** Show a totals row for `total: true` columns. */
  showTotals?: boolean;
  initialSort?: SortState;
  /** Extra class for a row, e.g. to tint flagged rows. */
  rowClassName?: (row: Row) => string | undefined;
}

/** Sortable report table with loading, error, empty and totals states. */
export default function ReportTable<Row>({
  rows, columns, rowKey, loading, error, emptyText = 'No data for these filters.',
  showTotals, initialSort, rowClassName,
}: ReportTableProps<Row>) {
  const [sort, setSort] = useState<SortState | null>(initialSort ?? null);
  const sorted = useMemo(() => sortRows(rows, columns, sort), [rows, columns, sort]);
  const totals = useMemo(() => columnTotals(rows, columns), [rows, columns]);

  if (loading) return <div className="card empty-state"><p>Loading…</p></div>;
  if (error) return <div className="card empty-state"><p>{error}</p></div>;
  if (!rows.length) return <div className="card empty-state"><p>{emptyText}</p></div>;

  const toggleSort = (key: string) =>
    setSort(s => (s?.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));

  return (
    <div className="card report-table-card">
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              {columns.map(col => {
                const active = sort?.key === col.key;
                return (
                  <th
                    key={col.key}
                    className={isNumeric(col as ReportColumn<unknown>) ? 'report-num' : undefined}
                    aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                  >
                    {col.header ? (
                      <button type="button" className="report-sort" onClick={() => toggleSort(col.key)}>
                        {col.header}
                        <span className="report-sort-arrow" aria-hidden="true">
                          {active ? (sort.dir === 'asc' ? '▲' : '▼') : ''}
                        </span>
                      </button>
                    ) : null}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sorted.map(row => (
              <tr key={rowKey(row)} className={rowClassName?.(row)}>
                {columns.map(col => (
                  <td key={col.key} className={isNumeric(col as ReportColumn<unknown>) ? 'report-num' : undefined}>
                    {col.render ? col.render(row) : formatCell(col.value(row), col.format)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {showTotals && (
            <tfoot>
              <tr className="report-totals">
                {columns.map((col, i) => (
                  <td key={col.key} className={isNumeric(col as ReportColumn<unknown>) ? 'report-num' : undefined}>
                    {col.key in totals ? formatCell(totals[col.key], col.format) : i === 0 ? `Total (${rows.length})` : ''}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
