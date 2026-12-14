'use client';
import { useEffect, useState } from 'react';
import Button from '@/components/ui/Button/Button';
import { api, errorMessage } from '@/lib/api';
import { showToast } from '@/lib/toast';
import { getQueryClient } from '@/providers/getQueryClient';
import { reportKeys } from '../api';

export interface BalanceAdjustment {
  id: number;
  leave_type: string;
  days: number;
  reason: string;
  created_at: string;
  created_by: string | null;
}

/** "+2" / "−1.5" */
function signed(n: number): string {
  const v = Math.round(Math.abs(n) * 10) / 10;
  return n > 0 ? `+${v}` : `−${v}`;
}

/** The first problem with an adjustment, or null when it can be saved. */
export function adjustError(days: string, reason: string): string | null {
  const n = Number(days);
  if (!days.trim() || !Number.isFinite(n) || n === 0) return 'Enter the days to add (e.g. 2) or take away (e.g. -1).';
  if (!Number.isInteger(n * 2) || Math.abs(n) > 366) return 'Use whole or half days, up to 366.';
  if (!reason.trim()) return 'Add a reason, so everyone can see why the balance changed.';
  return null;
}

interface Props {
  employeeId: number;
  employeeName: string;
  /** Types that keep a balance, in display order. */
  types: { key: string; name: string }[];
  onClose: () => void;
}

/** Leave Balance report (admin): add or take away days from one employee's balance, with a reason, and see past changes. */
export default function AdjustBalanceModal({ employeeId, employeeName, types, onClose }: Props) {
  const [leaveType, setLeaveType] = useState(types[0]?.key ?? '');
  const [days, setDays] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState<BalanceAdjustment[] | null>(null);
  const typeName = (key: string) => types.find((t) => t.key === key)?.name ?? key;

  const loadHistory = async () => {
    try {
      setHistory(await api.get<BalanceAdjustment[]>(`/leave-balances/adjustments?employee_id=${employeeId}`));
    } catch (err) {
      setHistory([]);
      showToast('error', errorMessage(err, 'Unable to load the changes.'));
    }
  };

  useEffect(() => {
    loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per employee
  }, [employeeId]);

  const save = async () => {
    const problem = adjustError(days, reason);
    if (problem) {
      showToast('error', problem);
      return;
    }
    setSaving(true);
    try {
      const res = await api.post<{ remaining: number }>('/leave-balances/adjustments', {
        employee_id: employeeId,
        leave_type: leaveType,
        days: Number(days),
        reason: reason.trim(),
      });
      // The balance and monthly leave reports both show this balance.
      await Promise.all([
        getQueryClient().invalidateQueries({ queryKey: [...reportKeys.all, 'leave-balance'] }),
        getQueryClient().invalidateQueries({ queryKey: [...reportKeys.all, 'leave-monthly'] }),
      ]);
      setDays('');
      setReason('');
      await loadHistory();
      showToast('success', `Saved. ${employeeName} has ${res.remaining} ${res.remaining === 1 ? 'day' : 'days'} left now.`);
    } catch (err) {
      showToast('error', errorMessage(err, 'Unable to change the balance.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Adjust {employeeName}&apos;s balance</h2>
          <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <p className="text-muted" style={{ fontSize: 13, marginBottom: 12 }}>
          Add or take away days by hand, for example leave taken before the app was used or an extra day given by management.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          {types.length > 1 && (
            <div className="form-group">
              <label className="form-label" htmlFor="adjust_type">Leave</label>
              <select id="adjust_type" className="form-select" value={leaveType} onChange={(e) => setLeaveType(e.target.value)}>
                {types.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}
              </select>
            </div>
          )}
          <div className="form-group">
            <label className="form-label" htmlFor="adjust_days">Days (+ to add, − to take away)</label>
            <input id="adjust_days" className="form-input" type="number" step={0.5} placeholder="e.g. -1" value={days} onChange={(e) => setDays(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="adjust_reason">Reason</label>
            <input
              id="adjust_reason"
              className="form-input"
              maxLength={200}
              placeholder="e.g. Leave taken in March before the app"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <div className="flex gap-3 justify-between" style={{ marginTop: 16 }}>
            <Button variant="text" size="small" type="button" onClick={onClose}>Close</Button>
            <Button variant="primary" size="small" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
          </div>
        </form>

        <div style={{ borderTop: '1px solid var(--color-border)', marginTop: 16, paddingTop: 12 }}>
          <div className="form-label">Changes this year</div>
          {history == null ? (
            <p className="text-muted" style={{ fontSize: 13 }}>Loading…</p>
          ) : history.length === 0 ? (
            <p className="text-muted" style={{ fontSize: 13 }}>None yet.</p>
          ) : (
            <ul style={{ fontSize: 13, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {history.map((h) => (
                <li key={h.id}>
                  <strong>{signed(h.days)}</strong> {typeName(h.leave_type)} · {h.reason}
                  <span className="text-muted">
                    {' '}· {new Date(h.created_at).toLocaleDateString()}
                    {h.created_by && ` by ${h.created_by}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
