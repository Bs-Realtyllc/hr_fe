// Intern Duration Excel, laid out like the company's intern sheet:
// Name | Joining Date | Internship Duration | Days Completed | Days Remaining | Internship Status.
import type { InternDurationRow, InternStatus } from './api';

export const INTERN_STATUS_LABELS: Record<InternStatus, string> = {
  active: 'Active',
  completed: 'Completed',
  converted: 'Converted to employee',
  terminated: 'Terminated',
};

export const INTERN_SHEET_HEADERS = [
  'Name', 'Joining Date', 'Internship Duration', 'Days Completed', 'Days Remaining', 'Internship Status',
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 1 → '1st', 2 → '2nd', 11 → '11th', 22 → '22nd'. */
function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`;
}

/** '2026-08-31' → '31st Aug, 2026', the sheet's date style. */
export function sheetDate(date: string | null): string {
  if (!date) return '';
  const [y, m, d] = date.split('-').map(Number);
  return `${ordinal(d)} ${MONTHS[m - 1]}, ${y}`;
}

/** The sheet's rows: text where the sheet has text ("90 days"), numbers where it has numbers. */
export function internSheetRows(rows: InternDurationRow[]): Array<Array<string | number>> {
  return rows.map(r => [
    r.employeeName,
    sheetDate(r.joiningDate),
    `${r.internshipDays} days`,
    r.joiningDate ? r.daysCompleted : '',
    r.joiningDate ? r.daysRemaining : '',
    INTERN_STATUS_LABELS[r.status],
  ]);
}

/** Download the intern sheet. xlsx is loaded only when someone downloads. */
export async function downloadInternSheet(rows: InternDurationRow[], asOf: string): Promise<void> {
  const XLSX = await import('xlsx');
  const ws = XLSX.utils.aoa_to_sheet([INTERN_SHEET_HEADERS, ...internSheetRows(rows)]);
  ws['!cols'] = [{ wch: 24 }, { wch: 16 }, { wch: 20 }, { wch: 16 }, { wch: 16 }, { wch: 22 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Intern Duration');
  XLSX.writeFile(wb, `Intern_Duration_${asOf}.xlsx`);
}
