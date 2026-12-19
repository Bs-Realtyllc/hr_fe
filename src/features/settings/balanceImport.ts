// Reads starting leave balances from any sheet (Settings → Leave Balances → Import):
// an employee column (name or ID) and a "left" column per leave type, found by
// their headers in any order. Extra columns (taken, earned, month-by-month…) are ignored.

export interface ImportEmployee {
  id: number;
  name: string;
}

export interface ImportLeaveType {
  key: string;
  name: string;
}

export interface BalanceImportRow {
  /** "Row 4" — where it came from, for messages. */
  source: string;
  /** What the sheet says, e.g. "Sita Sharma". */
  employeeText: string;
  employeeId: number | null;
  employeeName: string | null;
  leaveType: string;
  /** Days left today; null when the cell isn't a usable number. */
  remaining: number | null;
  /** Why the row can't be used; empty when it can. */
  errors: string[];
}

export interface BalanceImportResult {
  rows: BalanceImportRow[];
  /** "Employee → column B; Sick → column F (Sick Remaining)". */
  layout: string;
  /** Set when the sheet couldn't be read at all. */
  error: string | null;
}

const MAX_DAYS = 366;

function text(v: unknown): string {
  return v == null ? '' : String(v).replace(/\s+/g, ' ').trim();
}

