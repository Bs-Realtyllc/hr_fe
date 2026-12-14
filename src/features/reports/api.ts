// Data for the Reports hub pages — GET /analytics/... (read-only).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const reportKeys = {
  all: ['reports'] as const,
  departments: ['reports', 'departments'] as const,
  leaveBalance: (year: number, departmentId: number | null) =>
    ['reports', 'leave-balance', year, departmentId] as const,
};

function qs(params: Record<string, string | number | null | undefined>): string {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== null && v !== undefined && v !== '') search.set(k, String(v));
  }
  const s = search.toString();
  return s ? `?${s}` : '';
}

// ── Departments (filter options) ──
export interface Department { id: number; name: string }

export function useDepartments() {
  return useQuery({
    queryKey: reportKeys.departments,
    queryFn: ({ signal }) => api.get<Department[]>('/departments', { signal }),
    staleTime: 5 * 60_000,
  });
}

// ── Leave Balance ──
/** A leave_types key (Settings → Leave Policy). */
export type BalanceLeaveType = string;

export interface LeaveBalanceAmounts {
  /** Available so far: carried over + adjustments + earned to date (monthly types earn each month). */
  total: number;
  taken: number;
  /** total − taken; below 0 when more was taken than earned (those days were unpaid). */
  remaining: number;
  /** Brought from last year. */
  carriedOver: number;
  /** Starting balance and manual corrections by an admin (can be negative). */
  adjusted: number;
  /** What it will be by December: carried over + the whole year's allotment. */
  yearTotal: number;
}

export interface LeaveBalanceRow {
  employeeId: number;
  employeeName: string;
  department: string | null;
  designation: string | null;
  /** Missing for a type that doesn't apply to the employee (e.g. maternity for men). Days can be halves. */
  balances: Partial<Record<BalanceLeaveType, LeaveBalanceAmounts>>;
  /** Days taken this year across the types shown. */
  totalTaken: number;
}

export interface LeaveBalanceReport {
  year: number;
  /** Active types that keep a balance, in display order. */
  leaveTypes: BalanceLeaveType[];
  /** Type key → name. */
  leaveTypeNames: Record<string, string>;
  rows: LeaveBalanceRow[];
}

export function useLeaveBalance(year: number, departmentId: number | null) {
  return useQuery({
    queryKey: reportKeys.leaveBalance(year, departmentId),
    queryFn: ({ signal }) =>
      api.get<LeaveBalanceReport>(`/analytics/leave-balance${qs({ year, departmentId })}`, { signal }),
  });
}

// ── Monthly Leave ──
export interface LeaveMonthlyRow {
  employeeId: number;
  employeeName: string;
  department: string | null;
  designation: string | null;
  /** Approved leave days per month, January first (half days 0.5). */
  months: number[];
  /** Per month, the days taken from the balance and the unpaid ones (months = paid + unpaid). */
  paidMonths: number[];
  unpaidMonths: number[];
  /** Per month, days earned and adjustments made (null for a type without a balance). */
  earnedMonths: number[] | null;
  adjustedMonths: number[] | null;
  daysOff: number;
  /** Of those, days that were unpaid. */
  unpaid: number;
  /** The rest are null for a type without a balance. */
  carriedOver: number | null;
  adjusted: number | null;
  earned: number | null;
  taken: number | null;
  remaining: number | null;
}

export interface LeaveMonthlyReport {
  year: number;
  leaveType: string;
  leaveTypeName: string;
  keepsBalance: boolean;
  /** Months that have started (12 for a past year). */
  monthsSoFar: number;
  leaveTypes: { key: string; name: string; keepsBalance: boolean }[];
  rows: LeaveMonthlyRow[];
}

