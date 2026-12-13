'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { usePermissions } from '@/hooks/usePermissions';
import Button from '@/components/ui/Button/Button';
import { showToast } from '@/lib/toast';
import { employeesApi } from '@/lib/queries/employees';
import type { EmployeeSummary as Employee } from '@/types';

interface CycleSummary {
  draft: number;
  self_assess_requested: number;
  self_assessed: number;
  submitted: number;
  acknowledged: number;
  total: number;
}

interface Cycle {
  id: number;
  name: string;
  period_label: string;
  due_date: string;
  status: 'active' | 'completed' | 'cancelled';
  created_at: string;
  summary: CycleSummary;
}

const CYCLE_STATUS_BADGE: Record<string, string> = {
  active: 'badge-info',
  completed: 'badge-success',
  cancelled: 'badge-neutral',
};

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function initials(name: string) {
  return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
}

function isOverdue(dueDateStr: string, status: string): boolean {
  if (status !== 'active') return false;
  return new Date(dueDateStr) < new Date();
}

export default function CyclesPage() {
  const { isPrivileged } = usePermissions();

  const [cycles, setCycles] = useState<Cycle[]>([]);
  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [empSearch, setEmpSearch] = useState('');
  const [pastExpanded, setPastExpanded] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    period_label: '',
    due_date: '',
    employee_ids: [] as number[],
  });

  const load = () => {
    setLoading(true);
    api.get<Cycle[]>('/performance/cycles')
      .then(setCycles)
      .catch(() => showToast('error', 'Failed to load cycles'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (isPrivileged) {
      employeesApi.list<Employee>().then(setEmployees).catch(() => { });
    }
  }, [isPrivileged]);

  function openCreate() {
    setCreateForm({ name: '', period_label: '', due_date: '', employee_ids: [] });
    setEmpSearch('');
    setShowCreate(true);
  }

  function toggleEmployee(id: number) {
    setCreateForm(f => ({
      ...f,
      employee_ids: f.employee_ids.includes(id)
        ? f.employee_ids.filter(x => x !== id)
        : [...f.employee_ids, id],
    }));
  }

  function toggleAll(filtered: Employee[]) {
    const allSelected = filtered.every(e => createForm.employee_ids.includes(e.id));
    if (allSelected) {
      setCreateForm(f => ({ ...f, employee_ids: f.employee_ids.filter(id => !filtered.some(e => e.id === id)) }));
    } else {
      const newIds = filtered.map(e => e.id).filter(id => !createForm.employee_ids.includes(id));
      setCreateForm(f => ({ ...f, employee_ids: [...f.employee_ids, ...newIds] }));
    }
  }

  async function submitCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      await api.post('/performance/cycles', {
        name: createForm.name,
        period_label: createForm.period_label,
        due_date: createForm.due_date,
        employee_ids: createForm.employee_ids,
      });
      setShowCreate(false);
      showToast('success', 'Cycle created successfully');
      load();
    } catch {
      showToast('error', 'Failed to create cycle');
    } finally {
      setCreating(false);
    }
  }

  if (!isPrivileged) {
    return (
      <div>
        <div className="page-header"><div><h1>Review Cycles</h1><p className="text-muted">Access restricted to managers and admins</p></div></div>
        <div className="empty-state card">
          <span className="icon-mask empty-state-icon" style={{ WebkitMaskImage: 'url(/icons/sliders.svg)', maskImage: 'url(/icons/sliders.svg)' }} />
          <p>You don&apos;t have permission to view this page.</p>
        </div>
      </div>
    );
  }

  const activeCycles = cycles.filter(c => c.status === 'active');
  const pastCycles = cycles.filter(c => c.status !== 'active');
  const filteredEmps = employees.filter(e =>
    empSearch === '' || e.name.toLowerCase().includes(empSearch.toLowerCase())
  );

  return (
    <div>
      {/* Header */}
      <div className="page-header">
        <div className="flex justify-between items-center" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1>Review Cycles</h1>
            <p className="text-muted">Create and manage structured review cycles across the team</p>
          </div>
          <Button variant="primary" size="small" onClick={openCreate}
            leftIcon={<span className="icon-mask" style={{ height: 16, width: 16, WebkitMaskImage: 'url(/icons/plus.svg)', maskImage: 'url(/icons/plus.svg)' }} />}>
            New Cycle
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="card empty-state"><p>Loading cycles…</p></div>
      ) : cycles.length === 0 ? (
        <div className="empty-state card">
          <span className="icon-mask empty-state-icon" style={{ WebkitMaskImage: 'url(/icons/repeat.svg)', maskImage: 'url(/icons/repeat.svg)' }} />
          <p>No review cycles yet. Create the first one to get started.</p>
          <Button variant="primary" size="small" onClick={openCreate} style={{ marginTop: 12 }}>New Cycle</Button>
        </div>
      ) : (
        <>
          {/* Active cycles grid */}
          {activeCycles.length > 0 && (
            <div style={{ marginBottom: 28 }}>
              <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--color-text-muted)', marginBottom: 12 }}>
                Active Cycles
              </div>
              <div className="grid-2" style={{ gap: 14 }}>
                {activeCycles.map(c => {
                  const pct = c.summary.total > 0 ? Math.round((c.summary.acknowledged / c.summary.total) * 100) : 0;
                  const overdue = isOverdue(c.due_date, c.status);

                  return (
                    <Link key={c.id} href={`/performance/cycles/${c.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                      <div className="card" style={{ padding: 20, cursor: 'pointer', transition: 'box-shadow 0.15s, border-color 0.15s', position: 'relative', overflow: 'hidden' }}
                        onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.boxShadow = 'var(--shadow-card-hover, 0 4px 16px rgba(0,0,0,0.1))'; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.boxShadow = ''; }}>

                        {/* Top: name + status badge */}
                        <div className="flex justify-between items-start" style={{ marginBottom: 10 }}>
                          <span className="font-semibold" style={{ fontSize: 15, lineHeight: 1.3 }}>{c.name}</span>
                          <div className="flex items-center gap-2" style={{ flexShrink: 0, marginLeft: 8 }}>
                            {overdue && (
                              <span style={{ fontSize: 10, fontWeight: 700, background: '#fee2e2', color: '#dc2626', borderRadius: 4, padding: '2px 6px' }}>OVERDUE</span>
                            )}
                            <span className={`badge ${CYCLE_STATUS_BADGE[c.status] || 'badge-neutral'}`}>{c.status}</span>
                          </div>
                        </div>

                        {/* Period + due date */}
                        <div className="text-muted text-sm" style={{ marginBottom: 14 }}>
                          <span className="icon-mask" style={{ width: 12, height: 12, display: 'inline-block', verticalAlign: 'middle', marginRight: 4, WebkitMaskImage: 'url(/icons/clock.svg)', maskImage: 'url(/icons/clock.svg)', WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', background: 'var(--color-text-muted)' }} />
                          {c.period_label}
                          <span style={{ margin: '0 6px' }}>·</span>
                          <span style={{ color: overdue ? '#dc2626' : 'inherit' }}>Due {fmtDate(c.due_date)}</span>
                        </div>

                        {/* Progress bar */}
                        <div style={{ marginBottom: 12 }}>
                          <div className="flex justify-between items-center" style={{ marginBottom: 5 }}>
                            <span className="text-sm" style={{ fontWeight: 600 }}>{pct}% Complete</span>
                            <span className="text-muted text-sm">{c.summary.acknowledged}/{c.summary.total} acknowledged</span>
                          </div>
                          <div className="progress-bar" style={{ height: 8, borderRadius: 4 }}>
                            <div className="progress-fill" style={{ width: `${pct}%`, borderRadius: 4 }} />
                          </div>
                        </div>

                        {/* Status breakdown chips */}
                        <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, padding: '2px 8px', background: 'var(--color-surface-2)', borderRadius: 12 }}>
                            <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--color-text-muted)', display: 'inline-block' }} />
                            {c.summary.draft} Draft
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, padding: '2px 8px', background: '#eff6ff', borderRadius: 12 }}>
                            <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#3b82f6', display: 'inline-block' }} />
                            {c.summary.self_assess_requested + c.summary.self_assessed} Self-Assess
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, padding: '2px 8px', background: '#fffbeb', borderRadius: 12 }}>
                            <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#f59e0b', display: 'inline-block' }} />
                            {c.summary.submitted} Submitted
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, padding: '2px 8px', background: '#f0fdf4', borderRadius: 12 }}>
                            <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#22c55e', display: 'inline-block' }} />
                            {c.summary.acknowledged} Acknowledged
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* Past cycles collapsible */}
          {pastCycles.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => setPastExpanded(x => !x)}
                style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', cursor: 'pointer', padding: 0, marginBottom: 12 }}>
                <span className="icon-mask" style={{ width: 14, height: 14, WebkitMaskImage: pastExpanded ? 'url(/icons/chevron-down.svg)' : 'url(/icons/chevron-right.svg)', maskImage: pastExpanded ? 'url(/icons/chevron-down.svg)' : 'url(/icons/chevron-right.svg)', WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', background: 'var(--color-text-muted)' }} />
                <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--color-text-muted)' }}>
                  Past Cycles ({pastCycles.length})
                </span>
              </button>

              {pastExpanded && (
                <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                      <tr style={{ background: 'var(--color-surface-2)', borderBottom: '1px solid var(--color-border)' }}>
                        <th style={{ padding: '9px 16px', textAlign: 'left', fontWeight: 600 }}>Cycle</th>
                        <th style={{ padding: '9px 16px', textAlign: 'left', fontWeight: 600 }}>Period</th>
                        <th style={{ padding: '9px 16px', textAlign: 'left', fontWeight: 600 }}>Due Date</th>
                        <th style={{ padding: '9px 16px', textAlign: 'center', fontWeight: 600 }}>Reviews</th>
                        <th style={{ padding: '9px 16px', textAlign: 'center', fontWeight: 600 }}>Complete</th>
                        <th style={{ padding: '9px 16px', textAlign: 'left', fontWeight: 600 }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pastCycles.map((c, idx) => {
                        const pct = c.summary.total > 0 ? Math.round((c.summary.acknowledged / c.summary.total) * 100) : 0;
                        return (
                          <tr key={c.id} style={{ borderBottom: idx < pastCycles.length - 1 ? '1px solid var(--color-border)' : 'none' }}
                            onMouseEnter={e => (e.currentTarget.style.background = 'var(--color-surface-2)')}
                            onMouseLeave={e => (e.currentTarget.style.background = '')}>
                            <td style={{ padding: '10px 16px' }}>
                              <Link href={`/performance/cycles/${c.id}`} style={{ textDecoration: 'none', color: 'var(--color-primary)', fontWeight: 600 }}>
                                {c.name}
                              </Link>
                            </td>
                            <td style={{ padding: '10px 16px', color: 'var(--color-text-muted)' }}>{c.period_label}</td>
                            <td style={{ padding: '10px 16px', color: 'var(--color-text-muted)' }}>{fmtDate(c.due_date)}</td>
                            <td style={{ padding: '10px 16px', textAlign: 'center' }}>{c.summary.total}</td>
                            <td style={{ padding: '10px 16px', textAlign: 'center' }}>
                              <span style={{ fontWeight: 600 }}>{pct}%</span>
                            </td>
                            <td style={{ padding: '10px 16px' }}>
                              <span className={`badge ${CYCLE_STATUS_BADGE[c.status] || 'badge-neutral'}`}>{c.status}</span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Create Cycle Modal */}
      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal" style={{ maxWidth: 580 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>New Review Cycle</h2>
              <Button variant="text" size="small" onClick={() => setShowCreate(false)}>✕</Button>
            </div>
            <form onSubmit={submitCreate}>
              {/* Step 1: Cycle Details */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <span style={{ width: 20, height: 20, borderRadius: '50%', background: 'var(--color-primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, flexShrink: 0 }}>1</span>
                  <span style={{ fontWeight: 600, fontSize: 13 }}>Cycle Details</span>
                </div>
                <div className="form-group">
                  <label className="form-label">Cycle Name *</label>
                  <input className="form-input" value={createForm.name}
                    onChange={e => setCreateForm(f => ({ ...f, name: e.target.value }))}
                    placeholder="e.g. Mid-Year 2026 Review" required />
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Period Label *</label>
                    <input className="form-input" value={createForm.period_label}
                      onChange={e => setCreateForm(f => ({ ...f, period_label: e.target.value }))}
                      placeholder="e.g. 2026-H1" required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Due Date *</label>
                    <input className="form-input" type="date" value={createForm.due_date}
                      onChange={e => setCreateForm(f => ({ ...f, due_date: e.target.value }))} required />
                  </div>
                </div>
              </div>

              {/* Divider */}
              <div style={{ borderTop: '1px solid var(--color-border)', margin: '0 0 16px' }} />

              {/* Step 2: Add Employees */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ width: 20, height: 20, borderRadius: '50%', background: 'var(--color-primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, flexShrink: 0 }}>2</span>
                    <span style={{ fontWeight: 600, fontSize: 13 }}>Add Employees</span>
                  </div>
                  {createForm.employee_ids.length > 0 && (
                    <span className="badge badge-info">{createForm.employee_ids.length} selected</span>
                  )}
                </div>

                {/* Search */}
                <div style={{ position: 'relative', marginBottom: 8 }}>
                  <input
                    className="form-input"
                    placeholder="Search employees…"
                    value={empSearch}
                    onChange={e => setEmpSearch(e.target.value)}
                    style={{ paddingLeft: 32 }}
                  />
                  <span className="icon-mask" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', width: 14, height: 14, WebkitMaskImage: 'url(/icons/users.svg)', maskImage: 'url(/icons/users.svg)', WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', background: 'var(--color-text-muted)', pointerEvents: 'none' }} />
                </div>

                {/* Select all row */}
                {filteredEmps.length > 0 && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 10px', cursor: 'pointer', borderBottom: '1px solid var(--color-border)', marginBottom: 2 }}>
                    <input type="checkbox"
                      checked={filteredEmps.length > 0 && filteredEmps.every(e => createForm.employee_ids.includes(e.id))}
                      onChange={() => toggleAll(filteredEmps)} />
                    <span className="text-sm font-semibold">Select all visible ({filteredEmps.length})</span>
                  </label>
                )}

                {/* Employee list */}
                <div style={{ maxHeight: 200, overflowY: 'auto', border: '1px solid var(--color-border)', borderRadius: 6, padding: '2px 0' }}>
                  {employees.length === 0 ? (
                    <p className="text-muted text-sm" style={{ padding: '8px 12px' }}>No employees found</p>
                  ) : filteredEmps.length === 0 ? (
                    <p className="text-muted text-sm" style={{ padding: '8px 12px' }}>No employees match your search</p>
                  ) : filteredEmps.map(emp => (
                    <label key={emp.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 12px', cursor: 'pointer', transition: 'background 0.1s' }}
                      onMouseEnter={e => (e.currentTarget.style.background = 'var(--color-surface-2)')}
                      onMouseLeave={e => (e.currentTarget.style.background = '')}>
                      <input type="checkbox"
                        checked={createForm.employee_ids.includes(emp.id)}
                        onChange={() => toggleEmployee(emp.id)} />
                      <span className="avatar" style={{ width: 24, height: 24, fontSize: 10 }}>{initials(emp.name)}</span>
                      <div>
                        <div className="text-sm font-semibold">{emp.name}</div>
                        {(emp as Employee & { department?: string }).department && (
                          <div className="text-muted" style={{ fontSize: 11 }}>{(emp as Employee & { department?: string }).department}</div>
                        )}
                      </div>
                    </label>
                  ))}
                </div>
                <p className="text-muted text-sm" style={{ marginTop: 6 }}>
                  A draft review will be auto-created for each selected employee.
                </p>
              </div>

              <div className="flex gap-3 justify-between" style={{ marginTop: 20 }}>
                <Button variant="text" size="small" type="button" onClick={() => setShowCreate(false)}>Cancel</Button>
                <Button size="small" type="submit" disabled={creating}>{creating ? 'Creating…' : 'Create Cycle'}</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
