'use client';
import { useEffect, useMemo, useState } from 'react';
import { employeesApi } from '@/lib/queries/employees';
import { usePermissions } from '@/hooks/usePermissions';
import type { EmployeeSummary as Employee } from '@/types';
import {
  ResponsiveContainer, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import Button from '@/components/ui/Button/Button';
import { showToast } from '@/lib/toast';

interface Review {
  id: number;
  employee_id: number;
  employee_name: string;
  designation: string;
  department: string;
  reviewer_id: number | null;
  reviewer_name: string | null;
  review_period: string;
  overall_rating: number | string | null;
  category_ratings: string | Record<string, number> | null;
  self_ratings: string | Record<string, number> | null;
  self_strengths: string | null;
  self_improvements: string | null;
  final_rating: number | string | null;
  goal_ratings: Record<string, 'met' | 'partial' | 'missed'> | null;
  strengths: string | null;
  improvements: string | null;
  manager_comments: string | null;
  employee_comments: string | null;
  status: 'draft' | 'self_assess_requested' | 'self_assessed' | 'submitted' | 'acknowledged';
  submitted_at: string | null;
  acknowledged_at: string | null;
  created_at: string;
}

interface TrendPoint { review_period: string; overall_rating: number | string; }

const CATEGORY_LABELS: Record<string, string> = {
  technical: 'Technical Skills',
  communication: 'Communication',
  teamwork: 'Teamwork',
  ownership: 'Ownership',
  problem_solving: 'Problem Solving',
};

const STATUS_BADGE: Record<string, string> = {
  draft: 'badge-neutral',
  self_assess_requested: 'badge-info',
  self_assessed: 'badge-info',
  submitted: 'badge-warning',
  acknowledged: 'badge-success',
};

const STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  self_assess_requested: 'Self-Assess Requested',
  self_assessed: 'Self-Assessed',
  submitted: 'Submitted',
  acknowledged: 'Acknowledged',
};

function initials(name: string) {
  return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
}

function num(v: number | string | null): number {
  if (v === null || v === undefined) return 0;
  return typeof v === 'string' ? parseFloat(v) : v;
}

function parseCategoryRatings(v: string | Record<string, number> | null): Record<string, number> {
  if (!v) return {};
  if (typeof v === 'object') return v;
  try {
    const parsed = JSON.parse(v);
    return typeof parsed === 'object' && parsed ? parsed : {};
  } catch { return {}; }
}

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function stars(rating: number, size: number = 16) {
  const rounded = Math.round(rating);
  return (
    <span style={{ fontSize: size, color: 'var(--color-warning)', letterSpacing: 1, lineHeight: 1 }}>
      {'★'.repeat(rounded)}
      <span style={{ color: 'var(--color-border)' }}>{'★'.repeat(Math.max(5 - rounded, 0))}</span>
    </span>
  );
}

const EMPTY_CATEGORY_FORM = { technical: '3', communication: '3', teamwork: '3', ownership: '3', problem_solving: '3' };

