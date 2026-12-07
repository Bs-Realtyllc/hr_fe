// Types and helpers shared by the Pay Runs, Run Detail and Payslips pages.
// API: hr_be /payroll/runs, /payroll/slips, /payroll/bs-calendar, /payroll/run-adjustments.
// Money fields arrive as DECIMAL strings.

export type RunStatus = 'open' | 'processing' | 'paid' | 'locked';
export type RunAction = 'calculate' | 'reopen' | 'mark_paid' | 'lock';
export type AdjustmentType = 'bonus' | 'allowance' | 'deduction' | 'fine';

export interface PayRun {
  id: number;
  code: string;
  bs_year: number;
  bs_month: number;
  month_name: string;
  start_date: string;
  end_date: string;
  days_in_month: number;
  fiscal_year: string;
  status: RunStatus;
  total_gross: string | null;
  total_net: string | null;
  employee_count: number | null;
  paid_on: string | null;
  locked_at: string | null;
  created_at: string;
}

export interface PayRunItem {
  id: number;
  emp_id: number;
  name: string;
  employee_code: string | null;
  designation: string | null;
  pan_no: string | null;
  retirement_scheme: 'none' | 'pf' | 'ssf';
  days_in_month: number;
  paid_days: string;
  unpaid_leave_days: string;
  base_salary: string;
  overtime_pay: string;
  allowances: string;
  bonus: string;
  leave_deduction: string;
  gross_salary: string;
  pf_employee: string;
  pf_employer: string;
  ssf_employee: string;
  ssf_employer: string;
  tds_amount: string;
  other_deductions: string;
  net_salary: string;
  warnings: string[] | null;
}

export interface RunAdjustment {
  id: number;
  employee_id: number;
  employee_name: string;
  type: AdjustmentType;
  title: string;
  amount: string;
  notes: string | null;
}

export interface PayRunDetail extends PayRun {
  totals: {
    gross: string | null;
    net: string | null;
    deductions: string;
    pf_employee: string;
    pf_employer: string;
    ssf_employee: string;
    ssf_employer: string;
    tds: string;
  };
  blocking_warning_count: number;
  adjustments: RunAdjustment[];
  items: PayRunItem[];
}

export interface CalendarMonth {
  bs_year: number;
  bs_month: number;
  month_name: string;
  start_date: string;
  end_date: string;
  days_in_month: number;
  fiscal_year: string;
  run_id: number | null;
  run_status: RunStatus | null;
}

export interface CalendarResponse {
  fiscal_year: string;
  fiscal_years: string[];
  current_fiscal_year: string;
  months: CalendarMonth[];
}

export interface Slip extends PayRunItem {
  run_id: number;
  run_code: string;
  bs_year: number;
  bs_month: number;
  month_name: string;
  start_date: string;
  end_date: string;
  fiscal_year: string;
  status: RunStatus;
  paid_on: string | null;
  deductions: string;
}

export interface SlipsResponse {
  fiscal_year: string;
  employee_id: number;
  ytd: { gross: string; net: string; tds: string; pf: string; ssf: string };
  items: Slip[];
}

export const STATUS_STEPS: RunStatus[] = ['open', 'processing', 'paid', 'locked'];

export const STATUS_LABEL: Record<RunStatus, string> = {
  open: 'Open',
  processing: 'Processing',
  paid: 'Paid',
  locked: 'Locked',
};

export const STATUS_BADGE: Record<RunStatus, string> = {
  open: 'badge-neutral',
  processing: 'badge-warning',
  paid: 'badge-success',
  locked: 'badge-info',
};

export const WARNING_LABEL: Record<string, string> = {
  NEGATIVE_NET: 'Net pay is negative',
  MISSING_SALARY: 'No salary on record for this period',
  MISSING_PAN: 'No PAN — tax history not recorded',
  UNRECONCILED_OT: 'Planned overtime not yet reconciled (not paid)',
};
export const BLOCKING = new Set(['NEGATIVE_NET', 'MISSING_SALARY']);

export const ADJUSTMENT_LABEL: Record<AdjustmentType, string> = {
  bonus: 'Bonus',
  allowance: 'Allowance',
  deduction: 'Deduction',
  fine: 'Fine',
};

/** "Rs. 12,345" — rounded to whole rupees for display; figures are stored to the paisa. */
export function rs(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  const n = Number(value);
  const sign = n < 0 ? '−' : '';
  return `${sign}Rs. ${Math.abs(Math.round(n)).toLocaleString()}`;
}

export function period(run: Pick<PayRun, 'month_name' | 'bs_year'>): string {
  return `${run.month_name} ${run.bs_year}`;
}

export function dateRange(start: string, end: string): string {
  const fmt = (d: string) =>
    new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  return `${fmt(start)} – ${fmt(end)}`;
}

export function initials(name: string) {
  return name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
}

/** Every deduction taken from the employee's pay (employer contributions excluded). */
export function itemDeductions(i: PayRunItem): number {
  return Number(i.pf_employee) + Number(i.ssf_employee) + Number(i.tds_amount) + Number(i.other_deductions);
}
