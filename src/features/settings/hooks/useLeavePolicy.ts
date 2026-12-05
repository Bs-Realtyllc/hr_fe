'use client';
import { useEffect, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { getQueryClient } from '@/providers/getQueryClient';
import { reportKeys } from '@/features/reports/api';
import type { Flash } from '@/features/profile/hooks/useFlash';

export const LEAVE_POLICY_TYPES = [
  { type: 'sick', label: 'Sick Leave' },
  { type: 'bereavement', label: 'Bereavement Leave' },
  { type: 'maternity', label: 'Maternity Leave' },
  { type: 'paternity', label: 'Paternity Leave' },
] as const;

export type LeavePolicyType = (typeof LEAVE_POLICY_TYPES)[number]['type'];

/** Form values are strings so a field can be cleared while typing. */
type LeavePolicyForm = Record<LeavePolicyType, string>;

const EMPTY: LeavePolicyForm = { sick: '', bereavement: '', maternity: '', paternity: '' };

/** Settings → Leave Policy: days per year for each leave type (admin only). */
export function useLeavePolicy(flash: Flash) {
  const [values, setValues] = useState<LeavePolicyForm>(EMPTY);
  // Last loaded/saved values — Save is enabled only when the form differs.
  const [saved, setSaved] = useState<LeavePolicyForm>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const rows = await api.get<{ leave_type: LeavePolicyType; days_per_year: number }[]>('/leave-policy');
        const next = { ...EMPTY };
        for (const r of rows) next[r.leave_type] = String(r.days_per_year);
        setValues(next);
        setSaved(next);
      } catch (err) {
        flash(errorMessage(err, 'Unable to load the leave policy.'), 'err');
      } finally {
        setLoaded(true);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on mount
  }, []);

  const isDirty = LEAVE_POLICY_TYPES.some(({ type }) => values[type] !== saved[type]);

  const setDays = (type: LeavePolicyType, value: string) => setValues((prev) => ({ ...prev, [type]: value }));

  const save = async () => {
    for (const { type, label } of LEAVE_POLICY_TYPES) {
      const n = Number(values[type]);
      if (values[type].trim() === '' || !Number.isInteger(n) || n < 0 || n > 365) {
        flash(`${label}: enter a whole number of days from 0 to 365.`, 'err');
        return;
      }
    }
    setSaving(true);
    try {
      await api.put('/leave-policy', {
        sick: Number(values.sick),
        bereavement: Number(values.bereavement),
        maternity: Number(values.maternity),
        paternity: Number(values.paternity),
      });
      setSaved(values);
      // This year's balances changed with the policy — refetch the balance report.
      await getQueryClient().invalidateQueries({ queryKey: [...reportKeys.all, 'leave-balance'] });
      flash("Leave policy saved. This year's balances were updated.");
    } catch (err) {
      flash(errorMessage(err, 'Unable to save the leave policy.'), 'err');
    } finally {
      setSaving(false);
    }
  };

  return { values, setDays, loaded, saving, isDirty, save };
}

export type LeavePolicyState = ReturnType<typeof useLeavePolicy>;
