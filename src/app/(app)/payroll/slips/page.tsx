'use client';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api, errorMessage } from '@/lib/api';
import { showToast } from '@/lib/toast';
import { usePermissions } from '@/hooks/usePermissions';
import KpiCard from '@/components/ui/KpiCard';
import { ItemBreakdown } from '@/features/payroll/ItemBreakdown';
import { type CalendarResponse, type Slip, type SlipsResponse, period, rs } from '@/features/payroll/payRuns';

export default function PayslipsPage() {
  return (
    <Suspense fallback={<div className="page-header"><div><h1>Payslips</h1><p>Loading…</p></div></div>}>
      <Payslips />
    </Suspense>
  );
}

function Payslips() {
  const params = useSearchParams();
  const { managesPayroll } = usePermissions();
  // Admins/leads may view someone else's slips with ?employee_id=; everyone else sees their own.
  const employeeId = managesPayroll ? params.get('employee_id') : null;

  const [fiscalYears, setFiscalYears] = useState<string[]>([]);
  const [fiscalYear, setFiscalYear] = useState('');
  const [data, setData] = useState<SlipsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<Slip | null>(null);

  const load = useCallback(
    async (fy?: string) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams();
        if (fy) qs.set('fiscal_year', fy);
        if (employeeId) qs.set('employee_id', employeeId);
        const query = qs.toString();
        const res = await api.get<SlipsResponse>(`/payroll/slips${query ? `?${query}` : ''}`);
        setData(res);
        setFiscalYear(res.fiscal_year);
      } catch (err) {
        showToast('error', errorMessage(err, 'Failed to load payslips'));
      } finally {
        setLoading(false);
      }
    },
    [employeeId],
  );

  useEffect(() => {
    load();
  }, [load]);

  // The fiscal-year list comes from the BS calendar, which only payroll managers can read;
  // everyone else gets the current year plus the two before it.
  useEffect(() => {
    if (!fiscalYear || fiscalYears.length) return;
    if (managesPayroll) {
      api.get<CalendarResponse>('/payroll/bs-calendar').then((c) => setFiscalYears(c.fiscal_years.filter((f) => f <= c.current_fiscal_year).reverse())).catch(() => {});
    } else {
      const start = Number(fiscalYear.slice(0, 4));
      setFiscalYears([0, 1, 2].map((d) => `${start - d}/${String((start - d + 1) % 100).padStart(2, '0')}`));
    }
  }, [fiscalYear, fiscalYears.length, managesPayroll]);

  const ytd = data?.ytd;
  const who = employeeId && data?.items[0] ? data.items[0].name : null;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>{who ? `Payslips — ${who}` : employeeId ? 'Payslips' : 'My Payslips'}</h1>
          <p>Monthly pay statements. A month appears here once its payroll has been paid.</p>
        </div>
      </div>

      <div className="flex items-center gap-2" style={{ marginBottom: 16 }}>
        <label className="text-sm text-muted" htmlFor="fy">Fiscal year</label>
        <select id="fy" className="form-select" style={{ padding: '6px 10px', fontSize: 13, width: 'auto' }} value={fiscalYear} onChange={(e) => load(e.target.value)}>
          {(fiscalYears.length ? fiscalYears : [fiscalYear]).filter(Boolean).map((fy) => <option key={fy} value={fy}>{fy}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="card" style={{ padding: 48, textAlign: 'center', color: 'var(--color-text-muted)' }}>Loading payslips…</div>
      ) : !data || data.items.length === 0 ? (
        <div className="empty-state card">
          <p>No payslips for {fiscalYear} yet. They appear once a month&apos;s payroll is marked paid.</p>
        </div>
      ) : (
        <>
          <div className="stat-grid" style={{ marginBottom: 16 }}>
            <KpiCard label="Gross earned (YTD)" value={rs(ytd?.gross)} />
            <KpiCard label="Net received (YTD)" value={rs(ytd?.net)} />
            <KpiCard label="TDS paid (YTD)" value={rs(ytd?.tds)} />
            <KpiCard label={Number(ytd?.ssf) > 0 ? 'SSF contributed (YTD)' : 'PF contributed (YTD)'} value={rs(Number(ytd?.ssf) > 0 ? ytd?.ssf : ytd?.pf)} />
          </div>

          <div className="card">
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>Gross</th>
                    <th>Deductions</th>
                    <th>Net pay</th>
                    <th>Paid on</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((s) => (
                    <tr key={s.run_id}>
                      <td style={{ fontWeight: 600 }}>{period(s)}</td>
                      <td>{rs(s.gross_salary)}</td>
                      <td style={{ color: 'var(--color-error)' }}>{rs(-Number(s.deductions))}</td>
                      <td style={{ fontWeight: 800 }}>{rs(s.net_salary)}</td>
                      <td>{s.paid_on ?? '—'}</td>
                      <td style={{ textAlign: 'right' }}><button className="btn btn-secondary btn-sm" onClick={() => setOpen(s)}>View</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="row-cards">
              {data.items.map((s) => (
                <div key={s.run_id} className="row-card" onClick={() => setOpen(s)} style={{ cursor: 'pointer' }}>
                  <div className="row-card-top">
                    <div>
                      <div style={{ fontWeight: 600 }}>{period(s)}</div>
                      <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Paid {s.paid_on}</div>
                    </div>
                    <div style={{ fontWeight: 800 }}>{rs(s.net_salary)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {open && <ItemBreakdown item={open} title={`Payslip — ${period(open)}`} onClose={() => setOpen(null)} />}
    </div>
  );
}
