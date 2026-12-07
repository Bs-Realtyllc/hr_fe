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

export const attendanceService = {
  // Get attendance records for the logged-in employee
  getMyAttendance: async () => {
    return api.get<AttendanceResponse>('/clock/attendance/me');
  },
};
