'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';
import { usePermissions } from '@/hooks/usePermissions';
import Button from '@/components/ui/Button/Button';
import { showToast } from '@/lib/toast';

interface CycleReviewRow {
  review_id: number;
  employee_id: number;
  employee_name: string;
  designation: string | null;
  department: string | null;
  reviewer_id: number | null;
  reviewer_name: string | null;
  review_period: string;
  overall_rating: string | number | null;
  final_rating: string | number | null;
  status: string;
  submitted_at: string | null;
  acknowledged_at: string | null;
}

interface CycleSummary {
  draft: number;
  self_assess_requested: number;
  self_assessed: number;
  submitted: number;
  acknowledged: number;
  total: number;
}

interface CycleDetail {
  id: number;
  name: string;
  period_label: string;
  due_date: string;
  status: 'active' | 'completed' | 'cancelled';
  created_at: string;
  summary: CycleSummary;
  reviews: CycleReviewRow[];
}

const STATUS_BADGE: Record<string, string> = {
  draft: 'badge-neutral',
  self_assess_requested: 'badge-info',
  self_assessed: 'badge-info',
  submitted: 'badge-warning',
  acknowledged: 'badge-success',
};

const STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  self_assess_requested: 'Self-Assess Req.',
  self_assessed: 'Self-Assessed',
  submitted: 'Submitted',
  acknowledged: 'Acknowledged',
};

const CYCLE_STATUS_BADGE: Record<string, string> = {
  active: 'badge-info',
  completed: 'badge-success',
  cancelled: 'badge-neutral',
};

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function fmtRelative(d: string | null): string {
  if (!d) return '—';
  const diff = Date.now() - new Date(d).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return fmtDate(d);
}

function num(v: string | number | null): number {
  if (v === null || v === undefined) return 0;
  return typeof v === 'string' ? parseFloat(v) : v;
}

function initials(name: string) {
  return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
}

function stars(rating: number, size: number = 13) {
  const rounded = Math.round(rating);
  return (
    <span style={{ fontSize: size, color: 'var(--color-warning)', lineHeight: 1 }}>
      {'★'.repeat(rounded)}
      <span style={{ color: 'var(--color-border)' }}>{'★'.repeat(Math.max(5 - rounded, 0))}</span>
    </span>
  );
}

