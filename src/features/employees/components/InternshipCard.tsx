'use client';
import { useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { showToast } from '@/lib/toast';
import type { Employee, InternshipStatus } from '@/types';
import { fmtDate } from '../utils';

/** Internship length when none is set (same as the backend's DEFAULT_INTERNSHIP_DAYS). */
export const DEFAULT_INTERNSHIP_DAYS = 90;

export const INTERNSHIP_STATUS_LABELS: Record<InternshipStatus, string> = {
  active: 'Active',
  completed: 'Completed',
  converted: 'Converted to employee',
  terminated: 'Terminated',
};

/**
 * Admin-only: an intern's internship length (raise it to extend) and status,
 * which feed the Intern Duration report.
 */
export default function InternshipCard({ employee }: { employee: Employee }) {
  const [days, setDays] = useState(String(employee.internship_days ?? DEFAULT_INTERNSHIP_DAYS));
  const [status, setStatus] = useState<InternshipStatus>(employee.internship_status ?? 'active');
  const [saved, setSaved] = useState({ days, status });
  const [saving, setSaving] = useState(false);

  const daysNumber = Number(days);
  const daysValid = Number.isInteger(daysNumber) && daysNumber >= 1 && daysNumber <= 730;
  const dirty = days !== saved.days || status !== saved.status;

  const save = async () => {
    if (!daysValid) return;
    setSaving(true);
    try {
      await api.put(`/employees/${employee.id}`, { internship_days: daysNumber, internship_status: status });
      setSaved({ days, status });
      showToast('success', 'Internship details saved');
    } catch (err) {
      showToast('error', errorMessage(err, 'Could not save internship details.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <div className="flex items-center justify-between" style={{ marginBottom: 12 }}>
        <div className="font-semibold">Internship</div>
        <button type="button" className="btn btn-primary btn-sm" disabled={!dirty || !daysValid || saving} onClick={save}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>

      <div className="grid-2" style={{ gap: 12 }}>
        <div>
          <label className="form-label">Joining date</label>
          <div className="text-sm" style={{ paddingTop: 8 }}>
            {employee.start_date ? fmtDate(employee.start_date) : <span className="text-muted">Not set</span>}
          </div>
        </div>
        <div>
          <label className="form-label" htmlFor="internship-days">Duration (days)</label>
          <input
            id="internship-days"
            className="form-input"
            type="number"
            min={1}
            max={730}
            value={days}
            onChange={e => setDays(e.target.value)}
          />
          {!daysValid && <div className="text-sm" style={{ color: 'var(--color-error)', marginTop: 4 }}>Enter 1–730 days.</div>}
        </div>
        <div>
          <label className="form-label" htmlFor="internship-status">Status</label>
          <select
            id="internship-status"
            className="form-select"
            value={status}
            onChange={e => setStatus(e.target.value as InternshipStatus)}
          >
            {(Object.keys(INTERNSHIP_STATUS_LABELS) as InternshipStatus[]).map(s => (
              <option key={s} value={s}>{INTERNSHIP_STATUS_LABELS[s]}</option>
            ))}
          </select>
        </div>
      </div>
      <p className="text-muted text-sm" style={{ marginTop: 12 }}>
        {DEFAULT_INTERNSHIP_DAYS} days by default; raise it to extend the internship. Days completed (shown in the Intern
        Duration report) leave out leave and absent days.
      </p>
    </div>
  );
}
