// Monthly Timesheet Excel, laid out like the company's timesheet template:
// a "Monthly Summary" sheet, then one sheet per day in the range named "1", "2", …
// Plain cells only (no colours), so the bundled xlsx package is enough.
import type { WorkBook, WorkSheet } from 'xlsx';
import type { TimesheetDay, TimesheetReport } from './api';

/** Attendance times are Nepal time, whoever downloads the file. */
const TIME_ZONE = 'Asia/Kathmandu';

export const SUMMARY_HEADERS = ['Employee Name', 'Role', 'Regular Hrs', 'Overtime Hrs', 'Total Worked Hour'];
export const DAY_HEADERS = ['Employee Name', 'Role', 'Time In', 'Lunch Out', 'Lunch in', 'Time Out', 'Total Worked Hour', 'Task Detail'];

const FORMAT_MONTH = 'mmm-yy';
const FORMAT_DATE = 'm/d/yyyy';
const FORMAT_TIME = 'h:mm AM/PM';

/** Excel date serial for a calendar date (days since 1899-12-30). */
export function excelDate(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day) / 86_400_000 + 25_569;
}

/** ISO timestamp → Excel time of day (fraction of a day) in Nepal time; null stays null. */
export function excelTime(iso: string | null): number | null {
  if (!iso) return null;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(iso));
  const get = (type: string) => Number(parts.find(p => p.type === type)?.value ?? 0);
  return (get('hour') * 60 + get('minute')) / 1440;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Marks a day whose clock-out the app guessed (forgot to clock out). */
export const GUESSED_MARK = 'Clock-out guessed';

/** Task Detail for a day with a punch: the stand-up line, led by the guessed mark when needed. */
export function punchTaskDetail(d: Pick<TimesheetDay, 'taskDetail' | 'clockOutEstimated'>): string {
  if (!d.clockOutEstimated) return d.taskDetail ?? '';
  return d.taskDetail ? `${GUESSED_MARK} – ${d.taskDetail}` : GUESSED_MARK;
}

/** Every YYYY-MM-DD from `from` to `to`, inclusive. */
export function eachDay(from: string, to: string): string[] {
  const out: string[] = [];
  const end = Date.parse(`${to}T00:00:00Z`);
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= end; t += 86_400_000) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Sheet name for a day: just the day number ("1", "2", …) as in the template when
 * the range is inside one month; "25 Nov" style when it crosses months, so names stay unique.
 */
export function daySheetName(date: string, oneMonth: boolean): string {
  const [, m, d] = date.split('-').map(Number);
  return oneMonth ? String(d) : `${d} ${MONTHS[m - 1]}`;
}

/** '2026-12-01' → '12/1/2026', the template's date style. */
const usDate = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return `${m}/${d}/${y}`;
};

const ymd = (date: string) => date.split('-').map(Number) as [number, number, number];

type XlsxModule = typeof import('xlsx');
type Cell = string | number | null;

/** Rows 1–2 of every sheet: the month cell ("Dec-26"), then a date line. */
function sheet(XLSX: XlsxModule, monthOf: string, line2: Cell, headers: string[], body: Cell[][]): WorkSheet {
  const [y, m] = ymd(monthOf);
  const ws = XLSX.utils.aoa_to_sheet([[excelDate(y, m, 1)], [line2], headers, ...body]);
  ws.A1.z = FORMAT_MONTH;
  return ws;
}

/** Set a number format on every numeric cell of these columns, from row 4 down. */
function formatColumns(XLSX: XlsxModule, ws: WorkSheet, cols: number[], rowCount: number, format: string) {
  for (let r = 3; r < 3 + rowCount; r++) {
    for (const c of cols) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      if (cell && cell.t === 'n') cell.z = format;
    }
  }
}

export function buildTimesheetWorkbook(XLSX: XlsxModule, data: TimesheetReport): WorkBook {
  const { from, to, employees, days } = data;
  const wb = XLSX.utils.book_new();

  // ── Monthly Summary (for the chosen range) ──
  const summary = sheet(
    XLSX, from, `${usDate(from)} to ${usDate(to)}`, SUMMARY_HEADERS,
    employees.map(e => [e.employeeName, e.designation ?? '', e.regularHours, e.overtimeHours, null]),
  );
  // Total is a formula, as in the template (regular + overtime), with its value cached.
  employees.forEach((e, i) => {
    summary[XLSX.utils.encode_cell({ r: i + 3, c: 4 })] = {
      t: 'n', f: `C${i + 4}+D${i + 4}`, v: round2(e.regularHours + e.overtimeHours),
    };
  });
  summary['!cols'] = [{ wch: 24 }, { wch: 22 }, { wch: 12 }, { wch: 13 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, summary, 'Monthly Summary');

  // ── One sheet per day in the range ──
  const byKey = new Map(days.map(d => [`${d.employeeId}|${d.date}`, d]));
  const statusByKey = new Map(data.statuses.map(s => [`${s.employeeId}|${s.date}`, s.label]));
  const oneMonth = from.slice(0, 7) === to.slice(0, 7);
  for (const date of eachDay(from, to)) {
    // Everyone is listed every day. No punch: the times stay empty and Task Detail
    // says why (Leave / Holiday / Weekly off / Absent), or stays empty if the day isn't over.
    const body: Cell[][] = employees.map(e => {
      const d = byKey.get(`${e.employeeId}|${date}`);
      if (!d) {
        const status = statusByKey.get(`${e.employeeId}|${date}`) ?? '';
        return [e.employeeName, e.designation ?? '', null, null, null, null, null, status];
      }
      return [
        e.employeeName,
        e.designation ?? '',
        excelTime(d.firstIn),
        excelTime(d.lunchOut),
        excelTime(d.lunchIn),
        excelTime(d.lastOut),
        round2(d.workedMinutes / 60),
        punchTaskDetail(d),
      ];
    });
    const ws = sheet(XLSX, date, excelDate(...ymd(date)), DAY_HEADERS, body);
    ws.A2.z = FORMAT_DATE;
    formatColumns(XLSX, ws, [2, 3, 4, 5], body.length, FORMAT_TIME);
    ws['!cols'] = [{ wch: 24 }, { wch: 22 }, { wch: 10 }, { wch: 11 }, { wch: 10 }, { wch: 10 }, { wch: 18 }, { wch: 50 }];
    XLSX.utils.book_append_sheet(wb, ws, daySheetName(date, oneMonth));
  }
  return wb;
}

/** Build the timesheet and download it. xlsx is loaded only when someone downloads. */
export async function downloadTimesheet(data: TimesheetReport): Promise<void> {
  const XLSX = await import('xlsx');
  XLSX.writeFile(buildTimesheetWorkbook(XLSX, data), `Timesheet_${data.from}_to_${data.to}.xlsx`);
}
