import { api } from '@/lib/api';
import type { components } from '@/types/api/schema';

// Use generated backend types
export type AttendanceRecord = components['schemas']['AttendanceRecord'];

export type ClockStats = {
  total_minutes: number;
  active_minutes: number;
  break_minutes: number;
};

export type ClockChartEntry = {
  date: string;
  active_minutes: number;
  break_minutes: number;
};

export type ClockRange = {
  from: string;
  to: string;
};

type AttendanceResponse = Omit<components['schemas']['AttendanceResponse'], 'data'> & {
  data: AttendanceRecord[];
};

export const attendanceService = {
  getMyAttendance: async () => {
    return api.get<AttendanceResponse>('/clock/attendance/me');
  },

  getMyClockStats: async ({ from, to }: ClockRange) => {
    const params = new URLSearchParams({ from, to });

    return api.get<ClockStats>(`/clock/stats?${params.toString()}`);
  },

  getMyClockChart: async ({ from, to }: ClockRange) => {
    const params = new URLSearchParams({ from, to });

    return api.get<ClockChartEntry[]>(`/clock/chart?${params.toString()}`);
  },
};