export default function PerformancePage() {
  const { user } = useAuth();
  const { isPrivileged } = usePermissions();

  const [reviews, setReviews] = useState<Review[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [trend, setTrend] = useState<TrendPoint[]>([]);
  const [expandedDetails, setExpandedDetails] = useState<Set<number>>(new Set());

  // Create modal
  const [showCreate, setShowCreate] = useState(false);
  const [requestSelfAssess, setRequestSelfAssess] = useState(false);
  const [createForm, setCreateForm] = useState({
    employee_id: '', review_period: '', overall_rating: '4',
    category_ratings: { ...EMPTY_CATEGORY_FORM },
    strengths: '', improvements: '', manager_comments: '',
  });

  // Acknowledge modal
  const [ackReview, setAckReview] = useState<Review | null>(null);
  const [ackComments, setAckComments] = useState('');

  // Self-assessment inline form
  const [selfAssessOpen, setSelfAssessOpen] = useState<number | null>(null);
  const [selfForm, setSelfForm] = useState({
    self_ratings: { ...EMPTY_CATEGORY_FORM },
    self_strengths: '',
    self_improvements: '',
  });
  const [selfSaving, setSelfSaving] = useState(false);

  useEffect(() => {
    if (isPrivileged) {
      employeesApi.list<Employee>().then(setEmployees).catch(() => showToast('error', 'Failed to load employees'));
    }
  }, [isPrivileged]);

  const load = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (isPrivileged && employeeFilter) params.set('employee_id', employeeFilter);
    const q = params.toString() ? `?${params.toString()}` : '';
    api.get<Review[]>(`/performance${q}`).then(setReviews).catch(() => { }).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [employeeFilter]);

  const trendEmployeeId = isPrivileged ? employeeFilter : user?.id;
  useEffect(() => {
    if (!trendEmployeeId) { setTrend([]); return; }
    api.get<TrendPoint[]>(`/performance/trend/${trendEmployeeId}`).then(setTrend).catch(() => setTrend([]));
  }, [trendEmployeeId]);

  const visibleReviews = useMemo(
    () => statusFilter ? reviews.filter(r => r.status === statusFilter) : reviews,
    [reviews, statusFilter]
  );

  const stats = useMemo(() => {
    const rated = reviews.filter(r => r.overall_rating !== null && (r.status === 'submitted' || r.status === 'acknowledged'));
    const avgRating = rated.length
      ? Number((rated.reduce((s, r) => s + num(r.overall_rating), 0) / rated.length).toFixed(1))
      : 0;
    const needsAction = reviews.filter(r => r.status === 'draft' || r.status === 'self_assessed').length;
    const acknowledged = reviews.filter(r => r.status === 'acknowledged').length;
    return { total: reviews.length, needsAction, avgRating, acknowledged };
  }, [reviews]);

  const selfAssessedWaiting = useMemo(() =>
    reviews.filter(r => r.status === 'self_assessed'),
    [reviews]
  );
  const draftCount = useMemo(() => reviews.filter(r => r.status === 'draft').length, [reviews]);

  function openCreate() {
    setCreateForm({
      employee_id: '', review_period: '', overall_rating: '4',
      category_ratings: { ...EMPTY_CATEGORY_FORM },
      strengths: '', improvements: '', manager_comments: '',
    });
    setRequestSelfAssess(false);
    setShowCreate(true);
  }

  async function submitCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await api.post<{ id: number }>('/performance', {
        employee_id: parseInt(createForm.employee_id),
        review_period: createForm.review_period,
        overall_rating: parseFloat(createForm.overall_rating) || null,
        category_ratings: Object.fromEntries(
          Object.entries(createForm.category_ratings).map(([k, v]) => [k, parseInt(v as string) || 0])
        ),
        strengths: createForm.strengths,
        improvements: createForm.improvements,
        manager_comments: createForm.manager_comments,
      });
      if (requestSelfAssess && res.id) {
        try { await api.put(`/performance/${res.id}/request-self-assess`, {}); } catch { /* non-fatal */ }
      }
      setShowCreate(false);
      showToast('success', 'Review created successfully');
      load();
    } catch {
      showToast('error', 'Failed to create review');
    }
  }

  async function doRequestSelfAssess(id: number) {
    if (!confirm('Request self-assessment from this employee?')) return;
    try {
      await api.put(`/performance/${id}/request-self-assess`, {});
      showToast('success', 'Self-assessment requested');
      load();
    } catch {
      showToast('error', 'Failed to request self-assessment');
    }
  }

  async function submitReview(id: number) {
    if (!confirm('Submit this review to the employee? It will no longer be editable.')) return;
    try {
      await api.put(`/performance/${id}/submit`, {});
      showToast('success', 'Review submitted successfully');
      load();
    } catch {
      showToast('error', 'Failed to submit review');
    }
  }

  async function deleteReview(id: number) {
    if (!confirm('Delete this draft review? This cannot be undone.')) return;
    try {
      await api.delete(`/performance/${id}`);
      showToast('success', 'Review deleted');
      load();
    } catch {
      showToast('error', 'Failed to delete review');
    }
  }

  function openAck(r: Review) {
    setAckReview(r);
    setAckComments('');
  }

  async function submitAck() {
    if (!ackReview) return;
    try {
      await api.put(`/performance/${ackReview.id}/acknowledge`, { employee_comments: ackComments });
      setAckReview(null);
      showToast('success', 'Review acknowledged');
      load();
    } catch {
      showToast('error', 'Failed to acknowledge review');
    }
  }

  function openSelfAssess(r: Review) {
    setSelfAssessOpen(r.id);
    setSelfForm({ self_ratings: { ...EMPTY_CATEGORY_FORM }, self_strengths: '', self_improvements: '' });
  }

  async function submitSelfAssess(reviewId: number) {
    setSelfSaving(true);
    try {
      await api.put(`/performance/${reviewId}/self-assess`, {
        self_ratings: Object.fromEntries(
          Object.entries(selfForm.self_ratings).map(([k, v]) => [k, parseInt(v as string) || 0])
        ),
        self_strengths: selfForm.self_strengths,
        self_improvements: selfForm.self_improvements,
      });
      setSelfAssessOpen(null);
      showToast('success', 'Self-assessment submitted');
      load();
    } catch {
      showToast('error', 'Failed to submit self-assessment');
    } finally {
      setSelfSaving(false);
    }
  }

  function toggleDetails(id: number) {
    setExpandedDetails(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  if (loading) return (
    <div>
      <div className="page-header">
        <div>
          <h1>{isPrivileged ? 'Performance Reviews' : 'My Growth'}</h1>
          <p className="text-muted">Loading…</p>
        </div>
      </div>
    </div>
  );

  /* ───────────────────────────── ADMIN / LEAD VIEW ───────────────────────── */
  if (isPrivileged) {
    return (
      <div>
        {/* Header */}
        <div className="page-header">
          <div className="flex justify-between items-center" style={{ flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h1>Performance Reviews</h1>
              <p className="text-muted">Manage team reviews, track progress, and drive growth</p>
            </div>
            <Button variant="primary" size="small" onClick={openCreate}
              leftIcon={<span className="icon-mask" style={{ height: 16, width: 16, WebkitMaskImage: 'url(/icons/plus.svg)', maskImage: 'url(/icons/plus.svg)' }} />}>
              New Review
            </Button>
          </div>
        </div>

        {/* Stats row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 12, marginBottom: 20 }}>
          {[
            { label: 'Total Reviews', value: stats.total, icon: 'bar-chart-2.svg', color: 'var(--color-primary)' },
            { label: 'Needs Action', value: stats.needsAction, icon: 'alert-circle.svg', color: 'var(--color-warning)' },
            { label: 'Team Avg Rating', value: stats.avgRating ? `${stats.avgRating} / 5` : '—', icon: 'star.svg', color: 'var(--color-accent)' },
            { label: 'Acknowledged', value: stats.acknowledged, icon: 'check-circle.svg', color: 'var(--color-success)' },
          ].map(s => (
            <div key={s.label} className="card" style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
              <span className="icon-mask" style={{ width: 28, height: 28, flexShrink: 0, background: s.color, WebkitMaskImage: `url(/icons/${s.icon})`, maskImage: `url(/icons/${s.icon})`, WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat' }} />
              <div>
                <div style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.2 }}>{s.value}</div>
                <div className="text-muted text-sm">{s.label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Needs attention alert */}
        {(selfAssessedWaiting.length > 0 || draftCount > 0) && (
          <div style={{ background: '#fefce8', border: '1px solid #fde68a', borderRadius: 8, padding: '12px 16px', marginBottom: 20 }}>
            <div className="flex items-center gap-2 mb-2">
              <span className="icon-mask" style={{ width: 16, height: 16, background: '#d97706', WebkitMaskImage: 'url(/icons/alert-circle.svg)', maskImage: 'url(/icons/alert-circle.svg)', WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', flexShrink: 0 }} />
              <span style={{ fontWeight: 600, fontSize: 13, color: '#92400e' }}>Needs Attention</span>
            </div>
            {selfAssessedWaiting.length > 0 && (
              <div style={{ marginBottom: 8 }}>
                <span className="text-sm" style={{ color: '#92400e', marginRight: 8 }}>Self-assessments received — ready to submit:</span>
                <div className="flex" style={{ flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                  {selfAssessedWaiting.map(r => (
                    <span key={r.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 20, padding: '2px 10px 2px 6px', fontSize: 12 }}>
                      <span className="avatar" style={{ width: 20, height: 20, fontSize: 9 }}>{initials(r.employee_name)}</span>
                      <span style={{ fontWeight: 500 }}>{r.employee_name}</span>
                      <span className="badge badge-info" style={{ fontSize: 10, padding: '1px 5px' }}>Self-Assessed</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
            {draftCount > 0 && (
              <p className="text-sm" style={{ color: '#92400e', margin: 0 }}>
                {draftCount} review{draftCount !== 1 ? 's' : ''} still in draft — not yet visible to employees.
              </p>
            )}
          </div>
        )}

        {/* Filter bar */}
        <div className="flex items-center justify-between" style={{ marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
          <div className="pill-group">
            <button type="button" className={`pill ${statusFilter === '' ? 'pill-active' : ''}`} onClick={() => setStatusFilter('')}>
              All <span style={{ fontSize: 11, opacity: 0.7 }}>({reviews.length})</span>
            </button>
            <button type="button" className={`pill ${statusFilter === 'draft' ? 'pill-active' : ''}`} onClick={() => setStatusFilter('draft')}>
              Draft <span style={{ fontSize: 11, opacity: 0.7 }}>({reviews.filter(r => r.status === 'draft').length})</span>
            </button>
            <button type="button" className={`pill ${statusFilter === 'self_assess_requested' ? 'pill-active' : ''}`} onClick={() => setStatusFilter('self_assess_requested')}>
              Self-Assess <span style={{ fontSize: 11, opacity: 0.7 }}>({reviews.filter(r => r.status === 'self_assess_requested' || r.status === 'self_assessed').length})</span>
            </button>
            <button type="button" className={`pill ${statusFilter === 'submitted' ? 'pill-active' : ''}`} onClick={() => setStatusFilter('submitted')}>
              Submitted <span style={{ fontSize: 11, opacity: 0.7 }}>({reviews.filter(r => r.status === 'submitted').length})</span>
            </button>
            <button type="button" className={`pill ${statusFilter === 'acknowledged' ? 'pill-active' : ''}`} onClick={() => setStatusFilter('acknowledged')}>
              Acknowledged <span style={{ fontSize: 11, opacity: 0.7 }}>({reviews.filter(r => r.status === 'acknowledged').length})</span>
            </button>
          </div>
          <div className="select-compact-wrap">
            <select className="select-compact" value={employeeFilter} onChange={e => setEmployeeFilter(e.target.value)}>
              <option value="">All employees</option>
              {employees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
            <span className="icon-mask" style={{ WebkitMaskImage: 'url(/icons/chevron-down.svg)', maskImage: 'url(/icons/chevron-down.svg)' }} />
          </div>
        </div>

        {/* Reviews table */}
        {visibleReviews.length === 0 ? (
          <div className="empty-state card">
            <span className="icon-mask empty-state-icon" style={{ WebkitMaskImage: 'url(/icons/bar-chart-2.svg)', maskImage: 'url(/icons/bar-chart-2.svg)' }} />
            <p>{reviews.length === 0 ? 'No reviews created yet. Create the first one to get started.' : 'No reviews match the selected filter.'}</p>
            {reviews.length === 0 && <Button variant="primary" size="small" onClick={openCreate} style={{ marginTop: 12 }}>New Review</Button>}
          </div>
        ) : (
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: 'var(--color-surface-2)', borderBottom: '1px solid var(--color-border)' }}>
                    <th style={{ padding: '10px 16px', textAlign: 'left', fontWeight: 600, whiteSpace: 'nowrap' }}>Employee</th>
                    <th style={{ padding: '10px 16px', textAlign: 'left', fontWeight: 600, whiteSpace: 'nowrap' }}>Period</th>
                    <th style={{ padding: '10px 16px', textAlign: 'left', fontWeight: 600 }}>Status</th>
                    <th style={{ padding: '10px 16px', textAlign: 'center', fontWeight: 600 }}>Rating</th>
                    <th style={{ padding: '10px 16px', textAlign: 'center', fontWeight: 600 }}>Self</th>
                    <th style={{ padding: '10px 16px', textAlign: 'left', fontWeight: 600 }}>Reviewer</th>
                    <th style={{ padding: '10px 16px', textAlign: 'right', fontWeight: 600 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleReviews.map((r, idx) => {
                    const selfCats = parseCategoryRatings(r.self_ratings);
                    const selfVals = Object.values(selfCats);
                    const selfAvgVal = selfVals.length ? Number((selfVals.reduce((s, v) => s + v, 0) / selfVals.length).toFixed(1)) : null;
                    const isLast = idx === visibleReviews.length - 1;

                    return (
                      <tr key={r.id}
                        style={{ borderBottom: isLast ? 'none' : '1px solid var(--color-border)', transition: 'background 0.1s' }}
                        onMouseEnter={e => (e.currentTarget.style.background = 'var(--color-surface-2)')}
                        onMouseLeave={e => (e.currentTarget.style.background = '')}>
                        <td style={{ padding: '10px 16px' }}>
                          <div className="flex items-center gap-2">
                            <div className="avatar" style={{ width: 28, height: 28, fontSize: 11 }}>{initials(r.employee_name)}</div>
                            <div>
                              <div style={{ fontWeight: 600 }}>{r.employee_name}</div>
                              <div className="text-muted text-sm">{r.department || r.designation}</div>
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: '10px 16px', color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>{r.review_period}</td>
                        <td style={{ padding: '10px 16px' }}>
                          <span className={`badge ${STATUS_BADGE[r.status] || 'badge-neutral'}`}>{STATUS_LABEL[r.status] || r.status}</span>
                        </td>
                        <td style={{ padding: '10px 16px', textAlign: 'center' }}>
                          {r.overall_rating !== null ? (
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
                              {stars(num(r.overall_rating), 13)}
                              <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{num(r.overall_rating).toFixed(1)}</span>
                            </div>
                          ) : <span className="text-muted">—</span>}
                        </td>
                        <td style={{ padding: '10px 16px', textAlign: 'center' }}>
                          {selfAvgVal !== null
                            ? <span style={{ fontWeight: 600 }}>{selfAvgVal.toFixed(1)}</span>
                            : <span className="text-muted">—</span>}
                        </td>
                        <td style={{ padding: '10px 16px', color: 'var(--color-text-muted)' }}>{r.reviewer_name || '—'}</td>
                        <td style={{ padding: '10px 16px', textAlign: 'right' }}>
                          <div className="flex gap-2 justify-end" style={{ flexWrap: 'nowrap' }}>
                            {r.status === 'draft' && (
                              <>
                                <Button variant="text" size="small" onClick={() => doRequestSelfAssess(r.id)}>Request Self-Assess</Button>
                                <Button variant="text" size="small" onClick={() => submitReview(r.id)}>Submit</Button>
                                <Button variant="text" size="small" style={{ color: 'var(--color-error)' }} onClick={() => deleteReview(r.id)}>Delete</Button>
                              </>
                            )}
                            {r.status === 'self_assessed' && (
                              <Button variant="primary" size="small" onClick={() => submitReview(r.id)}>Submit to Employee</Button>
                            )}
                            {(r.status === 'submitted' || r.status === 'acknowledged') && (
                              <span className="text-muted text-sm">{r.submitted_at ? fmtDate(r.submitted_at) : '—'}</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Create modal */}
        {showCreate && (
          <div className="modal-overlay" onClick={() => setShowCreate(false)}>
            <div className="modal" style={{ maxWidth: 620 }} onClick={e => e.stopPropagation()}>
              <div className="modal-header">
                <h2>New Performance Review</h2>
                <Button variant="text" size="small" onClick={() => setShowCreate(false)}>✕</Button>
              </div>
              <form onSubmit={submitCreate}>
                {/* Section 1: basics */}
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--color-text-muted)', marginBottom: 10 }}>Review Details</div>
                  <div className="grid-2">
                    <div className="form-group">
                      <label className="form-label">Employee *</label>
                      <select className="form-select" value={createForm.employee_id}
                        onChange={e => setCreateForm({ ...createForm, employee_id: e.target.value })} required>
                        <option value="">Select employee…</option>
                        {employees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Review Period *</label>
                      <input className="form-input" value={createForm.review_period}
                        onChange={e => setCreateForm({ ...createForm, review_period: e.target.value })}
                        placeholder="e.g. 2026-H1" required />
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Overall Rating (1–5)</label>
                    <input className="form-input" type="number" min={1} max={5} step={0.5}
                      value={createForm.overall_rating}
                      onChange={e => setCreateForm({ ...createForm, overall_rating: e.target.value })} />
                  </div>
                </div>

                {/* Section 2: categories */}
                <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: 14, marginBottom: 16 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--color-text-muted)', marginBottom: 10 }}>Category Ratings (1–5)</div>
                  <div className="grid-2">
                    {Object.entries(createForm.category_ratings).map(([key, val]) => (
                      <div className="form-group" key={key}>
                        <label className="form-label">{CATEGORY_LABELS[key] || key}</label>
                        <input className="form-input" type="number" min={1} max={5} value={val as string}
                          onChange={e => setCreateForm({
                            ...createForm,
                            category_ratings: { ...createForm.category_ratings, [key]: e.target.value },
                          })} />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Section 3: narrative */}
                <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: 14, marginBottom: 16 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--color-text-muted)', marginBottom: 10 }}>Narrative Feedback</div>
                  <div className="grid-2">
                    <div className="form-group">
                      <label className="form-label">Strengths</label>
                      <textarea className="form-textarea" rows={2} value={createForm.strengths}
                        onChange={e => setCreateForm({ ...createForm, strengths: e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Areas to Improve</label>
                      <textarea className="form-textarea" rows={2} value={createForm.improvements}
                        onChange={e => setCreateForm({ ...createForm, improvements: e.target.value })} />
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Manager Comments</label>
                    <textarea className="form-textarea" rows={2} value={createForm.manager_comments}
                      onChange={e => setCreateForm({ ...createForm, manager_comments: e.target.value })} />
                  </div>
                </div>

                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 12, cursor: 'pointer' }}>
                  <input type="checkbox" checked={requestSelfAssess} onChange={e => setRequestSelfAssess(e.target.checked)} style={{ marginTop: 2 }} />
                  <span className="text-sm">Request self-assessment from employee immediately after creating</span>
                </label>
                <p className="text-muted text-sm" style={{ marginBottom: 16 }}>
                  Saved as a draft — nothing is visible to the employee until you submit it.
                </p>
                <div className="flex gap-3 justify-between">
                  <Button variant="text" size="small" type="button" onClick={() => setShowCreate(false)}>Cancel</Button>
                  <Button size="small" type="submit">Save Draft</Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Acknowledge modal */}
        {ackReview && (
          <div className="modal-overlay" onClick={() => setAckReview(null)}>
            <div className="modal" onClick={e => e.stopPropagation()}>
              <div className="modal-header">
                <h3>Acknowledge Review</h3>
                <Button variant="text" size="small" onClick={() => setAckReview(null)}>✕</Button>
              </div>
              <p className="text-muted text-sm" style={{ marginBottom: 16 }}>
                Confirm you have read this review for period <strong>{ackReview.review_period}</strong>. You may add your own comments below.
              </p>
              <div className="form-group">
                <label className="form-label">Your Comments (optional)</label>
                <textarea className="form-textarea" rows={3} value={ackComments} onChange={e => setAckComments(e.target.value)} />
              </div>
              <div className="flex gap-3 justify-between mt-4">
                <Button variant="text" size="small" onClick={() => setAckReview(null)}>Cancel</Button>
                <Button variant="primary" size="small" onClick={submitAck}>Acknowledge</Button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  /* ─────────────────────────── EMPLOYEE / INTERN VIEW ────────────────────── */
  const myReviews = reviews.filter(r => r.employee_id === user?.id);
  const myAvg = (() => {
    const rated = myReviews.filter(r => r.overall_rating !== null);
    if (!rated.length) return null;
    return Number((rated.reduce((s, r) => s + num(r.overall_rating), 0) / rated.length).toFixed(1));
  })();
  const selfAssessRequested = myReviews.filter(r => r.status === 'self_assess_requested');

  return (
    <div>
      {/* Personal header */}
      <div className="page-header">
        <div className="flex justify-between items-start" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1>My Growth</h1>
            <p className="text-muted">Track your performance, complete self-assessments, and grow</p>
          </div>
          {myAvg !== null && (
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 32, fontWeight: 800, lineHeight: 1, color: 'var(--color-primary)' }}>{myAvg}</div>
              <div style={{ fontSize: 18, color: 'var(--color-warning)', lineHeight: 1 }}>{'★'.repeat(Math.round(myAvg))}{'☆'.repeat(5 - Math.round(myAvg))}</div>
              <div className="text-muted text-sm" style={{ marginTop: 2 }}>Avg. Rating / 5</div>
            </div>
          )}
        </div>
      </div>

      {/* Action banner: self-assess requested */}
      {selfAssessRequested.map(r => (
        <div key={r.id} style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 8, padding: '14px 18px', marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div className="flex items-center gap-3">
            <span className="icon-mask" style={{ width: 20, height: 20, background: '#2563eb', flexShrink: 0, WebkitMaskImage: 'url(/icons/info-circle.svg)', maskImage: 'url(/icons/info-circle.svg)', WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat' }} />
            <div>
              <div style={{ fontWeight: 600, color: '#1e40af', fontSize: 14 }}>Self-Assessment Requested</div>
              <div className="text-sm" style={{ color: '#3b82f6' }}>Your manager has requested a self-assessment for period <strong>{r.review_period}</strong>. Complete it now.</div>
            </div>
          </div>
          {selfAssessOpen === r.id ? null : (
            <Button variant="primary" size="small" onClick={() => openSelfAssess(r)}>Start Self-Assessment</Button>
          )}
        </div>
      ))}

      {/* Self-assessment inline form */}
      {selfAssessOpen !== null && (() => {
        const r = reviews.find(rv => rv.id === selfAssessOpen);
        if (!r) return null;
        return (
          <div className="card" style={{ padding: 20, marginBottom: 20, borderLeft: '3px solid var(--color-primary)' }}>
            <div className="font-semibold mb-3" style={{ fontSize: 15 }}>
              Self-Assessment — Period {r.review_period}
            </div>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--color-text-muted)', marginBottom: 10 }}>Category Ratings (1–5)</div>
            <div className="grid-2" style={{ marginBottom: 14 }}>
              {Object.entries(selfForm.self_ratings).map(([key, val]) => (
                <div className="form-group" key={key}>
                  <label className="form-label">{CATEGORY_LABELS[key] || key}</label>
                  <input className="form-input" type="number" min={1} max={5} value={val}
                    onChange={e => setSelfForm(f => ({ ...f, self_ratings: { ...f.self_ratings, [key]: e.target.value } }))} />
                </div>
              ))}
            </div>
            <div className="grid-2" style={{ marginBottom: 14 }}>
              <div className="form-group">
                <label className="form-label">Your Strengths</label>
                <textarea className="form-textarea" rows={3} value={selfForm.self_strengths}
                  onChange={e => setSelfForm(f => ({ ...f, self_strengths: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Areas to Improve</label>
                <textarea className="form-textarea" rows={3} value={selfForm.self_improvements}
                  onChange={e => setSelfForm(f => ({ ...f, self_improvements: e.target.value }))} />
              </div>
            </div>
            <div className="flex gap-3 justify-between">
              <Button variant="text" size="small" onClick={() => setSelfAssessOpen(null)}>Cancel</Button>
              <Button variant="primary" size="small" onClick={() => submitSelfAssess(r.id)} disabled={selfSaving}>
                {selfSaving ? 'Submitting…' : 'Submit Self-Assessment'}
              </Button>
            </div>
          </div>
        );
      })()}

      {/* Rating trend chart */}
      {trend.length > 1 && (
        <div className="card mb-4" style={{ padding: 20 }}>
          <div className="flex items-center gap-2 mb-1">
            <span className="icon-mask" style={{ width: 16, height: 16, WebkitMaskImage: 'url(/icons/trend-up.svg)', maskImage: 'url(/icons/trend-up.svg)', WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', background: 'var(--color-primary)' }} />
            <span className="font-semibold" style={{ fontSize: 14 }}>Rating Trend</span>
          </div>
          <div className="text-muted text-sm" style={{ marginBottom: 14 }}>Your overall rating across review periods</div>
          <ResponsiveContainer width="100%" height={160}>
            <LineChart data={trend.map(t => ({ ...t, overall_rating: num(t.overall_rating) }))} margin={{ top: 4, right: 8, bottom: 4, left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
              <XAxis dataKey="review_period" tick={{ fontSize: 11, fill: 'var(--color-text-muted)' }} tickLine={false} axisLine={false} />
              <YAxis domain={[0, 5]} tick={{ fontSize: 11, fill: 'var(--color-text-muted)' }} tickLine={false} axisLine={false} ticks={[1, 2, 3, 4, 5]} />
              <Tooltip
                formatter={(value) => [value, 'Rating']}
                contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-card)' }}
              />
              <Line type="monotone" dataKey="overall_rating" stroke="var(--color-primary)" strokeWidth={2.5}
                dot={{ r: 4, fill: 'var(--color-primary)' }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Review history timeline */}
      {visibleReviews.length === 0 ? (
        <div className="empty-state card">
          <span className="icon-mask empty-state-icon" style={{ WebkitMaskImage: 'url(/icons/bar-chart-2.svg)', maskImage: 'url(/icons/bar-chart-2.svg)' }} />
          <p>No performance reviews yet. Your reviews will appear here once your manager creates one.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {visibleReviews.map(r => {
            const categories = parseCategoryRatings(r.category_ratings);
            const selfCategories = parseCategoryRatings(r.self_ratings);
            const hasBoth = Object.keys(categories).length > 0 && Object.keys(selfCategories).length > 0;
            const isExpanded = expandedDetails.has(r.id);
            const hasDetails = r.strengths || r.improvements || r.manager_comments || r.employee_comments || r.self_strengths || r.self_improvements;

            return (
              <div key={r.id} className="card" style={{ padding: 18 }}>
                {/* Card top */}
                <div className="flex justify-between items-start" style={{ flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                  <div className="flex items-center gap-2">
                    <span style={{ fontWeight: 700, fontSize: 15 }}>Period: {r.review_period}</span>
                    <span className={`badge ${STATUS_BADGE[r.status] || 'badge-neutral'}`}>{STATUS_LABEL[r.status] || r.status}</span>
                  </div>
                  {r.overall_rating !== null && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {stars(num(r.overall_rating))}
                      <span style={{ fontWeight: 700, fontSize: 14 }}>{num(r.overall_rating).toFixed(1)}</span>
                      {r.final_rating !== null && (
                        <span style={{ fontSize: 12, background: 'var(--color-primary)', color: '#fff', borderRadius: 4, padding: '1px 7px', fontWeight: 600 }}>
                          Final: {num(r.final_rating).toFixed(1)}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Category bars */}
                {(Object.keys(categories).length > 0 || Object.keys(selfCategories).length > 0) && (
                  <div style={{ marginBottom: hasDetails ? 12 : 0 }}>
                    {hasBoth && (
                      <div className="flex gap-4 mb-2" style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        <span style={{ color: 'var(--color-primary)' }}>Manager</span>
                        <span style={{ color: 'var(--color-accent)' }}>Self</span>
                      </div>
                    )}
                    <div className="grid-2" style={{ gap: 8 }}>
                      {Object.entries(Object.keys(categories).length > 0 ? categories : selfCategories).map(([key, val]) => {
                        const manVal = categories[key] ?? null;
                        const selfVal = selfCategories[key] ?? null;
                        return (
                          <div key={key}>
                            <div className="flex justify-between" style={{ fontSize: 11, marginBottom: 3 }}>
                              <span className="text-muted">{CATEGORY_LABELS[key] || key}</span>
                              <span style={{ fontWeight: 600, fontSize: 11 }}>
                                {hasBoth ? (
                                  <>
                                    <span style={{ color: 'var(--color-accent)' }}>{selfVal ?? '—'}</span>
                                    {' · '}
                                    <span style={{ color: 'var(--color-primary)' }}>{manVal ?? '—'}</span>
                                    {' / 5'}
                                  </>
                                ) : `${val} / 5`}
                              </span>
                            </div>
                            <div style={{ display: 'flex', gap: 3 }}>
                              {manVal !== null && (
                                <div className="progress-bar" style={{ flex: 1 }}>
                                  <div className="progress-fill" style={{ width: `${(Number(manVal) / 5) * 100}%` }} />
                                </div>
                              )}
                              {selfVal !== null && (
                                <div className="progress-bar" style={{ flex: 1 }}>
                                  <div className="progress-fill" style={{ width: `${(Number(selfVal) / 5) * 100}%`, background: 'var(--color-accent)' }} />
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Expandable details */}
                {hasDetails && (
                  <>
                    <button type="button"
                      onClick={() => toggleDetails(r.id)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', gap: 4, color: 'var(--color-text-muted)', fontSize: 12, marginBottom: isExpanded ? 12 : 0 }}>
                      <span className="icon-mask" style={{ width: 12, height: 12, WebkitMaskImage: isExpanded ? 'url(/icons/chevron-down.svg)' : 'url(/icons/chevron-right.svg)', maskImage: isExpanded ? 'url(/icons/chevron-down.svg)' : 'url(/icons/chevron-right.svg)', WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', background: 'var(--color-text-muted)' }} />
                      {isExpanded ? 'Hide details' : 'Show details'}
                    </button>
                    {isExpanded && (
                      <div style={{ display: 'grid', gap: 10 }}>
                        {r.strengths && (
                          <div>
                            <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--color-success)', marginBottom: 3 }}>Strengths</div>
                            <div className="text-sm">{r.strengths}</div>
                          </div>
                        )}
                        {r.improvements && (
                          <div>
                            <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--color-warning)', marginBottom: 3 }}>Areas to Improve</div>
                            <div className="text-sm">{r.improvements}</div>
                          </div>
                        )}
                        {r.self_strengths && (
                          <div style={{ borderLeft: '3px solid var(--color-accent)', paddingLeft: 10 }}>
                            <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--color-accent)', marginBottom: 3 }}>Self — Strengths</div>
                            <div className="text-sm">{r.self_strengths}</div>
                          </div>
                        )}
                        {r.self_improvements && (
                          <div style={{ borderLeft: '3px solid var(--color-accent)', paddingLeft: 10 }}>
                            <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--color-accent)', marginBottom: 3 }}>Self — Areas to Improve</div>
                            <div className="text-sm">{r.self_improvements}</div>
                          </div>
                        )}
                        {r.manager_comments && (
                          <div>
                            <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--color-text-muted)', marginBottom: 3 }}>Manager Comments</div>
                            <div className="text-sm">{r.manager_comments}</div>
                          </div>
                        )}
                        {r.employee_comments && (
                          <div style={{ borderLeft: '3px solid var(--color-accent)', paddingLeft: 10 }}>
                            <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--color-accent)', marginBottom: 3 }}>Your Response</div>
                            <div className="text-sm">{r.employee_comments}</div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}

                {/* Footer */}
                <div className="flex justify-between items-center mt-3" style={{ borderTop: '1px solid var(--color-border)', paddingTop: 10, flexWrap: 'wrap', gap: 8 }}>
                  <span className="text-muted text-sm">
                    {r.status === 'submitted' && r.submitted_at && `Submitted ${fmtDate(r.submitted_at)}`}
                    {r.status === 'acknowledged' && r.acknowledged_at && `Acknowledged ${fmtDate(r.acknowledged_at)}`}
                    {r.status === 'draft' && 'In progress'}
                    {r.status === 'self_assess_requested' && 'Self-assessment requested'}
                    {r.status === 'self_assessed' && 'Self-assessment submitted'}
                  </span>
                  {r.status === 'submitted' && r.employee_id === user?.id && (
                    <Button variant="primary" size="small" onClick={() => openAck(r)}>Acknowledge Review</Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Acknowledge modal */}
      {ackReview && (
        <div className="modal-overlay" onClick={() => setAckReview(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Acknowledge Review</h3>
              <Button variant="text" size="small" onClick={() => setAckReview(null)}>✕</Button>
            </div>
            <p className="text-muted text-sm" style={{ marginBottom: 16 }}>
              Confirm you have read this review for period <strong>{ackReview.review_period}</strong>. You may add your own comments below.
            </p>
            <div className="form-group">
              <label className="form-label">Your Comments (optional)</label>
              <textarea className="form-textarea" rows={3} value={ackComments} onChange={e => setAckComments(e.target.value)} />
            </div>
            <div className="flex gap-3 justify-between mt-4">
              <Button variant="text" size="small" onClick={() => setAckReview(null)}>Cancel</Button>
              <Button variant="primary" size="small" onClick={submitAck}>Acknowledge</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