export function useLeaveMonthly(year: number, leaveType: string | null, departmentId: number | null) {
  return useQuery({
    queryKey: [...reportKeys.all, 'leave-monthly', year, leaveType, departmentId] as const,
    queryFn: ({ signal }) =>
      api.get<LeaveMonthlyReport>(`/analytics/leave-monthly${qs({ year, leaveType, departmentId })}`, { signal }),
  });
}

// ── Headcount ──
export interface HeadcountPoint { month: string; headcount: number; hires: number; exits: number }

export interface HeadcountReport {
  asOf: string;
  current: {
    total: number;
    byDepartment: { department: string; count: number }[];
    byStatus: Record<string, number>;
  };
  trend: HeadcountPoint[];
  dataGaps: { missingStartDate: number; missingExitDate: number };
}

export function useHeadcount(months: number, departmentId: number | null) {
  return useQuery({
    queryKey: ['reports', 'headcount', months, departmentId] as const,
    queryFn: ({ signal }) =>
      api.get<HeadcountReport>(`/analytics/headcount${qs({ months, departmentId })}`, { signal }),
  });
}

// ── Attendance Summary ──
export interface AttendanceSummaryRow {
  employeeId: number;
  employeeName: string;
  department: string | null;
  designation: string | null;
  workingDays: number;
  present: number;
  late: number;
  leave: number;
  absent: number;
  attendancePct: number | null;
  belowThreshold: boolean;
}

export interface AttendanceSummaryReport {
  from: string;
  /** Last day counted — yesterday when the range reaches today or later. */
  to: string;
  /** End of the range asked for. */
  requestedTo: string;
  thresholdPct: number;
  lateTracking: boolean;
  holidays: number;
  /** Weekly days off from Settings → Work Week (0 = Sunday … 6 = Saturday). */
  weeklyOffDays: number[];
  rows: AttendanceSummaryRow[];
}

export function useAttendanceSummary(from: string, to: string, departmentId: number | null, enabled = true) {
  return useQuery({
    queryKey: ['reports', 'attendance-summary', from, to, departmentId] as const,
    queryFn: ({ signal }) =>
      api.get<AttendanceSummaryReport>(
        `/analytics/attendance-summary${qs({ from, to, departmentId })}`,
        { signal },
      ),
    enabled,
  });
}

// ── Intern Duration ──
export type InternStatus = 'active' | 'completed' | 'converted' | 'terminated';

export interface InternDurationRow {
  employeeId: number;
  employeeName: string;
  department: string | null;
  /** YYYY-MM-DD; null when no start date is set (days can't be counted). */
  joiningDate: string | null;
  /** Internship length; 90 unless HR extended it. */
  internshipDays: number;
  calendarDays: number;
  /** Approved leave days (half day = 0.5). */
  leaveDays: number;
  absentDays: number;
  /** calendarDays − leaveDays − absentDays. */
  daysCompleted: number;
  daysRemaining: number;
  /** Last day counted: last working day if they left, else today. */
  endDate: string | null;
  status: InternStatus;
}

export interface InternDurationReport {
  /** Today (Nepal time). */
  asOf: string;
  /** Absences only count from here: the first clock-in anyone made. Null = none yet. */
  absencesFrom: string | null;
  rows: InternDurationRow[];
}

export function useInternDuration(departmentId: number | null) {
  return useQuery({
    queryKey: ['reports', 'intern-duration', departmentId] as const,
    queryFn: ({ signal }) =>
      api.get<InternDurationReport>(`/analytics/intern-duration${qs({ departmentId })}`, { signal }),
  });
}

// ── Monthly Timesheet: range limit ──
/** Longest date range the timesheet takes (the backend's TIMESHEET_MAX_DAYS). */
export const TIMESHEET_MAX_DAYS = 62;

// ── Overtime & Caps ──
export interface OvertimeRow {
  employeeId: number;
  employeeName: string;
  department: string | null;
  designation: string | null;
  /** Approved hours that count toward the cap. */
  hours: number;
  pendingHours: number;
  /** Approved 'planned' hours not reconciled against clocked time yet. */
  awaitingHours: number;
  overCapBy: number;
  exceeded: boolean;
}

