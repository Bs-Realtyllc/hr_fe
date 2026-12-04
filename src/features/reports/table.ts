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

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, ch => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] as string
  ));
}

/** Printable HTML for the rows — the document exportPdf prints. */
export function toPrintHtml<Row>(
  title: string,
  subtitle: string,
  rows: Row[],
  columns: ReportColumn<Row>[],
  options: { totals?: boolean; landscape?: boolean } = {},
): string {
  const cols = columns.filter(c => !c.noExport);
  const align = (c: ReportColumn<Row>) => (isNumeric(c as ReportColumn<unknown>) ? ' class="num"' : '');
  const head = cols.map(c => `<th${align(c)}>${escapeHtml(c.header)}</th>`).join('');
  const body = rows.map(r => `<tr>${cols.map(c =>
    `<td${align(c)}>${escapeHtml(formatCell(c.value(r), c.format))}</td>`).join('')}</tr>`).join('');

  let foot = '';
  if (options.totals) {
    const totals = columnTotals(rows, cols);
    foot = `<tfoot><tr>${cols.map((c, i) => {
      if (c.key in totals) return `<td${align(c)}>${escapeHtml(formatCell(totals[c.key], c.format))}</td>`;
      return `<td>${i === 0 ? 'Total' : ''}</td>`;
    }).join('')}</tr></tfoot>`;
  }

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>
@page { size: A4 ${options.landscape ? 'landscape' : 'portrait'}; margin: 12mm; }
body { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; color: #111; font-size: 10px; margin: 0; }
h1 { font-size: 16px; margin: 0 0 2px; }
p { margin: 0 0 12px; color: #555; }
table { width: 100%; border-collapse: collapse; }
th, td { padding: 5px 6px; border-bottom: 1px solid #ddd; text-align: left; }
th { background: #f3f4f6; font-weight: 600; }
.num { text-align: right; white-space: nowrap; }
thead { display: table-header-group; }
tr { page-break-inside: avoid; }
tfoot td { font-weight: 700; border-top: 2px solid #111; }
</style></head><body><h1>${escapeHtml(title)}</h1><p>${escapeHtml(subtitle)}</p>
<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody>${foot}</table></body></html>`;
}

/**
 * Open the browser's print dialog for the rows, where "Save as PDF" gives
 * the file. Printed from a hidden iframe so the app's sidebar and styles
 * stay out of it and no popup blocker gets involved.
 */
export function exportPdf<Row>(
  title: string,
  subtitle: string,
  rows: Row[],
  columns: ReportColumn<Row>[],
  options: { totals?: boolean; landscape?: boolean } = {},
): void {
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) {
    frame.remove();
    return;
  }
  doc.open();
  doc.write(toPrintHtml(title, subtitle, rows, columns, options));
  doc.close();
  // Remove the frame once printing is done (or cancelled).
  win.addEventListener('afterprint', () => setTimeout(() => frame.remove(), 0));
  win.focus();
  win.print();
}
