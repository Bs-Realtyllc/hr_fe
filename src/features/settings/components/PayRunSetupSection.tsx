'use client';
// Payroll Setup section in Settings: PF/SSF statutory rates, income tax slabs,
// and each employee's retirement scheme / marital status.
import { useEffect, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { showToast } from '@/lib/toast';

interface Slab { upTo: number | null; rate: number }
interface Settings {
  pf_employee_rate: number;
  pf_employer_rate: number;
  ssf_employee_rate: number;
  ssf_employer_rate: number;
  tax_slabs: { single: Slab[]; married: Slab[] };
  updated_at: string | null;
}
interface EmployeeRow {
  id: number;
  name: string;
  designation: string | null;
  pan_no: string | null;
  retirement_scheme: 'none' | 'pf' | 'ssf';
  marital_status: 'single' | 'married';
}

const RATE_FIELDS: { key: keyof Settings; label: string }[] = [
  { key: 'pf_employee_rate', label: 'PF — employee %' },
  { key: 'pf_employer_rate', label: 'PF — employer %' },
  { key: 'ssf_employee_rate', label: 'SSF — employee %' },
  { key: 'ssf_employer_rate', label: 'SSF — employer %' },
];

// Admin-only section — canEdit is always true here; kept as a constant for clarity.
export default function PayRunSetupSection() {
  const canEdit = true;
  const [settings, setSettings] = useState<Settings | null>(null);
  const [saving, setSaving] = useState(false);
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);

  useEffect(() => {
    api.get<Settings>('/payroll/settings').then(setSettings).catch((err) => showToast('error', errorMessage(err, 'Failed to load payroll settings')));
    api.get<EmployeeRow[]>('/payroll').then(setEmployees).catch(() => setEmployees([]));
  }, []);

  if (!settings) return <div className="card" style={{ padding: 32, textAlign: 'center', color: 'var(--color-text-muted)' }}>Loading…</div>;

  const setSlab = (set: 'single' | 'married', i: number, patch: Partial<Slab>) =>
    setSettings({
      ...settings,
      tax_slabs: { ...settings.tax_slabs, [set]: settings.tax_slabs[set].map((s, j) => (j === i ? { ...s, ...patch } : s)) },
    });
  const addSlab = (set: 'single' | 'married') => {
    const list = settings.tax_slabs[set];
    // Insert before the open-ended top slab, which must stay last.
    const prev = list.length > 1 ? list[list.length - 2].upTo ?? 0 : 0;
    const next = [...list.slice(0, -1), { upTo: prev + 100000, rate: 0 }, list[list.length - 1]];
    setSettings({ ...settings, tax_slabs: { ...settings.tax_slabs, [set]: next } });
  };
  const removeSlab = (set: 'single' | 'married', i: number) =>
    setSettings({ ...settings, tax_slabs: { ...settings.tax_slabs, [set]: settings.tax_slabs[set].filter((_, j) => j !== i) } });

  async function save() {
    if (!settings) return;
    setSaving(true);
    try {
      setSettings(await api.put<Settings>('/payroll/settings', settings));
      showToast('success', 'Payroll settings saved — used from the next calculation');
    } catch (err) {
      showToast('error', errorMessage(err, 'Failed to save settings'));
    } finally {
      setSaving(false);
    }
  }

  async function saveProfile(row: EmployeeRow, patch: Partial<EmployeeRow>) {
    const next = { ...row, ...patch };
    setEmployees((prev) => prev.map((e) => (e.id === row.id ? next : e)));
    try {
      await api.put(`/payroll/${row.id}/pay-profile`, { retirement_scheme: next.retirement_scheme, marital_status: next.marital_status });
    } catch (err) {
      setEmployees((prev) => prev.map((e) => (e.id === row.id ? row : e)));
      showToast('error', errorMessage(err, 'Failed to update employee'));
    }
  }

  return (
    <>
      <div className="card" style={{ padding: 16, marginBottom: 16 }}>
        <div className="flex justify-between items-center" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h2 style={{ fontSize: 16, fontWeight: 700 }}>Statutory rates &amp; tax slabs</h2>
            <p className="text-sm text-muted">Applied the next time a pay run is calculated. Paid and closed runs keep their figures.</p>
          </div>
          {canEdit && <button className="btn btn-primary" disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save settings'}</button>}
        </div>

        <div className="flex gap-3" style={{ flexWrap: 'wrap', marginBottom: 16 }}>
          {RATE_FIELDS.map(({ key, label }) => (
            <label key={key} style={{ flex: '1 1 150px' }}>
              <span className="form-label">{label}</span>
              <input
                className="form-input" type="number" min={0} max={100} step="0.01" disabled={!canEdit}
                value={settings[key] as number}
                onChange={(e) => setSettings({ ...settings, [key]: Number(e.target.value) })}
              />
            </label>
          ))}
        </div>

        <div className="flex gap-4" style={{ flexWrap: 'wrap' }}>
          {(['single', 'married'] as const).map((set) => (
            <div key={set} style={{ flex: '1 1 320px' }}>
              <h3 style={{ fontWeight: 700, fontSize: 14, marginBottom: 6 }}>{set === 'single' ? 'Unmarried' : 'Married'} — annual income slabs</h3>
              <table className="table">
                <thead><tr><th>Up to (Rs.)</th><th>Rate %</th><th /></tr></thead>
                <tbody>
                  {settings.tax_slabs[set].map((s, i) => {
                    const last = i === settings.tax_slabs[set].length - 1;
                    return (
                      <tr key={i}>
                        <td>
                          {last ? <span className="text-muted">and above</span> : (
                            <input aria-label="Up to" className="form-input" type="number" min={1} disabled={!canEdit} value={s.upTo ?? ''} onChange={(e) => setSlab(set, i, { upTo: Number(e.target.value) })} />
                          )}
                        </td>
                        <td>
                          <input aria-label="Rate" className="form-input" type="number" min={0} max={100} step="0.01" disabled={!canEdit} value={s.rate} onChange={(e) => setSlab(set, i, { rate: Number(e.target.value) })} />
                        </td>
                        <td>{canEdit && !last && settings.tax_slabs[set].length > 2 && <button className="btn btn-text btn-sm" onClick={() => removeSlab(set, i)}>Remove</button>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {canEdit && <button className="btn btn-text btn-sm" onClick={() => addSlab(set)}>+ Add slab</button>}
            </div>
          ))}
        </div>
        <p className="text-sm text-muted" style={{ marginTop: 8 }}>SSF members pay 0% on the first slab (social security tax exemption).</p>
      </div>

      <div className="card">
        <div style={{ padding: '16px 16px 0' }}>
          <h2 style={{ fontSize: 16, fontWeight: 700 }}>Employee pay profiles</h2>
          <p className="text-sm text-muted">Retirement scheme decides PF or SSF deductions; marital status picks the tax slab set. Changes save immediately.</p>
        </div>
        <table className="table">
          <thead><tr><th>Employee</th><th>PAN</th><th>Retirement scheme</th><th>Marital status</th></tr></thead>
          <tbody>
            {employees.map((e) => (
              <tr key={e.id}>
                <td><div style={{ fontWeight: 600 }}>{e.name}</div><div className="text-sm text-muted">{e.designation}</div></td>
                <td>{e.pan_no || <span className="badge badge-warning">Missing</span>}</td>
                <td>
                  <select aria-label={`Retirement scheme for ${e.name}`} className="form-select" style={{ width: 'auto' }} disabled={!canEdit} value={e.retirement_scheme} onChange={(ev) => saveProfile(e, { retirement_scheme: ev.target.value as EmployeeRow['retirement_scheme'] })}>
                    <option value="none">None</option>
                    <option value="pf">Provident Fund (PF)</option>
                    <option value="ssf">Social Security Fund (SSF)</option>
                  </select>
                </td>
                <td>
                  <select aria-label={`Marital status for ${e.name}`} className="form-select" style={{ width: 'auto' }} disabled={!canEdit} value={e.marital_status} onChange={(ev) => saveProfile(e, { marital_status: ev.target.value as EmployeeRow['marital_status'] })}>
                    <option value="single">Unmarried</option>
                    <option value="married">Married</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