export interface OvertimeReport {
  from: string;
  to: string;
  capHours: number;
  rows: OvertimeRow[];
}

export function useOvertime(year: number, month: number, departmentId: number | null) {
  return useQuery({
    queryKey: ['reports', 'overtime', year, month, departmentId] as const,
    queryFn: ({ signal }) =>
      api.get<OvertimeReport>(`/analytics/overtime${qs({ year, month, departmentId })}`, { signal }),
  });
}

// ── Monthly Timesheet ──
export interface TimesheetEmployee {
  employeeId: number;
  employeeName: string;
  /** The template's "Role". */
  designation: string | null;
  /** On screen only. */
  department: string | null;
  /** totalHours − overtimeHours (overtime is already inside clocked time). */
  regularHours: number;
  /** Approved overtime in the range. */
  overtimeHours: number;
  /** Worked hours in the range, as in Daily Punches. */
  totalHours: number;
}

export interface TimesheetDay {
  employeeId: number;
  /** YYYY-MM-DD. */
  date: string;
  /** ISO timestamps; lastOut is null while a shift is open. */
  firstIn: string;
  lunchOut: string | null;
  lunchIn: string | null;
  lastOut: string | null;
  stillClockedIn: boolean;
  /** The clock-out was guessed by the auto-close job (11:59:59 PM), not clicked — time out and hours are unreliable. */
  clockOutEstimated: boolean;
  /** On screen only (not in the Excel): split shifts, paused minutes (lunch included), late, where clocked. */
  shifts: number;
  breakMinutes: number;
  workedMinutes: number;
  late: boolean;
  sources: Array<'web' | 'desktop'>;
  taskDetail: string | null;
}

export interface TimesheetReport {
  /** YYYY-MM-DD, inclusive. */
  from: string;
  to: string;
  /** False until company work hours are set; nobody is marked late then. */
  lateTracking: boolean;
  /** Every rostered employee, by name. */
  employees: TimesheetEmployee[];
  /** One entry per employee per day they clocked in. */
  days: TimesheetDay[];
  /** Why an employee has no punch on a day (same rules as Attendance Summary). */
  statuses: TimesheetDayStatus[];
}

export type TimesheetStatusKind = 'not_joined' | 'holiday' | 'weekly_off' | 'leave' | 'absent';

export interface TimesheetDayStatus {
  employeeId: number;
  /** YYYY-MM-DD. */
  date: string;
  kind: TimesheetStatusKind;
  /** e.g. "Leave (Sick Leave)", "Holiday (Dashain)", "Weekly off", "Absent". */
  label: string;
}

export function useTimesheet(from: string, to: string, departmentId: number | null, enabled = true) {
  return useQuery({
    queryKey: ['reports', 'timesheet', from, to, departmentId] as const,
    queryFn: ({ signal }) =>
      api.get<TimesheetReport>(`/analytics/timesheet${qs({ from, to, departmentId })}`, { signal }),
    enabled,
  });
}

// ── Tax Summary ──
export interface TaxSummaryRow {
  employeeId: number;
  employeeName: string;
  designation: string | null;
  department: string | null;
  /** Null when no PAN is on file. */
  panNo: string | null;
  monthlyGross: number;
  annualisedGross: number;
  monthlyTds: number;
  estimatedAnnualTds: number;
  /** 'profile' = stored on the tax profile for this month; 'estimate' = bracket estimate. */
  taxSource: 'profile' | 'estimate';
}

/** A Nepali (Bikram Sambat) date; month is 1–12 with Baisakh = 1. */
export interface BsDate { year: number; month: number; day: number; monthName: string; label: string }

