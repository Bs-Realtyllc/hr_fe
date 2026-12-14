'use client';
import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { usePermissions } from '@/hooks/usePermissions';
import { api, errorMessage } from '@/lib/api';
import { showToast } from '@/lib/toast';
import PageHeader from '@/components/layout/PageHeader';
import { employeesApi } from '@/lib/queries/employees';
import type { Employee } from '@/types';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

interface AIDraft {
  summary: string;
  strengths: string[];
  areas_for_growth: string[];
  notable_patterns: string;
  suggested_goals: string[];
  data_confidence: 'high' | 'medium' | 'low';
}

interface BiasFlag {
  type: 'recency' | 'thin_data' | 'new_employee';
  message: string;
  module?: string;
}

interface Review360 {
  id: number;
  employee_id: number;
  employee_name: string;
  designation: string | null;
  department: string | null;
  period_start: string;
  period_end: string;
  ai_draft: AIDraft | null;
  bias_flags: BiasFlag[] | null;
  final_draft: string | null;
  status: 'pending' | 'generated' | 'editing' | 'finalised';
  model_used: string | null;
  tokens_used: number | null;
  created_at: string;
}

interface PeriodMetrics {
  attendanceRate: number;
  standupRate: number;
  issuesCompleted: number;
  issuesOverdue: number;
  goalsTotal: number;
  goalsCompleted: number;
}

interface EmployeeSnapshot {
  full: PeriodMetrics;
}

export default function Performance360Page() {
  const { isPrivileged } = usePermissions();
  const router = useRouter();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [reviews, setReviews] = useState<Review360[]>([]);
  const [generating, setGenerating] = useState(false);
  const [previewSnap, setPreviewSnap] = useState<EmployeeSnapshot | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // Form state
  const [empId, setEmpId] = useState('');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    employeesApi.list().then(setEmployees).catch(() => {});
    loadReviews();
  }, []);

  // Debounced preview fetch when all 3 fields are filled
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!empId || !periodStart || !periodEnd) {
      setPreviewSnap(null);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setPreviewLoading(true);
      try {
        const snap = await api.get<EmployeeSnapshot>(
          `/performance-360/preview?employee_id=${empId}&period_start=${periodStart}&period_end=${periodEnd}`
        );
        setPreviewSnap(snap);
      } catch {
        setPreviewSnap(null);
      } finally {
        setPreviewLoading(false);
      }
    }, 600);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [empId, periodStart, periodEnd]);

  async function loadReviews() {
    try {
      const rows = await api.get<Review360[]>('/performance-360');
      setReviews(rows);
    } catch { /* non-fatal */ }
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!empId || !periodStart || !periodEnd) return;
    setGenerating(true);
    try {
      const review = await api.post<Review360>('/performance-360/generate', {
        employee_id: Number(empId),
        period_start: periodStart,
        period_end: periodEnd,
      });
      showToast('success', 'Review generated');
      setReviews(prev => [review, ...prev]);
      router.push('/performance/360/' + review.id);
    } catch (err) {
      showToast('error', errorMessage(err, 'Failed to generate review'));
    } finally {
      setGenerating(false);
    }
  }

  if (!isPrivileged) {
    return (
      <div>
        <PageHeader title="Performance 360" discription="AI-synthesised 360° review drafts" />
        <div className="mt-6 card p-6 text-sm text-(--neutral-muted)">Only admins and leads can access this feature.</div>
      </div>
    );
  }

  const statusBadge = (s: Review360['status']) => {
    const map: Record<string, string> = {
      pending: 'badge badge-warning',
      generated: 'badge badge-info',
      editing: 'badge badge-info',
      finalised: 'badge badge-success',
    };
    return <span className={map[s] ?? 'badge'}>{s}</span>;
  };

  const chartData = previewSnap
    ? [
        { name: 'Attendance %', value: previewSnap.full.attendanceRate },
        { name: 'Standup %', value: previewSnap.full.standupRate },
        { name: 'Issues done', value: previewSnap.full.issuesCompleted },
        { name: 'Issues overdue', value: previewSnap.full.issuesOverdue },
        { name: 'Goals total', value: previewSnap.full.goalsTotal },
        { name: 'Goals done', value: previewSnap.full.goalsCompleted },
      ]
    : [];

  return (
    <div>
      <PageHeader title="Performance 360" discription="AI synthesises attendance, standups, tasks, goals, meetings and more into an objective first-draft review." />

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-[340px_minmax(0,1fr)] gap-6 items-start">

        {/* ── Left panel: generate + list ── */}
        <div className="flex flex-col gap-4">

          {/* Generate form */}
          <div className="card p-5">
            <h2 className="text-[15px] font-semibold mb-4">Generate New Review</h2>
            <form onSubmit={handleGenerate} className="flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="form-label">Employee</span>
                <select className="form-select" value={empId} onChange={e => setEmpId(e.target.value)} required>
                  <option value="">Select employee…</option>
                  {employees.map(e => (
                    <option key={e.id} value={e.id}>{e.name}</option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="form-label">Period start</span>
                  <input className="form-input" type="date" value={periodStart} onChange={e => setPeriodStart(e.target.value)} required />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="form-label">Period end</span>
                  <input className="form-input" type="date" value={periodEnd} onChange={e => setPeriodEnd(e.target.value)} required />
                </label>
              </div>
              <button className="btn btn-primary w-full" type="submit" disabled={generating}>
                {generating ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                    Generating… (may take ~20s)
                  </span>
                ) : 'Generate 360 Review'}
              </button>
            </form>
          </div>

          {/* Previous reviews */}
          {reviews.length > 0 && (
            <div className="card p-4">
              <h2 className="text-[14px] font-semibold mb-3">Previous Reviews</h2>
              <div className="flex flex-col gap-2">
                {reviews.map(r => (
                  <button
                    key={r.id}
                    onClick={() => router.push('/performance/360/' + r.id)}
                    className="text-left px-3 py-2 rounded-lg transition-colors text-[13px] hover:bg-(--blue-sky-light)"
                  >
                    <div className="font-medium">{r.employee_name}</div>
                    <div className="text-(--neutral-muted) flex items-center justify-between gap-2 mt-0.5">
                      <span>{r.period_start} → {r.period_end}</span>
                      {statusBadge(r.status)}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── Right panel: preview chart ── */}
        <div className="card p-6 flex flex-col gap-4">
          {previewLoading ? (
            <div className="flex items-center justify-center h-[220px] text-sm text-(--neutral-muted)">
              <span className="animate-spin inline-block w-4 h-4 border-2 border-(--color-primary) border-t-transparent rounded-full mr-2" />
              Loading preview…
            </div>
          ) : previewSnap ? (
            <>
              <h2 className="text-[14px] font-semibold">Metrics Preview</h2>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={chartData} layout="vertical" margin={{ left: 16, right: 16, top: 4, bottom: 4 }}>
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={96} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: number) => v} />
                  <Bar dataKey="value" fill="var(--color-primary)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </>
          ) : (
            <div className="flex items-center justify-center h-[220px] text-center text-(--neutral-muted) text-[14px]">
              Select an employee and date range to preview metrics, then generate a review.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
