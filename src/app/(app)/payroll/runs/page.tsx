'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, errorMessage } from '@/lib/api';
import { showToast } from '@/lib/toast';
import { usePermissions } from '@/hooks/usePermissions';
import {
  type CalendarResponse,
  type PayRun,
  type RunAction,
  STATUS_BADGE,
  STATUS_LABEL,
  dateRange,
  period,
  rs,
} from '@/features/payroll/payRuns';

interface RunsResponse {
  fiscal_year: string;
  total: number;
  items: PayRun[];
}

interface Preview {
  month_name: string;
  bs_year: number;
  start_date: string;
  end_date: string;
  employee_count: number;
  existing_run_id: number | null;
}

export default function PayRunsPage() {
  const router = useRouter();
  const { managesPayroll } = usePermissions();

  const [calendar, setCalendar] = useState<CalendarResponse | null>(null);
  const [fiscalYear, setFiscalYear] = useState<string>('');
  const [runs, setRuns] = useState<PayRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [creating, setCreating] = useState(false);
  const [pick, setPick] = useState<string>(''); // "2083-8"
  const [preview, setPreview] = useState<Preview | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (fy?: string) => {
    setLoading(true);
    try {
      const fyParam = fy ? `fiscal_year=${encodeURIComponent(fy)}` : '';
      const [cal, list] = await Promise.all([
        api.get<CalendarResponse>(`/payroll/bs-calendar${fyParam ? `?${fyParam}` : ''}`),
        api.get<RunsResponse>(`/payroll/runs?page_size=12${fyParam ? `&${fyParam}` : ''}`),
      ]);
      setCalendar(cal);
      setFiscalYear(cal.fiscal_year);
      setRuns(list.items);
    } catch (err) {
      showToast('error', errorMessage(err, 'Failed to load pay runs'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (managesPayroll) load();
  }, [managesPayroll, load]);

  // Preview the eligible employee count whenever a month is picked in the dialog.
  useEffect(() => {
    if (!pick) return setPreview(null);
    const [y, m] = pick.split('-');
    let cancelled = false;
    api
      .get<Preview>(`/payroll/runs/preview?bs_year=${y}&bs_month=${m}`)
      .then((p) => !cancelled && setPreview(p))
      .catch(() => !cancelled && setPreview(null));
    return () => {
      cancelled = true;
    };
  }, [pick]);

  function openCreate() {
    const free = calendar?.months.find((m) => !m.run_id && new Date(`${m.start_date}T00:00:00`) <= new Date());
    setPick(free ? `${free.bs_year}-${free.bs_month}` : '');
    setCreating(true);
  }

  async function createRun() {
    if (!pick) return;
    const [bs_year, bs_month] = pick.split('-').map(Number);
    setSaving(true);
    try {
      const run = await api.post<PayRun>('/payroll/runs', { bs_year, bs_month });
      showToast('success', `Pay run created for ${period(run)}`);
      router.push(`/payroll/runs/${run.id}`);
    } catch (err) {
      showToast('error', errorMessage(err, 'Failed to create pay run'));
    } finally {
      setSaving(false);
    }
  }

  async function act(run: PayRun, action: RunAction) {
    if (action === 'lock' && !confirm(`Close ${period(run)}? The run becomes read-only; corrections go into a later month.`)) return;
    setBusyId(run.id);
    try {
      await api.put(`/payroll/runs/${run.id}/status`, { action });
      if (action === 'calculate') return router.push(`/payroll/runs/${run.id}`);
      showToast('success', `${period(run)} ${action === 'lock' ? 'closed' : 'updated'}`);
      load(fiscalYear);
    } catch (err) {
      showToast('error', errorMessage(err, 'Action failed'));
    } finally {
      setBusyId(null);
    }
  }

  if (!managesPayroll) {
    return (
      <div className="page-header">
        <div>
          <h1>Pay Runs</h1>
          <p>Only payroll admins and finance leads can manage pay runs.</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Pay Runs</h1>
          <p>Monthly payroll by Nepali month — calculate, review, pay and close.</p>
        </div>
      </div>

      <div className="flex justify-between items-center" style={{ marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
        <div className="flex items-center gap-2">
          <label className="text-sm text-muted" htmlFor="fy">Fiscal year</label>
          <select
            id="fy"
            className="form-select"
            style={{ padding: '6px 10px', fontSize: 13, width: 'auto' }}
            value={fiscalYear}
            onChange={(e) => load(e.target.value)}
          >
            {(calendar?.fiscal_years ?? []).map((fy) => (
              <option key={fy} value={fy}>
                {fy}{fy === calendar?.current_fiscal_year ? ' (current)' : ''}
              </option>
            ))}
          </select>
        </div>
        <button className="btn btn-primary" onClick={openCreate} disabled={!calendar}>
          + New pay run
        </button>
      </div>

      {loading ? (
        <div className="card" style={{ padding: 48, textAlign: 'center', color: 'var(--color-text-muted)' }}>Loading pay runs…</div>
      ) : runs.length === 0 ? (
        <div className="empty-state card">
          <p>No pay runs in {fiscalYear} yet. Create one to start this month&apos;s payroll.</p>
        </div>
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Period</th>
                  <th>Status</th>
                  <th>Employees</th>
                  <th>Gross</th>
                  <th>Net</th>
                  <th>Paid on</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.id}>
                    <td>
                      <Link href={`/payroll/runs/${run.id}`} style={{ fontWeight: 600 }}>{period(run)}</Link>
                      <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{dateRange(run.start_date, run.end_date)}</div>
                    </td>
                    <td><span className={`badge ${STATUS_BADGE[run.status]}`}>{STATUS_LABEL[run.status]}</span></td>
                    <td>{run.employee_count ?? '—'}</td>
                    <td>{rs(run.total_gross)}</td>
                    <td style={{ fontWeight: 700 }}>{rs(run.total_net)}</td>
                    <td>{run.paid_on ?? '—'}</td>
                    <td style={{ textAlign: 'right' }}>
                      <RunAction run={run} busy={busyId === run.id} onAct={act} onOpen={() => router.push(`/payroll/runs/${run.id}`)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Small-screen replacement for the table (.table-wrap is hidden ≤1120px). */}
          <div className="row-cards">
            {runs.map((run) => (
              <div key={run.id} className="row-card">
                <div className="row-card-top">
                  <div>
                    <Link href={`/payroll/runs/${run.id}`} style={{ fontWeight: 600 }}>{period(run)}</Link>
                    <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                      {run.employee_count ?? 0} employees · net {rs(run.total_net)}
                    </div>
                  </div>
                  <span className={`badge ${STATUS_BADGE[run.status]}`}>{STATUS_LABEL[run.status]}</span>
                </div>
                <div style={{ marginTop: 8 }}>
                  <RunAction run={run} busy={busyId === run.id} onAct={act} onOpen={() => router.push(`/payroll/runs/${run.id}`)} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {creating && calendar && (
        <div className="modal-overlay" onClick={() => setCreating(false)}>
          <div className="modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>New pay run</h2>
              <button className="modal-close" onClick={() => setCreating(false)}>✕</button>
            </div>
            <label className="form-label" htmlFor="month">Nepali month ({calendar.fiscal_year})</label>
            <select id="month" className="form-select" value={pick} onChange={(e) => setPick(e.target.value)}>
              <option value="">Select a month…</option>
              {calendar.months.map((m) => (
                <option key={`${m.bs_year}-${m.bs_month}`} value={`${m.bs_year}-${m.bs_month}`} disabled={!!m.run_id}>
                  {m.month_name} {m.bs_year}{m.run_id ? ` — already has a run (${m.run_status})` : ''}
                </option>
              ))}
            </select>
            {preview && (
              <div className="card" style={{ padding: 12, marginTop: 12, background: 'var(--color-bg)' }}>
                <div className="text-sm">{dateRange(preview.start_date, preview.end_date)}</div>
                <div style={{ fontWeight: 700, marginTop: 4 }}>{preview.employee_count} employee(s) will be included</div>
              </div>
            )}
            <div className="flex justify-end gap-2" style={{ marginTop: 16 }}>
              <button className="btn btn-secondary" onClick={() => setCreating(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={createRun} disabled={!pick || saving || !!preview?.existing_run_id}>
                {saving ? 'Creating…' : 'Create run'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function RunAction({ run, busy, onAct, onOpen }: { run: PayRun; busy: boolean; onAct: (r: PayRun, a: RunAction) => void; onOpen: () => void }) {
  if (run.status === 'open') {
    return <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => onAct(run, 'calculate')}>{busy ? 'Calculating…' : 'Calculate'}</button>;
  }
  if (run.status === 'processing') return <button className="btn btn-secondary btn-sm" onClick={onOpen}>Review</button>;
  if (run.status === 'paid') {
    return <button className="btn btn-secondary btn-sm" disabled={busy} onClick={() => onAct(run, 'lock')}>Close month</button>;
  }
  return <button className="btn btn-ghost btn-sm" onClick={onOpen}>View</button>;
}