export default function CycleDetailPage() {
  const params = useParams();
  const id = params?.id as string;
  const { isPrivileged } = usePermissions();

  const [cycle, setCycle] = useState<CycleDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showExtend, setShowExtend] = useState(false);
  const [newDueDate, setNewDueDate] = useState('');
  const [extending, setExtending] = useState(false);
  const [completing, setCompleting] = useState(false);

  const load = () => {
    setLoading(true);
    setError('');
    api.get<CycleDetail>(`/performance/cycles/${id}`)
      .then(setCycle)
      .catch(() => setError('Failed to load cycle details'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { if (id) load(); }, [id]);

  async function completeCycle() {
    if (!confirm('Mark this cycle as completed? This action cannot be undone.')) return;
    setCompleting(true);
    try {
      await api.put(`/performance/cycles/${id}`, { status: 'completed' });
      showToast('success', 'Cycle marked as completed');
      load();
    } catch {
      showToast('error', 'Failed to complete cycle');
    } finally {
      setCompleting(false);
    }
  }

  async function extendDueDate(e: React.FormEvent) {
    e.preventDefault();
    if (!newDueDate) return;
    setExtending(true);
    try {
      await api.put(`/performance/cycles/${id}`, { due_date: newDueDate });
      setShowExtend(false);
      showToast('success', 'Due date updated');
      load();
    } catch {
      showToast('error', 'Failed to update due date');
    } finally {
      setExtending(false);
    }
  }

  if (!isPrivileged) {
    return (
      <div>
        <div className="page-header"><div><h1>Cycle Detail</h1></div></div>
        <div className="empty-state card">
          <span className="icon-mask empty-state-icon" style={{ WebkitMaskImage: 'url(/icons/sliders.svg)', maskImage: 'url(/icons/sliders.svg)' }} />
          <p>Access restricted — this page is for managers and admins.</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div>
        <div className="page-header">
          <div>
            <div className="text-muted text-sm" style={{ marginBottom: 4 }}>
              <Link href="/performance/cycles" style={{ textDecoration: 'none', color: 'var(--color-text-muted)' }}>← Cycles</Link>
            </div>
            <h1>Review Cycle</h1>
            <p className="text-muted">Loading…</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !cycle) {
    return (
      <div>
        <div className="page-header">
          <div>
            <div className="text-muted text-sm" style={{ marginBottom: 4 }}>
              <Link href="/performance/cycles" style={{ textDecoration: 'none', color: 'var(--color-text-muted)' }}>← Cycles</Link>
            </div>
            <h1>Review Cycle</h1>
          </div>
        </div>
        <div className="empty-state card">
          <span className="icon-mask empty-state-icon" style={{ WebkitMaskImage: 'url(/icons/alert-circle.svg)', maskImage: 'url(/icons/alert-circle.svg)' }} />
          <p>{error || 'Cycle not found'}</p>
          <Link href="/performance/cycles">
            <Button variant="text" size="small" style={{ marginTop: 10 }}>Back to Cycles</Button>
          </Link>
        </div>
      </div>
    );
  }

  const pct = cycle.summary.total > 0
    ? Math.round((cycle.summary.acknowledged / cycle.summary.total) * 100)
    : 0;
  const isOverdue = cycle.status === 'active' && new Date(cycle.due_date) < new Date();

  return (
    <div>
      {/* Header */}
      <div className="page-header">
        <div className="flex justify-between items-start" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ marginBottom: 6 }}>
              <Link href="/performance/cycles" style={{ textDecoration: 'none', color: 'var(--color-text-muted)', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <span className="icon-mask" style={{ width: 14, height: 14, WebkitMaskImage: 'url(/icons/chevron-right.svg)', maskImage: 'url(/icons/chevron-right.svg)', WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', background: 'var(--color-text-muted)', transform: 'rotate(180deg)', display: 'inline-block' }} />
                Cycles
              </Link>
            </div>
            <div className="flex items-center gap-3" style={{ flexWrap: 'wrap' }}>
              <h1 style={{ marginBottom: 0 }}>{cycle.name}</h1>
              <span className={`badge ${CYCLE_STATUS_BADGE[cycle.status] || 'badge-neutral'}`}>{cycle.status}</span>
              {isOverdue && (
                <span style={{ fontSize: 11, fontWeight: 700, background: '#fee2e2', color: '#dc2626', borderRadius: 4, padding: '2px 8px' }}>OVERDUE</span>
              )}
            </div>
            <p className="text-muted text-sm" style={{ marginTop: 4 }}>
              Period: <strong>{cycle.period_label}</strong>
              <span style={{ margin: '0 6px' }}>·</span>
              <span style={{ color: isOverdue ? '#dc2626' : 'inherit' }}>Due: <strong>{fmtDate(cycle.due_date)}</strong></span>
            </p>
          </div>
          {cycle.status === 'active' && (
            <div className="flex gap-2" style={{ flexShrink: 0 }}>
              <Button variant="text" size="small" onClick={() => { setNewDueDate(cycle.due_date); setShowExtend(true); }}>
                Extend Due Date
              </Button>
              <Button variant="primary" size="small" onClick={completeCycle} disabled={completing}>
                {completing ? 'Completing…' : 'Complete Cycle'}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Progress banner */}
      <div style={{ background: 'var(--color-surface-2)', border: '1px solid var(--color-border)', borderRadius: 10, padding: '16px 20px', marginBottom: 20 }}>
        <div className="flex justify-between items-center" style={{ marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
          <span style={{ fontWeight: 600, fontSize: 14 }}>Cycle Progress: {pct}% Complete</span>
          <span className="text-muted text-sm">{cycle.summary.acknowledged}/{cycle.summary.total} reviews acknowledged</span>
        </div>
        <div className="progress-bar" style={{ height: 10, borderRadius: 5, marginBottom: 14 }}>
          <div className="progress-fill" style={{ width: `${pct}%`, borderRadius: 5 }} />
        </div>
        <div className="flex gap-3" style={{ flexWrap: 'wrap' }}>
          {[
            { label: 'Draft', count: cycle.summary.draft, dotColor: 'var(--color-text-muted)', bg: 'var(--color-surface-2)' },
            { label: 'Self-Assess', count: cycle.summary.self_assess_requested + cycle.summary.self_assessed, dotColor: '#3b82f6', bg: '#eff6ff' },
            { label: 'Submitted', count: cycle.summary.submitted, dotColor: '#f59e0b', bg: '#fffbeb' },
            { label: 'Acknowledged', count: cycle.summary.acknowledged, dotColor: '#22c55e', bg: '#f0fdf4' },
          ].map(s => (
            <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: 8, background: s.bg, border: '1px solid var(--color-border)', borderRadius: 8, padding: '6px 12px', minWidth: 110 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: s.dotColor, flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1 }}>{s.count}</div>
                <div className="text-muted text-sm">{s.label}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Reviews table */}
      {cycle.reviews.length === 0 ? (
        <div className="empty-state card">
          <span className="icon-mask empty-state-icon" style={{ WebkitMaskImage: 'url(/icons/users.svg)', maskImage: 'url(/icons/users.svg)' }} />
          <p>No employees in this cycle yet.</p>
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: 'var(--color-surface-2)', borderBottom: '1px solid var(--color-border)' }}>
                  <th style={{ padding: '10px 16px', textAlign: 'left', fontWeight: 600, whiteSpace: 'nowrap' }}>Employee</th>
                  <th style={{ padding: '10px 16px', textAlign: 'left', fontWeight: 600 }}>Review Status</th>
                  <th style={{ padding: '10px 16px', textAlign: 'center', fontWeight: 600 }}>Rating</th>
                  <th style={{ padding: '10px 16px', textAlign: 'center', fontWeight: 600 }}>Self-Assess</th>
                  <th style={{ padding: '10px 16px', textAlign: 'left', fontWeight: 600, whiteSpace: 'nowrap' }}>Last Updated</th>
                  <th style={{ padding: '10px 16px', textAlign: 'right', fontWeight: 600 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {cycle.reviews.map((r, idx) => {
                  const hasSelfAssess = r.status === 'self_assessed' || r.status === 'submitted' || r.status === 'acknowledged';
                  const lastUpdated = r.acknowledged_at || r.submitted_at || null;
                  const isLast = idx === cycle.reviews.length - 1;

                  return (
                    <tr key={r.review_id}
                      style={{ borderBottom: isLast ? 'none' : '1px solid var(--color-border)' }}
                      onMouseEnter={e => (e.currentTarget.style.background = 'var(--color-surface-2)')}
                      onMouseLeave={e => (e.currentTarget.style.background = '')}>
                      <td style={{ padding: '10px 16px' }}>
                        <div className="flex items-center gap-2">
                          <div className="avatar" style={{ width: 30, height: 30, fontSize: 11, flexShrink: 0 }}>{initials(r.employee_name)}</div>
                          <div>
                            <div style={{ fontWeight: 600 }}>{r.employee_name}</div>
                            <div className="text-muted text-sm">{r.department || r.designation || '—'}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '10px 16px' }}>
                        <span className={`badge ${STATUS_BADGE[r.status] || 'badge-neutral'}`}>
                          {STATUS_LABEL[r.status] || r.status}
                        </span>
                      </td>
                      <td style={{ padding: '10px 16px', textAlign: 'center' }}>
                        {r.overall_rating !== null ? (
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
                            {stars(num(r.overall_rating))}
                            <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{num(r.overall_rating).toFixed(1)}</span>
                          </div>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td style={{ padding: '10px 16px', textAlign: 'center' }}>
                        {hasSelfAssess ? (
                          <span className="icon-mask" style={{ width: 16, height: 16, display: 'inline-block', background: 'var(--color-success)', WebkitMaskImage: 'url(/icons/check-circle.svg)', maskImage: 'url(/icons/check-circle.svg)', WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat' }} title="Self-assessed" />
                        ) : (
                          <span className="icon-mask" style={{ width: 16, height: 16, display: 'inline-block', background: 'var(--color-text-muted)', opacity: 0.4, WebkitMaskImage: 'url(/icons/clock.svg)', maskImage: 'url(/icons/clock.svg)', WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat' }} title="Pending" />
                        )}
                      </td>
                      <td style={{ padding: '10px 16px', color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>
                        {fmtRelative(lastUpdated)}
                      </td>
                      <td style={{ padding: '10px 16px', textAlign: 'right' }}>
                        <Link href="/performance" style={{ textDecoration: 'none' }}>
                          <Button variant="text" size="small">
                            <span className="icon-mask" style={{ width: 13, height: 13, marginRight: 4, display: 'inline-block', verticalAlign: 'middle', WebkitMaskImage: 'url(/icons/eye.svg)', maskImage: 'url(/icons/eye.svg)', WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', background: 'currentColor' }} />
                            View
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Extend Due Date Modal */}
      {showExtend && (
        <div className="modal-overlay" onClick={() => setShowExtend(false)}>
          <div className="modal" style={{ maxWidth: 400 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Extend Due Date</h3>
              <Button variant="text" size="small" onClick={() => setShowExtend(false)}>✕</Button>
            </div>
            <p className="text-muted text-sm" style={{ marginBottom: 16 }}>
              Current due date: <strong>{fmtDate(cycle.due_date)}</strong>
            </p>
            <form onSubmit={extendDueDate}>
              <div className="form-group">
                <label className="form-label">New Due Date *</label>
                <input className="form-input" type="date" value={newDueDate}
                  onChange={e => setNewDueDate(e.target.value)} required />
              </div>
              <div className="flex gap-3 justify-between mt-3">
                <Button variant="text" size="small" type="button" onClick={() => setShowExtend(false)}>Cancel</Button>
                <Button size="small" type="submit" disabled={extending}>{extending ? 'Saving…' : 'Update Due Date'}</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
