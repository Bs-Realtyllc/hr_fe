import type { ClockChartEntry } from '../api/attendanceService';

export interface AttendanceSummaryItem {
  title: string;
  value: string;
  description?: string;
}

export type Period = 'last7days' | 'thismonth' | 'last30days' | 'custom';

export interface WorkingHoursData {
  day: string;
  activeHours: number;
  breakHours: number;
  overtimeHours: number;
}

export interface WorkEntry {
  date: string; // dd/MM/yyyy
  clockIn: string;
  clockOut: string;
  activeHours: number;
  breakHours: number;
  breakCount: number;
  overtimeHours: number;
  status: 'Active' | 'Inactive' | 'Absent' | 'Leave';
}

export interface AttendanceHoursSummary {
  totalHours: number;
  activeHours: number;
  breakHours: number;
  overtimeHours: number;
}

export interface AttendanceLogsProps {
  period: Period;
  startDate: string;
  endDate: string;
}

export interface WorkHoursChartProps {
  data?: WorkingHoursData[];
  clockData?: ClockChartEntry[];
  period?: Period;
  startDate?: string;
  endDate?: string;
  entries?: WorkEntry[];
  title?: string;
}
