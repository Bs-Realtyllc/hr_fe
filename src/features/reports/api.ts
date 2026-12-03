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
export type BalanceLeaveType = 'sick' | 'bereavement' | 'maternity' | 'paternity';

export interface LeaveBalanceRow {
  employeeId: number;
  employeeName: string;
  department: string | null;
  designation: string | null;
  balances: Partial<Record<BalanceLeaveType, { total: number; taken: number; remaining: number }>>;
}

export interface LeaveBalanceReport {
  year: number;
  leaveTypes: BalanceLeaveType[];
  rows: LeaveBalanceRow[];
}

export function useLeaveBalance(year: number, departmentId: number | null) {
  return useQuery({
    queryKey: reportKeys.leaveBalance(year, departmentId),
    queryFn: ({ signal }) =>
      api.get<LeaveBalanceReport>(`/analytics/leave-balance${qs({ year, departmentId })}`, { signal }),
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
  to: string;
  thresholdPct: number;
  lateTracking: boolean;
  holidays: number;
  rows: AttendanceSummaryRow[];
}

export function useAttendanceSummary(year: number, month: number, departmentId: number | null) {
  return useQuery({
    queryKey: ['reports', 'attendance-summary', year, month, departmentId] as const,
    queryFn: ({ signal }) =>
      api.get<AttendanceSummaryReport>(
        `/analytics/attendance-summary${qs({ year, month, departmentId })}`,
        { signal },
      ),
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
