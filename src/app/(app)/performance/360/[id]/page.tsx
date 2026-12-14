'use client';
import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { usePermissions } from '@/hooks/usePermissions';
import { api, errorMessage } from '@/lib/api';
import { showToast } from '@/lib/toast';
import PageHeader from '@/components/layout/PageHeader';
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

const CONFIDENCE_COLORS: Record<string, string> = {
  high: 'var(--color-success)',
  medium: 'var(--color-warning)',
  low: 'var(--color-error)',
};

const BIAS_ICONS: Record<string, string> = {
  recency: '⏱',
  thin_data: '📊',
  new_employee: '👤',
};

export default function Review360DetailPage() {
  const { isPrivileged } = usePermissions();
  const router = useRouter();
  const params = useParams();
  const id = params?.id as string;

  const [review, setReview] = useState<Review360 | null>(null);
  const [loading, setLoading] = useState(true);
  const [finalDraft, setFinalDraft] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api.get<Review360>('/performance-360/' + id)
      .then(r => {
        setReview(r);
        setFinalDraft(r.final_draft ?? formatDraftAsText(r.ai_draft));
      })
      .catch(() => showToast('error', 'Failed to load review'))
      .finally(() => setLoading(false));
  }, [id]);

  function formatDraftAsText(draft: AIDraft | null): string {
    if (!draft) return '';
    return [
      `Summary\n${draft.summary}`,
      `\nStrengths\n${draft.strengths.map(s => `• ${s}`).join('\n')}`,
      `\nAreas for Growth\n${draft.areas_for_growth.map(s => `• ${s}`).join('\n')}`,
      `\nNotable Patterns\n${draft.notable_patterns}`,
      `\nSuggested Goals for Next Period\n${draft.suggested_goals.map(s => `• ${s}`).join('\n')}`,
    ].join('\n');
  }

  async function handleSaveDraft() {
    if (!review) return;
    setSaving(true);
    try {
      await api.patch(`/performance-360/${review.id}/draft`, { final_draft: finalDraft });
      showToast('success', 'Draft saved');
      setReview(prev => prev ? { ...prev, status: 'editing', final_draft: finalDraft } : prev);
    } catch (err) {
      showToast('error', errorMessage(err, 'Failed to save draft'));
    } finally {
      setSaving(false);
    }
  }

  async function handleFinalise() {
    if (!review || !finalDraft.trim()) return;
    if (!confirm('Finalise this review? It will be locked and cannot be edited further.')) return;
    setSaving(true);
    try {
      await api.patch(`/performance-360/${review.id}/finalise`, { final_draft: finalDraft });
      showToast('success', 'Review finalised');
      setReview(prev => prev ? { ...prev, status: 'finalised', final_draft: finalDraft } : prev);
    } catch (err) {
      showToast('error', errorMessage(err, 'Failed to finalise'));
    } finally {
      setSaving(false);
    }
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

  if (!isPrivileged) {
    return (
      <div>
        <PageHeader title="Performance 360" discription="AI-synthesised 360° review drafts" />
        <div className="mt-6 card p-6 text-sm text-(--neutral-muted)">Only admins and leads can access this feature.</div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48 text-sm text-(--neutral-muted)">
        <span className="animate-spin inline-block w-4 h-4 border-2 border-(--color-primary) border-t-transparent rounded-full mr-2" />
        Loading review…
      </div>
    );
  }

  if (!review) {
    return (
      <div className="mt-6 card p-6 text-sm text-(--neutral-muted)">Review not found.</div>
    );
  }

  const aiChartData = review.ai_draft
    ? [
        { name: 'Strengths', value: review.ai_draft.strengths.length },
        { name: 'Growth areas', value: review.ai_draft.areas_for_growth.length },
        { name: 'Suggested goals', value: review.ai_draft.suggested_goals.length },
      ]
    : [];

  return (
    <div className="flex flex-col gap-6">
      {/* Back button */}
      <button
        onClick={() => router.back()}
        className="self-start text-sm text-(--neutral-muted) hover:text-(--neutral-dark) transition-colors flex items-center gap-1"
      >
        ← Back
      </button>

      {/* Page header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <PageHeader
            title={`${review.employee_name}'s 360 Review`}
            discription={`${review.period_start} → ${review.period_end}`}
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap mt-1">
          {statusBadge(review.status)}
          {review.ai_draft && (
            <span
              className="text-[12px] px-2 py-0.5 rounded-full border"
              style={{ color: CONFIDENCE_COLORS[review.ai_draft.data_confidence] }}
            >
              {review.ai_draft.data_confidence} confidence
            </span>
          )}
        </div>
      </div>

      {/* Bias flags */}
      {review.bias_flags && review.bias_flags.length > 0 && (
        <div className="bg-(--warning-light) border border-(--warning-normal) rounded-lg p-4 flex flex-col gap-2">
          <p className="text-[13px] font-semibold text-(--warning-dark)">Bias warnings detected</p>
          {review.bias_flags.map((f, i) => (
            <p key={i} className="text-[13px] text-(--warning-dark)">
              {BIAS_ICONS[f.type]} {f.message}
            </p>
          ))}
        </div>
      )}

      {/* AI summary bar chart */}
      {review.ai_draft && aiChartData.length > 0 && (
        <div className="card p-4">
          <h2 className="text-[14px] font-semibold mb-3">AI Draft Summary</h2>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={aiChartData} layout="vertical" margin={{ left: 16, right: 16, top: 4, bottom: 4 }}>
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => v} />
              <Bar dataKey="value" fill="var(--color-primary)" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* AI structured output cards */}
      {review.ai_draft && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="card bg-(--soft-white-normal) p-4">
            <h3 className="text-[13px] font-semibold mb-2 text-(--neutral-dark)">Summary</h3>
            <p className="text-[13px] text-(--neutral-normal)">{review.ai_draft.summary}</p>
          </div>
          <div className="card bg-(--soft-white-normal) p-4">
            <h3 className="text-[13px] font-semibold mb-2 text-(--color-success)">Strengths</h3>
            <ul className="text-[13px] text-(--neutral-normal) flex flex-col gap-1">
              {review.ai_draft.strengths.map((s, i) => <li key={i}>• {s}</li>)}
            </ul>
          </div>
          <div className="card bg-(--soft-white-normal) p-4">
            <h3 className="text-[13px] font-semibold mb-2 text-(--color-warning)">Areas for Growth</h3>
            <ul className="text-[13px] text-(--neutral-normal) flex flex-col gap-1">
              {review.ai_draft.areas_for_growth.map((s, i) => <li key={i}>• {s}</li>)}
            </ul>
          </div>
          <div className="card bg-(--soft-white-normal) p-4">
            <h3 className="text-[13px] font-semibold mb-2 text-(--neutral-dark)">Suggested Goals</h3>
            <ul className="text-[13px] text-(--neutral-normal) flex flex-col gap-1">
              {review.ai_draft.suggested_goals.map((s, i) => <li key={i}>• {s}</li>)}
            </ul>
          </div>
        </div>
      )}

      {/* Editable final draft */}
      <div className="card p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="text-[14px] font-semibold">Manager's Final Review</h3>
          <span className="text-[12px] text-(--neutral-muted)">Edit the AI draft before finalising</span>
        </div>
        <textarea
          className="form-input w-full font-mono text-[13px]"
          rows={16}
          value={finalDraft}
          onChange={e => setFinalDraft(e.target.value)}
          disabled={review.status === 'finalised'}
          placeholder="The AI draft will appear here once generated…"
        />
        {review.status !== 'finalised' && (
          <div className="flex gap-3 flex-wrap">
            <button className="btn btn-secondary" onClick={handleSaveDraft} disabled={saving}>
              {saving ? 'Saving…' : 'Save Draft'}
            </button>
            <button className="btn btn-primary" onClick={handleFinalise} disabled={saving || !finalDraft.trim()}>
              Finalise Review
            </button>
          </div>
        )}
      </div>

      {/* Footer */}
      {review.model_used && (
        <p className="text-[11px] text-(--neutral-muted)">
          Generated by {review.model_used}{review.tokens_used ? ` · ${review.tokens_used} tokens` : ''}
        </p>
      )}
    </div>
  );
}
