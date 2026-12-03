// Column definitions shared by every report: one definition drives the
// on-screen table, sorting, the totals row and the XLSX export, so they
// can never disagree.
import type { ReactNode } from 'react';

export type CellValue = string | number | null | undefined;

export interface ReportColumn<Row> {
  key: string;
  header: string;
  /** Raw value — used for sorting, totals and export. */
  value: (row: Row) => CellValue;
  /** Custom on-screen cell; defaults to the formatted raw value. */
  render?: (row: Row) => ReactNode;
  /** 'money' and 'number' right-align and format; 'money' adds "Rs.". */
  format?: 'text' | 'number' | 'money' | 'percent';
  /** Sum this column in the totals row. */
  total?: boolean;
  /** Leave out of the XLSX export (e.g. an avatar-only column). */
  noExport?: boolean;
}

export interface SortState {
  key: string;
  dir: 'asc' | 'desc';
}

export function isNumeric(col: ReportColumn<unknown>): boolean {
  return col.format === 'number' || col.format === 'money' || col.format === 'percent';
}

export function formatCell(value: CellValue, format: ReportColumn<unknown>['format'] = 'text'): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value !== 'number') return String(value);
  if (format === 'money') return `Rs. ${Math.round(value).toLocaleString()}`;
  if (format === 'percent') return `${value.toFixed(1)}%`;
  if (format === 'number') return value.toLocaleString();
  return String(value);
}

/** Sorted copy; empty values always go last regardless of direction. */
export function sortRows<Row>(rows: Row[], columns: ReportColumn<Row>[], sort: SortState | null): Row[] {
  if (!sort) return rows;
  const col = columns.find(c => c.key === sort.key);
  if (!col) return rows;
  const factor = sort.dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const va = col.value(a);
    const vb = col.value(b);
    const emptyA = va === null || va === undefined || va === '';
    const emptyB = vb === null || vb === undefined || vb === '';
    if (emptyA || emptyB) return emptyA === emptyB ? 0 : emptyA ? 1 : -1;
    if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * factor;
    return String(va).localeCompare(String(vb), undefined, { numeric: true, sensitivity: 'base' }) * factor;
  });
}

/** Sums of every `total: true` column, keyed by column key. */
export function columnTotals<Row>(rows: Row[], columns: ReportColumn<Row>[]): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const col of columns) {
    if (!col.total) continue;
    totals[col.key] = rows.reduce((sum, r) => {
      const v = col.value(r);
      return sum + (typeof v === 'number' ? v : 0);
    }, 0);
  }
  return totals;
}

/** Rows as plain objects keyed by column header — what the XLSX sheet gets. */
export function toSheetRows<Row>(rows: Row[], columns: ReportColumn<Row>[]): Record<string, CellValue>[] {
  const cols = columns.filter(c => !c.noExport);
  return rows.map(r => Object.fromEntries(cols.map(c => [c.header, c.value(r) ?? ''])));
}

/** Download the rows as an .xlsx file. xlsx is loaded only when someone exports. */
export async function exportXlsx<Row>(
  fileName: string,
  sheetName: string,
  rows: Row[],
  columns: ReportColumn<Row>[],
): Promise<void> {
  const XLSX = await import('xlsx');
  const ws = XLSX.utils.json_to_sheet(toSheetRows(rows, columns));
  const wb = XLSX.utils.book_new();
  // Sheet names are capped at 31 chars by Excel.
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}
