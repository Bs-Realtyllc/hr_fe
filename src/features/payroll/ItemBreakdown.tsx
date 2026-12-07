'use client';
import { type PayRunItem, BLOCKING, WARNING_LABEL, rs } from './payRuns';

export function WarningBadges({ warnings }: { warnings: string[] | null }) {
  if (!warnings?.length) return null;
  return (
    <div className="flex gap-1" style={{ flexWrap: 'wrap', marginTop: 2 }}>
      {warnings.map((w) => (
        <span key={w} className={`badge ${BLOCKING.has(w) ? 'badge-error' : 'badge-warning'}`} style={{ fontSize: 10 }} title={WARNING_LABEL[w] ?? w}>
          {WARNING_LABEL[w] ?? w}
        </span>
      ))}
    </div>
  );
}

/** Full payslip-style breakdown of one item; also used by the Payslips page. */
export function ItemBreakdown({ item, title, onClose }: { item: PayRunItem; title: string; onClose: () => void }) {
  const row = (label: string, value: string | number, opts: { neg?: boolean; strong?: boolean; muted?: boolean } = {}) => (
    <div className="flex justify-between" style={{ padding: '4px 0', fontWeight: opts.strong ? 700 : 400, color: opts.muted ? 'var(--color-text-muted)' : undefined }}>
      <span>{label}</span>
      <span>{opts.neg && Number(value) ? rs(-Number(value)) : rs(value)}</span>
    </div>
  );
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{title}</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="text-sm text-muted" style={{ marginBottom: 8 }}>
          {item.paid_days} of {item.days_in_month} days paid{Number(item.unpaid_leave_days) ? ` · ${item.unpaid_leave_days} unpaid leave day(s)` : ''}
        </div>
        <WarningBadges warnings={item.warnings} />
        <h3 className="text-sm" style={{ marginTop: 12, fontWeight: 700 }}>Earnings</h3>
        {row('Basic salary', item.base_salary)}
        {Number(item.overtime_pay) > 0 && row('Overtime', item.overtime_pay)}
        {Number(item.allowances) > 0 && row('Allowances', item.allowances)}
        {Number(item.bonus) > 0 && row('Bonus', item.bonus)}
        {Number(item.leave_deduction) > 0 && row('Unpaid leave', item.leave_deduction, { neg: true })}
        {row('Gross pay', item.gross_salary, { strong: true })}
        <h3 className="text-sm" style={{ marginTop: 12, fontWeight: 700 }}>Deductions</h3>
        {Number(item.pf_employee) > 0 && row('Provident fund (employee)', item.pf_employee, { neg: true })}
        {Number(item.ssf_employee) > 0 && row('SSF (employee)', item.ssf_employee, { neg: true })}
        {row('Income tax (TDS)', item.tds_amount, { neg: true })}
        {Number(item.other_deductions) > 0 && row('Fines & other deductions', item.other_deductions, { neg: true })}
        <div style={{ borderTop: '1px solid var(--color-border)', marginTop: 8, paddingTop: 8 }}>
          {row('Net pay', item.net_salary, { strong: true })}
        </div>
        {(Number(item.pf_employer) > 0 || Number(item.ssf_employer) > 0) && (
          <>
            <h3 className="text-sm" style={{ marginTop: 12, fontWeight: 700 }}>Employer contributions</h3>
            {Number(item.pf_employer) > 0 && row('Provident fund (employer)', item.pf_employer, { muted: true })}
            {Number(item.ssf_employer) > 0 && row('SSF (employer)', item.ssf_employer, { muted: true })}
          </>
        )}
      </div>
    </div>
  );
}