export interface TaxSummaryReport {
  year: number;
  month: number;
  /** The AD month expressed in Nepali dates. */
  periodBs: { from: BsDate; to: BsDate };
  etds: {
    /** Last day of the AD month (YYYY-MM-DD), when salary and its TDS are paid. */
    payDate: string;
    payDateBs: BsDate;
    /** YYYY-MM-DD */
    dueDate: string;
    dueDateBs: BsDate;
    dueDay: number;
  };
  rows: TaxSummaryRow[];
}

export function useTaxSummary(year: number, month: number, departmentId: number | null) {
  return useQuery({
    queryKey: ['reports', 'tax-summary', year, month, departmentId] as const,
    queryFn: ({ signal }) =>
      api.get<TaxSummaryReport>(`/analytics/tax-summary${qs({ year, month, departmentId })}`, { signal }),
  });
}

// ── Starred reports (stored per user: PUT /preferences/reports.starred) ──
const starredKey = ['reports', 'starred'] as const;

export function useStarredReports() {
  return useQuery({
    queryKey: starredKey,
    queryFn: async ({ signal }) => {
      const res = await api.get<{ key: string; value: string[] | null }>('/preferences/reports.starred', { signal });
      return res.value ?? [];
    },
    staleTime: Infinity, // only this user changes it, through useToggleStar
  });
}

/** Star/unstar with an optimistic update; rolls back if the save fails. */
export function useToggleStar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (next: string[]) => api.put('/preferences/reports.starred', { value: next }),
    onMutate: async (next: string[]) => {
      await queryClient.cancelQueries({ queryKey: starredKey });
      const previous = queryClient.getQueryData<string[]>(starredKey);
      queryClient.setQueryData(starredKey, next);
      return { previous };
    },
    onError: (_err, _next, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(starredKey, ctx.previous);
    },
  });
}

// ── Report requests ("Ask for a report") ──
export type ReportRequestStatus = 'open' | 'planned' | 'done' | 'declined';

export interface ReportRequest {
  id: number;
  title: string;
  description: string;
  status: ReportRequestStatus;
  requestedBy: { id: number; name: string } | null;
  createdAt: string;
  updatedAt: string;
}

const requestsKey = ['reports', 'requests'] as const;

export function useReportRequests() {
  return useQuery({
    queryKey: requestsKey,
    queryFn: ({ signal }) => api.get<ReportRequest[]>('/report-requests', { signal }),
  });
}

export function useCreateReportRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { title: string; description: string }) => api.post<ReportRequest>('/report-requests', input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: requestsKey }),
  });
}

export function useUpdateReportRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: ReportRequestStatus }) =>
      api.patch<ReportRequest>(`/report-requests/${id}`, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: requestsKey }),
  });
}

// ── Salary Sheet (admin only) ──
export type EmploymentType = 'staff' | 'intern';

export interface SalarySheetRow {
  employeeId: number;
  employeeName: string;
  designation: string | null;
  department: string | null;
  role: string;
  /** False when no salary was in effect that month (never entered, or cleared). */
  salarySet: boolean;
  baseSalary: number;
  overtimePay: number;
  grossPay: number;
  leaveDeduction: number;
  tax: number;
  totalDeductions: number;
  netPay: number;
}

export interface SalarySheetReport { year: number; month: number; rows: SalarySheetRow[] }

export function useSalarySheet(year: number, month: number, departmentId: number | null, employmentType: EmploymentType | null) {
  return useQuery({
    queryKey: ['reports', 'salary-sheet', year, month, departmentId, employmentType] as const,
    queryFn: ({ signal }) =>
      api.get<SalarySheetReport>(`/analytics/salary-sheet${qs({ year, month, departmentId, employmentType })}`, { signal }),
  });
}

// ── People reports ──
interface Person { employeeId: number; employeeName: string; department: string | null; designation: string | null }
interface DataGaps { missingStartDate: number; missingExitDate: number }

