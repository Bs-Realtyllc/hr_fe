'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api, errorMessage } from '@/lib/api';
import { showToast } from '@/lib/toast';
import { usePermissions } from '@/hooks/usePermissions';
import KpiCard from '@/components/ui/KpiCard';
import { ItemBreakdown, WarningBadges } from '@/features/payroll/ItemBreakdown';
import {
  type AdjustmentType,
  type PayRunDetail,
  type PayRunItem,
  type RunAction,
  ADJUSTMENT_LABEL,
  STATUS_BADGE,
  STATUS_LABEL,
  STATUS_STEPS,
  dateRange,
  initials,
  period,
  rs,
} from '@/features/payroll/payRuns';

interface EmployeeOption {
  id: number;
  name: string;
}

const today = () => new Date().toISOString().slice(0, 10);

export default function PayRunDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { managesPayroll } = usePermissions();

  const [run, setRun] = useState<PayRunDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<RunAction | null>(null);
  const [paidOn, setPaidOn] = useState(today());
  const [confirmPaid, setConfirmPaid] = useState(false);
  const [selected, setSelected] = useState<PayRunItem | null>(null);

  const load = useCallback(async () => {
    try {
      setRun(await api.get<PayRunDetail>(`/payroll/runs/${id}`));
    } catch (err) {
      showToast('error', errorMessage(err, 'Failed to load pay run'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (managesPayroll) load();
  }, [managesPayroll, load]);

  async function act(action: RunAction) {
    if (!run) return;
    if (action === 'reopen' && !confirm('Reopen this run? Calculated figures are cleared; adjustments are kept.')) return;
    if (action === 'lock' && !confirm(`Close ${period(run)}? The run becomes read-only; corrections go into a later month.`)) return;
    setBusy(action);
    try {
      await api.put(`/payroll/runs/${run.id}/status`, action === 'mark_paid' ? { action, paid_on: paidOn } : { action });
      const done: Record<RunAction, string> = {
        calculate: 'Salaries calculated',
        reopen: 'Run reopened',
        mark_paid: 'Marked as paid — payslips are now visible to employees',
        lock: 'Month closed',
      };
      showToast('success', done[action]);
      setConfirmPaid(false);
      await load();
    } catch (err) {
      showToast('error', errorMessage(err, 'Action failed'));
    } finally {
      setBusy(null);
    }
  }

  const warningsCount = useMemo(
    () => (run?.items ?? []).filter((i) => i.warnings?.length).length,
    [run],
  );

  if (!managesPayroll) {
    return <div className="page-header"><div><h1>Pay Run</h1><p>Only payroll admins and finance leads can view pay runs.</p></div></div>;
  }
  if (loading) return <div className="page-header"><div><h1>Pay Run</h1><p>Loading…</p></div></div>;
  if (!run) return <div className="page-header"><div><h1>Pay Run</h1><p>Not found. <Link href="/payroll/runs">Back to pay runs</Link></p></div></div>;

  const stepIndex = STATUS_STEPS.indexOf(run.status);
  const calculated = run.status !== 'open';

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="text-sm"><Link href="/payroll/runs">← Pay runs</Link></div>
          <h1 className="flex items-center gap-2">
            {period(run)} <span className={`badge ${STATUS_BADGE[run.status]}`}>{STATUS_LABEL[run.status]}</span>
          </h1>
          <p>{dateRange(run.start_date, run.end_date)} · {run.days_in_month} days · FY {run.fiscal_year} · {run.code}</p>
        </div>
      </div>

      {/* Status stepper */}
      <ol className="card flex" style={{ padding: '12px 16px', marginBottom: 16, gap: 8, listStyle: 'none', flexWrap: 'wrap' }} aria-label="Pay run status">
        {STATUS_STEPS.map((s, i) => (
          <li key={s} className="flex items-center gap-2" style={{ flex: '1 1 120px' }} aria-current={i === stepIndex ? 'step' : undefined}>
            <span
              style={{
                width: 24, height: 24, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700,
                background: i <= stepIndex ? 'var(--color-primary)' : 'var(--color-border)',
                color: i <= stepIndex ? '#fff' : 'var(--color-text-muted)',
              }}
            >
              {i < stepIndex ? '✓' : i + 1}
            </span>
            <span style={{ fontWeight: i === stepIndex ? 700 : 500, color: i <= stepIndex ? 'inherit' : 'var(--color-text-muted)' }}>{STATUS_LABEL[s]}</span>
          </li>
        ))}
      </ol>

      {/* KPI tiles */}
      <div className="stat-grid" style={{ marginBottom: 16 }}>
        <KpiCard label="Gross pay" value={calculated ? rs(run.total_gross) : '—'} />
        <KpiCard label="Net pay" value={calculated ? rs(run.total_net) : '—'} />
        <KpiCard label="Employees" value={calculated ? String(run.employee_count ?? 0) : '—'} />
        <KpiCard label="Total deductions" value={calculated ? rs(run.totals.deductions) : '—'} />
      </div>

      {run.blocking_warning_count > 0 && (
        <div className="card" role="alert" style={{ padding: '10px 14px', marginBottom: 16, borderLeft: '4px solid var(--color-error)' }}>
          <strong>{run.blocking_warning_count} employee(s) have blocking warnings.</strong>{' '}
          <span className="text-sm">Mark paid is disabled until they&apos;re fixed — e.g. set the missing salary, or reopen and remove the deduction — then recalculate.</span>
        </div>
      )}
      {run.blocking_warning_count === 0 && warningsCount > 0 && (
        <div className="card" style={{ padding: '10px 14px', marginBottom: 16, borderLeft: '4px solid var(--color-warning)' }}>
          <span className="text-sm">{warningsCount} employee(s) have warnings to review. They don&apos;t block payment.</span>
        </div>
      )}

      {/* Action bar */}
      <div className="card flex items-center justify-between" style={{ padding: '10px 14px', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
        <span className="text-sm text-muted">
          {run.status === 'open' && 'Add bonuses, allowances, deductions or fines below, then calculate.'}
          {run.status === 'processing' && 'Review the figures. Recalculate after fixing inputs, or reopen to change adjustments.'}
          {run.status === 'paid' && `Paid on ${run.paid_on}. Payslips are visible to employees.`}
          {run.status === 'locked' && 'Month closed. Corrections go into a later month as adjustments.'}
        </span>
        <div className="flex gap-2">
          {run.status === 'open' && (
            <button className="btn btn-primary" disabled={!!busy} onClick={() => act('calculate')}>{busy === 'calculate' ? 'Calculating…' : 'Calculate'}</button>
          )}
          {run.status === 'processing' && (
            <>
              <button className="btn btn-secondary" disabled={!!busy} onClick={() => act('reopen')}>Reopen</button>
              <button className="btn btn-secondary" disabled={!!busy} onClick={() => act('calculate')}>{busy === 'calculate' ? 'Recalculating…' : 'Recalculate'}</button>
              <button className="btn btn-primary" disabled={!!busy || run.blocking_warning_count > 0} onClick={() => setConfirmPaid(true)}>Mark paid</button>
            </>
          )}
          {run.status === 'paid' && (
            <button className="btn btn-primary" disabled={!!busy} onClick={() => act('lock')}>Close month</button>
          )}
        </div>
      </div>

      {run.status === 'open' && <AdjustmentsPanel run={run} onChange={load} />}

      {/* Employee table */}
      {calculated && (
        <div className="card">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Base</th>
                  <th>OT</th>
                  <th>Bonus / Allow.</th>
                  <th>Leave ded.</th>
                  <th>Gross</th>
                  <th>PF</th>
                  <th>SSF</th>
                  <th>TDS</th>
                  <th>Other ded.</th>
                  <th>Net pay</th>
                </tr>
              </thead>
              <tbody>
                {run.items.map((i) => (
                  <tr key={i.id} onClick={() => setSelected(i)} style={{ cursor: 'pointer' }}>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="avatar avatar-sm">{initials(i.name)}</div>
                        <div>
                          <div style={{ fontWeight: 600 }}>{i.name}</div>
                          <WarningBadges warnings={i.warnings} />
                        </div>
                      </div>
                    </td>
                    <td>{rs(i.base_salary)}</td>
                    <td>{Number(i.overtime_pay) ? rs(i.overtime_pay) : '—'}</td>
                    <td>{Number(i.bonus) + Number(i.allowances) ? rs(Number(i.bonus) + Number(i.allowances)) : '—'}</td>
                    <td>{Number(i.leave_deduction) ? <span style={{ color: 'var(--color-error)' }}>{rs(-Number(i.leave_deduction))}</span> : '—'}</td>
                    <td style={{ fontWeight: 600 }}>{rs(i.gross_salary)}</td>
                    <td>{Number(i.pf_employee) ? rs(i.pf_employee) : '—'}</td>
                    <td>{Number(i.ssf_employee) ? rs(i.ssf_employee) : '—'}</td>
                    <td>{rs(i.tds_amount)}</td>
                    <td>{Number(i.other_deductions) ? rs(i.other_deductions) : '—'}</td>
                    <td style={{ fontWeight: 800, color: Number(i.net_salary) < 0 ? 'var(--color-error)' : undefined }}>{rs(i.net_salary)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row-cards">
            {run.items.map((i) => (
              <div key={i.id} className="row-card" onClick={() => setSelected(i)} style={{ cursor: 'pointer' }}>
                <div className="row-card-top">
                  <div>
                    <div style={{ fontWeight: 600 }}>{i.name}</div>
                    <WarningBadges warnings={i.warnings} />
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Net pay</div>
                    <div style={{ fontWeight: 800 }}>{rs(i.net_salary)}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {confirmPaid && (
        <div className="modal-overlay" onClick={() => setConfirmPaid(false)}>
          <div className="modal" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Mark {period(run)} as paid</h2>
              <button className="modal-close" onClick={() => setConfirmPaid(false)}>✕</button>
            </div>
            <p className="text-sm" style={{ marginBottom: 12 }}>
              Net pay of {rs(run.total_net)} to {run.employee_count} employee(s). Payslips become visible and each employee&apos;s TDS is recorded in their tax history.
            </p>
            <label className="form-label" htmlFor="paid_on">Paid on</label>
            <input id="paid_on" type="date" className="form-input" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
            <div className="flex justify-end gap-2" style={{ marginTop: 16 }}>
              <button className="btn btn-secondary" onClick={() => setConfirmPaid(false)}>Cancel</button>
              <button className="btn btn-primary" disabled={!paidOn || !!busy} onClick={() => act('mark_paid')}>{busy ? 'Saving…' : 'Mark paid'}</button>
            </div>
          </div>
        </div>
      )}

      {selected && <ItemBreakdown item={selected} title={selected.name} onClose={() => setSelected(null)} />}
    </div>
  );
}

function AdjustmentsPanel({ run, onChange }: { run: PayRunDetail; onChange: () => Promise<void> }) {
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [form, setForm] = useState({ employee_id: '', type: 'bonus' as AdjustmentType, title: '', amount: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get<EmployeeOption[]>('/payroll').then(setEmployees).catch(() => setEmployees([]));
  }, []);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/payroll/run-adjustments', {
        employee_id: Number(form.employee_id),
        type: form.type,
        title: form.title,
        amount: Number(form.amount),
        bs_year: run.bs_year,
        bs_month: run.bs_month,
      });
      setForm({ ...form, title: '', amount: '' });
      await onChange();
    } catch (err) {
      showToast('error', errorMessage(err, 'Failed to add adjustment'));
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: number) {
    try {
      await api.delete(`/payroll/run-adjustments/${id}`);
      await onChange();
    } catch (err) {
      showToast('error', errorMessage(err, 'Failed to delete adjustment'));
    }
  }

  return (
    <div className="card" style={{ padding: 16, marginBottom: 16 }}>
      <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>Adjustments for {period(run)}</h2>
      <form onSubmit={add} className="flex gap-2" style={{ flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 12 }}>
        <select aria-label="Employee" className="form-select" style={{ width: 'auto', minWidth: 180 }} required value={form.employee_id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })}>
          <option value="">Employee…</option>
          {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
        <select aria-label="Type" className="form-select" style={{ width: 'auto' }} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as AdjustmentType })}>
          {(Object.keys(ADJUSTMENT_LABEL) as AdjustmentType[]).map((t) => <option key={t} value={t}>{ADJUSTMENT_LABEL[t]}</option>)}
        </select>
        <input aria-label="Title" className="form-input" style={{ width: 'auto', flex: '1 1 180px' }} placeholder="Title, e.g. Dashain allowance" required maxLength={150} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <input aria-label="Amount" className="form-input" style={{ width: 130 }} type="number" min="0.01" step="0.01" placeholder="Amount" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
        <button className="btn btn-primary" disabled={saving}>{saving ? 'Adding…' : 'Add'}</button>
      </form>
      {run.adjustments.length === 0 ? (
        <p className="text-sm text-muted">No adjustments yet.</p>
      ) : (
        <table className="table">
          <tbody>
            {run.adjustments.map((a) => (
              <tr key={a.id}>
                <td>{a.employee_name}</td>
                <td><span className={`badge ${a.type === 'bonus' || a.type === 'allowance' ? 'badge-success' : 'badge-error'}`}>{ADJUSTMENT_LABEL[a.type]}</span></td>
                <td>{a.title}</td>
                <td style={{ fontWeight: 600 }}>{a.type === 'bonus' || a.type === 'allowance' ? '+' : '−'}{rs(a.amount)}</td>
                <td style={{ textAlign: 'right' }}><button className="btn btn-text btn-sm" onClick={() => remove(a.id)}>Delete</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
