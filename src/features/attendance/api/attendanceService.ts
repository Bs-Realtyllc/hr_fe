import { api } from '@/lib/api';

export interface AttendanceRecord {
  id: number;
  date: string;
  clockIn: string | null;
  clockOut: string | null;
  activeHours: number;
  breakHours: number;
  breakCount: number;
  overtimeHours: number;
  status: 'Active' | 'Inactive' | 'Absent' | 'Leave';
}

interface AttendanceResponse {
  status: string;
  data: AttendanceRecord[];
}

export interface ClockRange {
  from: string;
  to: string;
}

export interface ClockStats {
  total_minutes: number;
  active_minutes: number;
  break_minutes: number;
}

export interface ClockChartEntry {
  date: string;
  active_minutes: number;
  break_minutes: number;
}

export const attendanceService = {
  // Get attendance records for the logged-in employee
  getMyAttendance: async () => {
    return api.get<AttendanceResponse>('/clock/attendance/me');
  },

  // get clock stats
  getMyClockStats: async ({ from, to }: ClockRange) => {
    const params = new URLSearchParams({ from, to });
    return api.get<ClockStats>(`/clock/stats?${params.toString()}`);
  },

  // get clock chart data
  getMyClockChart: async ({ from, to }: ClockRange) => {
    const params = new URLSearchParams({ from, to });
    return api.get<ClockChartEntry[]>(`/clock/chart?${params.toString()}`);
  },
};
