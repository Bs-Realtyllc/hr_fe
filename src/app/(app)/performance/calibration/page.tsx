'use client';
import { useEffect, useState, useMemo } from 'react';
import { api } from '@/lib/api';
import { usePermissions } from '@/hooks/usePermissions';
import Button from '@/components/ui/Button/Button';
import { showToast } from '@/lib/toast';

interface CalibrationRow {
  id: number;
  employee_id: number;
  employee_name: string;
  designation: string | null;
  department: string | null;
  overall_rating: string | number | null;
  self_ratings: Record<string, number> | string | null;
  final_rating: string | number | null;
  status: string;
}

interface Cycle {
  id: number;
  name: string;
  period_label: string;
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

function num(v: string | number | null): number {
  if (v === null || v === undefined) return 0;
  return typeof v === 'string' ? parseFloat(v) : v;
}

function parseSelfRatings(v: Record<string, number> | string | null): Record<string, number> | null {
  if (!v) return null;
  if (typeof v === 'object') return v;
  try {
    const parsed = JSON.parse(v);
    return typeof parsed === 'object' && parsed ? parsed : null;
  } catch { return null; }
}

function selfAvg(self_ratings: Record<string, number> | string | null): number | null {
  const parsed = parseSelfRatings(self_ratings);
  if (!parsed) return null;
  const vals = Object.values(parsed);
  if (!vals.length) return null;
  return Number((vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(1));
}

function ratingColor(v: number | null): string {
  if (v === null || v === 0 || isNaN(v)) return 'transparent';
  if (v < 2.5) return '#fee2e2';
  if (v <= 3.5) return '#fef9c3';
  return '#dcfce7';
}

function escapeCSV(val: string | number | null): string {
  if (val === null || val === undefined) return '';
  const s = String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function initials(name: string) {
  return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
}

export default function CalibrationPage() {
  const { isPrivileged } = usePermissions();

  const [rows, setRows] = useState<CalibrationRow[]>([]);
  const [cycles, setCycles] = useState<Cycle[]>([]);
  const [loading, setLoading] = useState(true);
  const [cycleFilter, setCycleFilter] = useState('');

  const [editFinal, setEditFinal] = useState<Record<number, string>>({});
  const [savingFinal, setSavingFinal] = useState<Record<number, boolean>>({});

  const loadCalibration = (cid: string) => {
    setLoading(true);
    const q = cid ? `?cycle_id=${cid}` : '';
    api.get<CalibrationRow[]>(`/performance/calibration${q}`)
      .then(setRows)
      .catch(() => showToast('error', 'Failed to load calibration data'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!isPrivileged) return;
    api.get<Cycle[]>('/performance/cycles').then(setCycles).catch(() => { });
    loadCalibration('');
  }, [isPrivileged]);

  function handleCycleChange(cid: string) {
    setCycleFilter(cid);
    loadCalibration(cid);
  }

  function startEditFinal(row: CalibrationRow) {
    setEditFinal(prev => ({
      ...prev,
      [row.id]: row.final_rating !== null ? String(num(row.final_rating)) : '',
    }));
  }

  async function saveFinalRating(row: CalibrationRow) {
    const val = editFinal[row.id];
    if (val === undefined) return;
    const parsed = parseFloat(val);
    if (isNaN(parsed) || parsed < 0 || parsed > 5) {
      showToast('error', 'Rating must be between 0 and 5');
      return;
    }
    setSavingFinal(prev => ({ ...prev, [row.id]: true }));
    try {
      await api.put(`/performance/${row.id}/final-rating`, { final_rating: parsed });
      setRows(prev => prev.map(r => r.id === row.id ? { ...r, final_rating: parsed } : r));
      setEditFinal(prev => { const n = { ...prev }; delete n[row.id]; return n; });
      showToast('success', 'Final rating saved');
    } catch {
      showToast('error', 'Failed to save final rating');
    } finally {
      setSavingFinal(prev => ({ ...prev, [row.id]: false }));
    }
  }

  const stats = useMemo(() => {
    const withManager = rows.filter(r => r.overall_rating !== null);
    const withFinal = rows.filter(r => r.final_rating !== null);
    const withSelf = rows.filter(r => selfAvg(r.self_ratings) !== null);
    return {
      avgManager: withManager.length
        ? Number((withManager.reduce((s, r) => s + num(r.overall_rating), 0) / withManager.length).toFixed(2))
        : null,
      avgFinal: withFinal.length
        ? Number((withFinal.reduce((s, r) => s + num(r.final_rating), 0) / withFinal.length).toFixed(2))
        : null,
      avgSelf: withSelf.length
        ? Number((withSelf.reduce((s, r) => s + (selfAvg(r.self_ratings) ?? 0), 0) / withSelf.length).toFixed(2))
        : null,
      total: rows.length,
    };
  }, [rows]);

  // Distribution counts
  const distribution = useMemo(() => {
    const ratingSource = rows.map(r => {
      if (r.final_rating !== null) return num(r.final_rating);
      if (r.overall_rating !== null) return num(r.overall_rating);
      return null;
    }).filter(v => v !== null) as number[];
    return {
      low: ratingSource.filter(v => v < 2.5).length,
      mid: ratingSource.filter(v => v >= 2.5 && v <= 3.5).length,
      high: ratingSource.filter(v => v > 3.5).length,
      total: ratingSource.length,
    };
  }, [rows]);

  function exportCSV() {
    const headers = ['Employee', 'Department', 'Designation', 'Self Avg', 'Manager Rating', 'Final Rating', 'Status'];
    const dataRows = rows.map(r => [
      escapeCSV(r.employee_name),
      escapeCSV(r.department),
      escapeCSV(r.designation),
      escapeCSV(selfAvg(r.self_ratings)),
      escapeCSV(r.overall_rating !== null ? num(r.overall_rating).toFixed(1) : null),
      escapeCSV(r.final_rating !== null ? num(r.final_rating).toFixed(1) : null),
      escapeCSV(STATUS_LABEL[r.status] || r.status),
    ]);
    const csv = [headers.join(','), ...dataRows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `calibration${cycleFilter ? `_cycle_${cycleFilter}` : ''}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!isPrivileged) {
    return (
      <div>
        <div className="page-header">
          <div>
            <h1>Calibration</h1>
            <p className="text-muted">Normalize final ratings across the team before publishing results</p>
          </div>
        </div>
        <div className="empty-state card">
          <span className="icon-mask empty-state-icon" style={{ WebkitMaskImage: 'url(/icons/sliders.svg)', maskImage: 'url(/icons/sliders.svg)' }} />
          <p>Access restricted — calibration is only available to managers and admins.</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="page-header">
        <div className="flex justify-between items-center" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1>Calibration</h1>
            <p className="text-muted">Normalize final ratings across the team before publishing results</p>
          </div>
          <Button variant="text" size="small" onClick={exportCSV}
            leftIcon={<span className="icon-mask" style={{ height: 14, width: 14, WebkitMaskImage: 'url(/icons/bar-chart-2.svg)', maskImage: 'url(/icons/bar-chart-2.svg)' }} />}>
            Export CSV
          </Button>
        </div>
      </div>

      {/* Controls bar */}
      <div className="flex items-center gap-3 mb-5" style={{ flexWrap: 'wrap' }}>
        <div className="select-compact-wrap">
          <select className="select-compact" value={cycleFilter} onChange={e => handleCycleChange(e.target.value)}>
            <option value="">All cycles</option>
            {cycles.map(c => <option key={c.id} value={c.id}>{c.name} ({c.period_label})</option>)}
          </select>
          <span className="icon-mask" style={{ WebkitMaskImage: 'url(/icons/chevron-down.svg)', maskImage: 'url(/icons/chevron-down.svg)' }} />
        </div>
        {cycleFilter && (
          <Button variant="text" size="small" onClick={() => handleCycleChange('')}>Clear filter</Button>
        )}
        {!loading && (
          <span className="text-muted text-sm">{rows.length} review{rows.length !== 1 ? 's' : ''}</span>
        )}
      </div>

      {/* Stats cards */}
      {rows.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 12, marginBottom: 16 }}>
          {[
            { label: 'Avg Self Rating', value: stats.avgSelf, icon: 'star.svg', color: 'var(--color-accent)' },
            { label: 'Avg Manager Rating', value: stats.avgManager, icon: 'bar-chart-2.svg', color: 'var(--color-primary)' },
            { label: 'Avg Final Rating', value: stats.avgFinal, icon: 'check-circle.svg', color: 'var(--color-success)' },
          ].map(s => (
            <div key={s.label} className="card" style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
              <span className="icon-mask" style={{ width: 26, height: 26, flexShrink: 0, background: s.color, WebkitMaskImage: `url(/icons/${s.icon})`, maskImage: `url(/icons/${s.icon})`, WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat' }} />
              <div>
                <div style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.1 }}>{s.value !== null ? s.value : '—'}</div>
                <div className="text-muted text-sm">{s.label}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Distribution bar */}
      {distribution.total > 0 && (
        <div className="card mb-5" style={{ padding: '14px 16px' }}>
          <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--color-text-muted)', marginBottom: 10 }}>Rating Distribution</div>
          <div style={{ display: 'flex', borderRadius: 6, overflow: 'hidden', height: 24, marginBottom: 10 }}>
            {distribution.low > 0 && (
              <div style={{ flex: distribution.low, background: '#fca5a5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#7f1d1d' }}>{distribution.low}</span>
              </div>
            )}
            {distribution.mid > 0 && (
              <div style={{ flex: distribution.mid, background: '#fde68a', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#78350f' }}>{distribution.mid}</span>
              </div>
            )}
            {distribution.high > 0 && (
              <div style={{ flex: distribution.high, background: '#86efac', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#14532d' }}>{distribution.high}</span>
              </div>
            )}
          </div>
          <div className="flex gap-4 text-sm text-muted" style={{ flexWrap: 'wrap' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 10, height: 10, background: '#fca5a5', borderRadius: 2 }} />
              Needs Improvement (&lt;2.5) — {distribution.low}
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 10, height: 10, background: '#fde68a', borderRadius: 2 }} />
              Meets Expectations (2.5–3.5) — {distribution.mid}
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 10, height: 10, background: '#86efac', borderRadius: 2 }} />
              Exceeds Expectations (&gt;3.5) — {distribution.high}
            </span>
          </div>
        </div>
      )}

      {/* Calibration table */}
      {loading ? (
        <div className="card empty-state"><p>Loading calibration data…</p></div>
      ) : rows.length === 0 ? (
        <div className="empty-state card">
          <span className="icon-mask empty-state-icon" style={{ WebkitMaskImage: 'url(/icons/sliders.svg)', maskImage: 'url(/icons/sliders.svg)' }} />
          <p>No reviews found{cycleFilter ? ' for the selected cycle' : ''}. {cycleFilter ? '' : 'Submitted reviews will appear here for calibration.'}</p>
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead style={{ position: 'sticky', top: 0, zIndex: 1 }}>
                <tr style={{ background: 'var(--color-surface-2)', borderBottom: '1px solid var(--color-border)' }}>
                  <th style={{ padding: '10px 16px', textAlign: 'left', fontWeight: 600, width: 36 }}>#</th>
                  <th style={{ padding: '10px 16px', textAlign: 'left', fontWeight: 600 }}>Employee</th>
                  <th style={{ padding: '10px 16px', textAlign: 'left', fontWeight: 600 }}>Dept</th>
                  <th style={{ padding: '10px 16px', textAlign: 'center', fontWeight: 600, whiteSpace: 'nowrap' }}>Self Avg</th>
                  <th style={{ padding: '10px 16px', textAlign: 'center', fontWeight: 600, whiteSpace: 'nowrap' }}>Manager Rating</th>
                  <th style={{ padding: '10px 16px', textAlign: 'center', fontWeight: 600, whiteSpace: 'nowrap' }}>Final Rating</th>
                  <th style={{ padding: '10px 16px', textAlign: 'left', fontWeight: 600 }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, idx) => {
                  const finalDisplay = r.id in editFinal
                    ? (editFinal[r.id] !== '' ? parseFloat(editFinal[r.id]) : null)
                    : (r.final_rating !== null ? num(r.final_rating) : null);
                  const managerVal = r.overall_rating !== null ? num(r.overall_rating) : null;
                  const bg = ratingColor(finalDisplay ?? managerVal);
                  const selfA = selfAvg(r.self_ratings);
                  const isEditing = r.id in editFinal;
                  const isLast = idx === rows.length - 1;

                  return (
                    <tr key={r.id} style={{ borderBottom: isLast ? 'none' : '1px solid var(--color-border)' }}>
                      <td style={{ padding: '10px 16px', color: 'var(--color-text-muted)', fontWeight: 500 }}>{idx + 1}</td>
                      <td style={{ padding: '10px 16px' }}>
                        <div className="flex items-center gap-2">
                          <div className="avatar" style={{ width: 28, height: 28, fontSize: 11, flexShrink: 0 }}>{initials(r.employee_name)}</div>
                          <div>
                            <div style={{ fontWeight: 600 }}>{r.employee_name}</div>
                            {r.designation && <div className="text-muted text-sm">{r.designation}</div>}
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '10px 16px', color: 'var(--color-text-muted)' }}>{r.department || '—'}</td>
                      <td style={{ padding: '10px 16px', textAlign: 'center' }}>
                        {selfA !== null ? (
                          <span style={{ fontWeight: 600 }}>{selfA.toFixed(1)}</span>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td style={{ padding: '10px 16px', textAlign: 'center' }}>
                        {managerVal !== null ? (
                          <span style={{ fontWeight: 600 }}>{managerVal.toFixed(1)}</span>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td style={{ padding: '10px 16px', textAlign: 'center', background: bg, transition: 'background 0.2s' }}>
                        {isEditing ? (
                          <input
                            type="number"
                            min={0}
                            max={5}
                            step={0.1}
                            value={editFinal[r.id]}
                            onChange={e => setEditFinal(prev => ({ ...prev, [r.id]: e.target.value }))}
                            onBlur={() => saveFinalRating(r)}
                            onKeyDown={ev => {
                              if (ev.key === 'Enter') saveFinalRating(r);
                              if (ev.key === 'Escape') setEditFinal(prev => { const n = { ...prev }; delete n[r.id]; return n; });
                            }}
                            style={{ width: 64, textAlign: 'center', border: '1px solid var(--color-border)', borderRadius: 4, padding: '3px 6px', fontSize: 13, background: 'var(--color-surface)' }}
                            autoFocus
                            disabled={savingFinal[r.id]}
                          />
                        ) : (
                          <span
                            onClick={() => startEditFinal(r)}
                            title="Click to edit final rating"
                            style={{
                              fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4,
                              minWidth: 44, padding: '3px 8px', borderRadius: 4,
                              border: '1px dashed var(--color-border)',
                            }}>
                            {r.final_rating !== null
                              ? num(r.final_rating).toFixed(1)
                              : <span style={{ color: 'var(--color-text-muted)', fontWeight: 400, fontSize: 11 }}>set</span>}
                            <span className="icon-mask" style={{ width: 10, height: 10, WebkitMaskImage: 'url(/icons/edit.svg)', maskImage: 'url(/icons/edit.svg)', WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', background: 'var(--color-text-muted)', opacity: 0.6 }} />
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '10px 16px' }}>
                        <span className={`badge ${STATUS_BADGE[r.status] || 'badge-neutral'}`}>
                          {STATUS_LABEL[r.status] || r.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Legend + hint */}
          <div className="flex items-center gap-4 text-sm text-muted" style={{ padding: '10px 16px', borderTop: '1px solid var(--color-border)', flexWrap: 'wrap', justifyContent: 'space-between' }}>
            <div className="flex gap-4" style={{ flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 600 }}>Row color by final (or manager) rating:</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 12, height: 12, background: '#fee2e2', borderRadius: 2, display: 'inline-block' }} /> Below 2.5
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 12, height: 12, background: '#fef9c3', borderRadius: 2, display: 'inline-block' }} /> 2.5–3.5
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 12, height: 12, background: '#dcfce7', borderRadius: 2, display: 'inline-block' }} /> Above 3.5
              </span>
            </div>
            <span style={{ fontSize: 11 }}>Click final rating cell to edit · Enter or blur to save · Esc to cancel</span>
          </div>
        </div>
      )}
    </div>
  );
}
