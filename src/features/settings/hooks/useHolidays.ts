'use client';
import { useCallback, useEffect, useState } from 'react';
import { ApiError, api, errorMessage } from '@/lib/api';
import type { Flash } from '@/features/profile/hooks/useFlash';
import type { HolidayGroup } from '../holidayGroups';

export interface Holiday {
  id: number;
  name: string;
  message: string | null;
  /** YYYY-MM-DD */
  holiday_date: string;
  year: number;
}

export interface HolidayForm {
  name: string;
  holiday_date: string;
  /** Optional last day for a multi-day holiday (e.g. Dashain); '' for one day. */
  end_date: string;
  message: string;
}

const EMPTY_FORM: HolidayForm = { name: '', holiday_date: '', end_date: '', message: '' };

/** Days from `from` to `to`, inclusive (YYYY-MM-DD). */
export function rangeDays(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
}

/** Settings → Holidays: list a year's company holidays, add and remove them (admin only). */
export function useHolidays(flash: Flash) {
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [form, setForm] = useState<HolidayForm>(EMPTY_FORM);
  const [adding, setAdding] = useState(false);
  const [removingId, setRemovingId] = useState<number | null>(null);

  const load = useCallback(async (y: number) => {
    setLoaded(false);
    try {
      setHolidays(await api.get<Holiday[]>(`/holidays?year=${y}`));
    } catch (err) {
      setHolidays([]);
      flash(errorMessage(err, 'Unable to load holidays.'), 'err');
    } finally {
      setLoaded(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- flash is recreated every render
  }, []);

  useEffect(() => {
    load(year);
  }, [year, load]);

  const add = async () => {
    const name = form.name.trim();
    if (!name) return flash('Enter a holiday name.', 'err');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.holiday_date)) return flash('Pick a date for the holiday.', 'err');
    const endDate = form.end_date && form.end_date !== form.holiday_date ? form.end_date : null;
    if (endDate && endDate < form.holiday_date) return flash('The end date cannot be before the start date.', 'err');
    if (endDate && rangeDays(form.holiday_date, endDate) > 31) return flash('A holiday range can be at most 31 days.', 'err');

    setAdding(true);
    try {
      const holidayYear = Number(form.holiday_date.slice(0, 4));
      await api.post('/holidays', {
        name,
        holiday_date: form.holiday_date,
        end_date: endDate,
        year: holidayYear,
        message: form.message.trim() || null,
      });
      setForm(EMPTY_FORM);
      flash(endDate ? `${name} added for ${rangeDays(form.holiday_date, endDate)} days.` : `${name} added.`);
      // Show the year the holiday was added to.
      if (holidayYear !== year) setYear(holidayYear);
      else await load(year);
    } catch (err) {
      // holidays.holiday_date is unique: one holiday per date. A range's 409 already names the day.
      if (err instanceof ApiError && err.status === 409 && !endDate) flash('There is already a holiday on that date.', 'err');
      else flash(errorMessage(err, 'Unable to add the holiday.'), 'err');
    } finally {
      setAdding(false);
    }
  };

  /** Removes a holiday, or every day of a multi-day one (a group from groupHolidays). */
  const removeGroup = async (group: HolidayGroup) => {
    const key = group.ids[0];
    setRemovingId(key);
    try {
      const results = await Promise.allSettled(group.ids.map((id) => api.delete(`/holidays/${id}`)));
      const failed = results.filter((r) => r.status === 'rejected').length;
      if (failed) flash(`Couldn't remove ${failed} of ${group.days} days of ${group.name}. Try again.`, 'err');
      else flash(group.days > 1 ? `${group.name} removed (${group.days} days).` : `${group.name} removed.`);
    } finally {
      setRemovingId(null);
      await load(year);
    }
  };

  /** After a bulk add: show the year of `date` (reloading if it's already shown). */
  const showYearOf = async (date: string) => {
    const y = Number(date.slice(0, 4));
    if (y !== year) setYear(y);
    else await load(year);
  };

  return { year, setYear, holidays, loaded, form, setForm, adding, add, removingId, removeGroup, showYearOf };
}

export type HolidaysState = ReturnType<typeof useHolidays>;