function norm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function columnLetter(i: number): string {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

const NAME_HEADER = /\b(employee|staff|name|full name|member)\b/;
const ID_HEADER = /^(emp(loyee)? ?)?(id|code|no|number)$/;
// A column that's the balance left (preferred when a type has several columns).
const LEFT_HEADER = /\b(remaining|remain|balance|left|available|closing|bal)\b/;
// Columns about the same type that aren't what's left.
// (Includes last month's balance, e.g. "Paid leave REMAINING from last month".)
const NOT_LEFT_HEADER = /\b(taken|used|availed|earned|accrued|total|opening|allowed|entitle\w*|credit\w*|last month|previous|prev|brought|carried)\b/;

interface Layout {
  headerRow: number;
  nameCol: number | null;
  idCol: number | null;
  typeCols: { col: number; type: ImportLeaveType; header: string }[];
}

/** The column for each type: its header names the type, preferring one that says "left"/"remaining". */
function findTypeColumns(headers: string[], types: readonly ImportLeaveType[]): Layout['typeCols'] {
  const found: Layout['typeCols'] = [];
  for (const type of types) {
    const words = [norm(type.name), norm(type.name).replace(/\s*leave$/, ''), norm(type.key.replace(/_/g, ' '))].filter(Boolean);
    const candidates = headers
      .map((h, col) => ({ col, h: norm(h), header: h }))
      .filter(({ h }) => h && words.some((w) => new RegExp(`\\b${w}\\b`).test(h)));
    const best =
      candidates.find(({ h }) => LEFT_HEADER.test(h) && !NOT_LEFT_HEADER.test(h)) ??
      candidates.find(({ h }) => !NOT_LEFT_HEADER.test(h));
    if (best) found.push({ col: best.col, type, header: best.header });
  }
  // A sheet with one plain "Remaining"/"Balance" column, when only one type keeps a balance.
  if (!found.length && types.length === 1) {
    const col = headers.findIndex((h) => LEFT_HEADER.test(norm(h)) && !NOT_LEFT_HEADER.test(norm(h)));
    if (col >= 0) found.push({ col, type: types[0], header: headers[col] });
  }
  return found;
}

/** The first of the top rows that has an employee column and at least one balance column. */
function findLayout(cells: unknown[][], types: readonly ImportLeaveType[]): Layout | null {
  for (let r = 0; r < Math.min(cells.length, 15); r++) {
    const headers = (cells[r] ?? []).map(text);
    const idCol = headers.findIndex((h) => ID_HEADER.test(norm(h)));
    const nameCol = headers.findIndex((h, i) => i !== idCol && NAME_HEADER.test(norm(h)));
    if (nameCol < 0 && idCol < 0) continue;
    const typeCols = findTypeColumns(headers, types).filter(({ col }) => col !== nameCol && col !== idCol);
    if (typeCols.length) return { headerRow: r, nameCol: nameCol < 0 ? null : nameCol, idCol: idCol < 0 ? null : idCol, typeCols };
  }
  return null;
}

/** Matches a sheet's employee to the app: by ID if there's an ID column, else by name (exact, then a unique partial match). */
export function matchEmployee(
  nameText: string,
  idText: string,
  employees: readonly ImportEmployee[],
): { employee: ImportEmployee | null; error: string | null } {
  if (idText && /^\d+$/.test(idText)) {
    const byId = employees.find((e) => e.id === Number(idText));
    if (byId) return { employee: byId, error: null };
    if (!nameText) return { employee: null, error: `No employee with ID ${idText}` };
  }
  const n = norm(nameText);
  if (!n) return { employee: null, error: 'No employee name' };
  const exact = employees.filter((e) => norm(e.name) === n);
  if (exact.length === 1) return { employee: exact[0], error: null };
  if (exact.length > 1) return { employee: null, error: `More than one employee is called "${nameText}"; use the ID` };
  const partial = employees.filter((e) => norm(e.name).includes(n) || n.includes(norm(e.name)));
  if (partial.length === 1) return { employee: partial[0], error: null };
  if (partial.length > 1) return { employee: null, error: `"${nameText}" matches more than one employee; use the full name or ID` };
  return { employee: null, error: `No employee called "${nameText}"` };
}

/** "7.5", "7.5 days", 7.5 → 7.5; "", "-" → undefined (skip); anything else → NaN. */
export function readDays(v: unknown): number | undefined {
  if (typeof v === 'number') return v;
  const s = text(v).replace(/\s*days?$/i, '');
  if (!s || s === '-' || s === '—') return undefined;
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}

function daysError(n: number): string | null {
  if (Number.isNaN(n)) return 'not a number of days';
  if (!Number.isInteger(n * 2)) return 'use whole or half days (e.g. 7 or 7.5)';
  if (Math.abs(n) > MAX_DAYS) return `can be at most ${MAX_DAYS}`;
  return null;
}

/** Reads a sheet (rows of cells, as from Excel or a paste) into preview rows. */
export function parseBalanceSheet(
  cells: unknown[][],
  employees: readonly ImportEmployee[],
  types: readonly ImportLeaveType[],
): BalanceImportResult {
  const layout = findLayout(cells, types);
  if (!layout) {
    const names = types.map((t) => `"${t.name}"`).join(' or ');
    return {
      rows: [],
      layout: '',
      error: `Couldn't find the columns. The sheet needs a header row with an employee column ("Name" or "Employee ID") and a balance column named after the leave type (e.g. ${names} or "${types[0]?.name ?? 'Sick'} remaining").`,
    };
  }

  const describe = [
    layout.nameCol != null && `Employee → column ${columnLetter(layout.nameCol)}`,
    layout.idCol != null && `ID → column ${columnLetter(layout.idCol)}`,
    ...layout.typeCols.map(({ col, type, header }) => `${type.name} left → column ${columnLetter(col)} (${header})`),
  ].filter(Boolean);

  const rows: BalanceImportRow[] = [];
  const seen = new Map<string, string>();
  for (let r = layout.headerRow + 1; r < cells.length; r++) {
    const row = cells[r] ?? [];
    const nameText = layout.nameCol != null ? text(row[layout.nameCol]) : '';
    const idText = layout.idCol != null ? text(row[layout.idCol]) : '';
    // Blank lines and totals rows aren't employees.
    if (!nameText && !idText) continue;
    if (/^(grand )?total$/i.test(nameText)) continue;

    const { employee, error } = matchEmployee(nameText, idText, employees);
    for (const { col, type } of layout.typeCols) {
      const days = readDays(row[col]);
      if (days === undefined) continue;
      const source = `Row ${r + 1}`;
      const errors = [error, daysError(days) && `${type.name}: ${daysError(days)}`].filter((e): e is string => !!e);
      if (employee) {
        const key = `${employee.id}:${type.key}`;
        const first = seen.get(key);
        if (first) errors.push(`${employee.name} is already in ${first}`);
        else seen.set(key, source);
      }
      rows.push({
        source,
        employeeText: nameText || idText,
        employeeId: employee?.id ?? null,
        employeeName: employee?.name ?? null,
        leaveType: type.key,
        remaining: Number.isNaN(days) ? null : days,
        errors,
      });
    }
  }
  return { rows, layout: `Using ${describe.join('; ')}.`, error: rows.length ? null : 'No employee rows with a balance were found under the header.' };
}

/** Pasted cells: tab-separated (from Excel / Sheets), else comma-separated. */
export function pastedCells(input: string): string[][] {
  const lines = input.split(/\r?\n/).filter((l) => l.trim());
  const sep = lines.some((l) => l.includes('\t')) ? '\t' : ',';
  return lines.map((l) => l.split(sep).map((c) => c.trim()));
}
