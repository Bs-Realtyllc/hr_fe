'use client';
import { useEffect, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { getQueryClient } from '@/providers/getQueryClient';
import { reportKeys } from '@/features/reports/api';
import { leaveTypeKeys, type LeaveType } from '@/features/leaves/leaveTypes';
import type { Flash } from '@/features/profile/hooks/useFlash';
import { EMPTY_LEAVE_TYPE_FORM, leaveTypeFormError, toLeaveTypeBody, toLeaveTypeForm, type LeaveTypeForm } from '../leaveTypeForm';

/** What the form is open for: a new type, an existing one (by key), or closed. */
type Editing = { mode: 'new' } | { mode: 'edit'; key: string } | null;

/** Settings → Leave Policy: every leave type (switched-off ones too), added and edited one at a time. */
export function useLeaveTypeSettings(flash: Flash) {
  const [types, setTypes] = useState<LeaveType[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState<Editing>(null);
  const [form, setForm] = useState<LeaveTypeForm>(EMPTY_LEAVE_TYPE_FORM);
  const [saving, setSaving] = useState(false);
  /** Key of the type being switched on/off. */
  const [toggling, setToggling] = useState<string | null>(null);

  const load = async () => {
    try {
      setTypes(await api.get<LeaveType[]>('/leave-types?all=true'));
    } catch (err) {
      flash(errorMessage(err, 'Unable to load leave types.'), 'err');
    } finally {
      setLoaded(true);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on mount
  }, []);

  // Leave forms, the leaves list and the balance report all read the types.
  const refreshOthers = () =>
    Promise.all([
      getQueryClient().invalidateQueries({ queryKey: leaveTypeKeys.all }),
      getQueryClient().invalidateQueries({ queryKey: [...reportKeys.all, 'leave-balance'] }),
    ]);

  const startNew = () => {
    setEditing({ mode: 'new' });
    setForm(EMPTY_LEAVE_TYPE_FORM);
  };

  const startEdit = (t: LeaveType) => {
    setEditing({ mode: 'edit', key: t.key });
    setForm(toLeaveTypeForm(t));
  };

  const cancel = () => setEditing(null);

  const setField = <K extends keyof LeaveTypeForm>(field: K, value: LeaveTypeForm[K]) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const save = async () => {
    if (!editing) return;
    const problem = leaveTypeFormError(form);
    if (problem) {
      flash(problem, 'err');
      return;
    }
    setSaving(true);
    try {
      const body = toLeaveTypeBody(form);
      if (editing.mode === 'new') {
        await api.post('/leave-types', body);
        flash(`${body.name} added.`);
      } else {
        const current = types.find((t) => t.key === editing.key);
        await api.put(`/leave-types/${encodeURIComponent(editing.key)}`, { ...body, active: current?.active ?? true });
        flash(`${body.name} saved. This year's balances were updated.`);
      }
      setEditing(null);
      await load();
      await refreshOthers();
    } catch (err) {
      flash(errorMessage(err, 'Unable to save the leave type.'), 'err');
    } finally {
      setSaving(false);
    }
  };

  /** Switching a type off hides it from new requests; past requests and balances stay. */
  const toggleActive = async (t: LeaveType) => {
    setToggling(t.key);
    try {
      const body = toLeaveTypeBody(toLeaveTypeForm(t));
      await api.put(`/leave-types/${encodeURIComponent(t.key)}`, { ...body, active: !t.active });
      flash(t.active ? `${t.name} switched off. It can't be picked for new requests.` : `${t.name} switched back on.`);
      await load();
      await refreshOthers();
    } catch (err) {
      flash(errorMessage(err, 'Unable to update the leave type.'), 'err');
    } finally {
      setToggling(null);
    }
  };

  return { types, loaded, editing, form, setField, saving, toggling, startNew, startEdit, cancel, save, toggleActive };
}

export type LeaveTypeSettingsState = ReturnType<typeof useLeaveTypeSettings>;