export interface DepartmentBreakdownReport {
  from: string;
  /** Last day counted — the range end, or today if that is earlier. */
  to: string;
  /** Today; headcount is as of this day. */
  asOf: string;
  rows: { department: string; headcount: number; joined: number; left: number; net: number }[];
  dataGaps: DataGaps;
}

export function useDepartmentBreakdown(from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: ['reports', 'department-breakdown', from, to] as const,
    queryFn: ({ signal }) =>
      api.get<DepartmentBreakdownReport>(`/analytics/department-breakdown${qs({ from, to })}`, { signal }),
    enabled,
  });
}

export interface TenureRow extends Person { startDate: string | null; years: number | null; band: string }
export interface TenureReport {
  asOf: string;
  bands: { key: string; label: string; count: number }[];
  averageYears: number | null;
  rows: TenureRow[];
}

export function useTenure(departmentId: number | null) {
  return useQuery({
    queryKey: ['reports', 'tenure', departmentId] as const,
    queryFn: ({ signal }) => api.get<TenureReport>(`/analytics/tenure${qs({ departmentId })}`, { signal }),
  });
}

export interface HireRow extends Person { date: string }
export interface ExitRow extends Person { date: string; exitType: string | null }
export interface HiresExitsReport {
  from: string;
  /** Last day counted — the range end, or today if that is earlier (before `from` for a future range). */
  to: string;
  asOf: string;
  trend: { month: string; hires: number; exits: number; net: number }[];
  hires: HireRow[];
  exits: ExitRow[];
  dataGaps: DataGaps;
}

export function useHiresExits(from: string, to: string, departmentId: number | null, enabled = true) {
  return useQuery({
    queryKey: ['reports', 'hires-exits', from, to, departmentId] as const,
    queryFn: ({ signal }) =>
      api.get<HiresExitsReport>(`/analytics/hires-exits${qs({ from, to, departmentId })}`, { signal }),
    enabled,
  });
}

export interface SalaryDistributionReport {
  bins: { from: number; to: number; count: number }[];
  stats: { count: number; median: number | null; average: number | null; min: number | null; max: number | null };
  missingSalary: number;
}

export function useSalaryDistribution(departmentId: number | null) {
  return useQuery({
    queryKey: ['reports', 'salary-distribution', departmentId] as const,
    queryFn: ({ signal }) => api.get<SalaryDistributionReport>(`/analytics/salary-distribution${qs({ departmentId })}`, { signal }),
  });
}

// ── Performance reports ──
export type ReviewStatus = 'draft' | 'submitted' | 'acknowledged';

export interface AppraisalRow extends Person {
  reviewId: number;
  reviewerName: string | null;
  period: string;
  overallRating: number | null;
  categoryRatings: Record<string, number>;
  status: ReviewStatus;
  submittedAt: string | null;
}

export interface AppraisalResultsReport {
  periods: string[];
  categories: string[];
  averageRating: number | null;
  rows: AppraisalRow[];
}

export function useAppraisalResults(period: string | null, includeDrafts: boolean, departmentId: number | null) {
  return useQuery({
    queryKey: ['reports', 'appraisal-results', period, includeDrafts, departmentId] as const,
    queryFn: ({ signal }) => api.get<AppraisalResultsReport>(
      `/analytics/appraisal-results${qs({ period, includeDrafts: includeDrafts ? 'true' : null, departmentId })}`,
      { signal },
    ),
  });
}

export type GoalCategory = 'individual' | 'team' | 'company';

export interface GoalStatusPeriod {
  period: string;
  total: number;
  achieved: number;
  inProgress: number;
  atRisk: number;
  missed: number;
  achievedPct: number | null;
}

export function useGoalStatus(category: GoalCategory | null, departmentId: number | null) {
  return useQuery({
    queryKey: ['reports', 'goal-status', category, departmentId] as const,
    queryFn: ({ signal }) => api.get<{ periods: GoalStatusPeriod[] }>(`/analytics/goal-status${qs({ category, departmentId })}`, { signal }),
  });
}
