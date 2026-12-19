'use client';

import { useEffect, useState } from 'react';
import { attendanceService } from '../api/attendanceService';
import type { AttendanceRecord } from '../api/attendanceService';

export function useAttendance() {
  const [entries, setEntries] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const fetchAttendance = async () => {
      try {
        setLoading(true);
        setError(null);

        const response = await attendanceService.getMyAttendance();

        if (!cancelled) {
          setEntries(response.data);
        }
      } catch (err) {
        if (!cancelled) {
          setError('Failed to fetch attendance records.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchAttendance();

    return () => {
      cancelled = true;
    };
  }, []);

  return { entries, loading, error };
}
