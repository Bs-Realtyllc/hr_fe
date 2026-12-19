'use client';
import { useEffect, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { getQueryClient } from '@/providers/getQueryClient';
import { reportKeys } from '@/features/reports/api';
import type { Flash } from '@/features/profile/hooks/useFlash';

interface WorkPolicyForm {
  /** JS day numbers that are off, ascending: 0 = Sunday … 6 = Saturday. */
  weeklyOffDays: number[];
  /** String so the field can be cleared while typing. */
  overtimeCapHours: string;
  /** Attendance below this % is flagged in the Attendance Summary report. */
  attendanceThresholdPct: string;
}

const EMPTY: WorkPolicyForm = { weeklyOffDays: [], overtimeCapHours: '', attendanceThresholdPct: '' };

/** Settings → Work Week: weekly days off, the monthly overtime cap and the attendance threshold (admin only). */
export function useWorkPolicy(flash: Flash) {
  const [values, setValues] = useState<WorkPolicyForm>(EMPTY);
  // Last loaded/saved values — Save is enabled only when the form differs.
  const [saved, setSaved] = useState<WorkPolicyForm>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const data = await api.get<{ weekly_off_days: number[]; overtime_cap_hours: number; attendance_threshold_pct: number }>('/work-policy');
        const next = {
          weeklyOffDays: data.weekly_off_days,
          overtimeCapHours: String(data.overtime_cap_hours),
          attendanceThresholdPct: String(data.attendance_threshold_pct),
        };
        setValues(next);
        setSaved(next);
      } catch (err) {
        flash(errorMessage(err, 'Unable to load the work week.'), 'err');
      } finally {
        setLoaded(true);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on mount
  }, []);

  const isDirty =
    values.overtimeCapHours !== saved.overtimeCapHours ||
    values.attendanceThresholdPct !== saved.attendanceThresholdPct ||
    values.weeklyOffDays.join(',') !== saved.weeklyOffDays.join(',');

  const toggleDayOff = (day: number) =>
    setValues((prev) => ({
      ...prev,
      weeklyOffDays: prev.weeklyOffDays.includes(day)
        ? prev.weeklyOffDays.filter((d) => d !== day)
        : [...prev.weeklyOffDays, day].sort((a, b) => a - b),
    }));

  const setOvertimeCapHours = (value: string) => setValues((prev) => ({ ...prev, overtimeCapHours: value }));
  const setAttendanceThresholdPct = (value: string) => setValues((prev) => ({ ...prev, attendanceThresholdPct: value }));

  const save = async () => {
    if (values.weeklyOffDays.length >= 7) {
      flash('At least one day of the week must be a working day.', 'err');
      return;
    }
    const cap = Number(values.overtimeCapHours);
    if (values.overtimeCapHours.trim() === '' || !Number.isInteger(cap) || cap < 0 || cap > 300) {
      flash('Overtime cap: enter a whole number of hours from 0 to 300.', 'err');
      return;
    }
    const threshold = Number(values.attendanceThresholdPct);
    if (values.attendanceThresholdPct.trim() === '' || !Number.isInteger(threshold) || threshold < 1 || threshold > 100) {
      flash('Attendance threshold: enter a whole percentage from 1 to 100.', 'err');
      return;
    }
    setSaving(true);
    try {
      await api.put('/work-policy', { weekly_off_days: values.weeklyOffDays, overtime_cap_hours: cap, attendance_threshold_pct: threshold });
      setSaved(values);
      // Attendance and overtime reports use these — refetch them.
      await getQueryClient().invalidateQueries({ queryKey: reportKeys.all });
      flash('Work week saved.');
    } catch (err) {
      flash(errorMessage(err, 'Unable to save the work week.'), 'err');
    } finally {
      setSaving(false);
    }
  };

  return { values, toggleDayOff, setOvertimeCapHours, setAttendanceThresholdPct, loaded, saving, isDirty, save };
}

export type WorkPolicyState = ReturnType<typeof useWorkPolicy>;
