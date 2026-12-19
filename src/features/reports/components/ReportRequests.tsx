'use client';
import { errorMessage } from '@/lib/api';
import { showToast } from '@/lib/toast';
import {
  useReportRequests, useUpdateReportRequest,
  type ReportRequest, type ReportRequestStatus,
} from '../api';

const STATUS: Record<ReportRequestStatus, { label: string; badge: string }> = {
  open: { label: 'Open', badge: 'badge-info' },
  planned: { label: 'Planned', badge: 'badge-accent' },
  done: { label: 'Done', badge: 'badge-success' },
  declined: { label: 'Declined', badge: 'badge-neutral' },
};

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Admins: every request, with a status picker. Leads: their own requests, read-only.
 * Hidden entirely while there's nothing to show.
 */
export default function ReportRequests({ isAdmin }: { isAdmin: boolean }) {
  const { data: requests = [] } = useReportRequests();
  const update = useUpdateReportRequest();

  if (!requests.length) return null;

  const setStatus = (r: ReportRequest, status: ReportRequestStatus) =>
    update.mutate({ id: r.id, status }, {
      onError: err => showToast('error', errorMessage(err, 'Could not update the request.')),
    });

  const openCount = requests.filter(r => r.status === 'open').length;

  return (
    <section className="reports-section">
      <h2 className="reports-section-title">
        {isAdmin ? 'Report requests' : 'Your report requests'}
        {isAdmin && openCount > 0 && <span className="reports-topic-count" style={{ marginLeft: 8 }}>{openCount} open</span>}
      </h2>
      <div className="report-requests">
        {requests.map(r => (
          <div key={r.id} className="card report-request">
            <div className="report-request-main">
              <div className="report-card-name">{r.title}</div>
              <p className="report-card-desc">{r.description}</p>
              <div className="report-request-meta">
                {isAdmin && <>{r.requestedBy?.name ?? 'Former employee'} · </>}
                {fmtDate(r.createdAt)}
              </div>
            </div>
            {isAdmin ? (
              <select
                className="form-select report-select"
                aria-label={`Status of ${r.title}`}
                value={r.status}
                disabled={update.isPending}
                onChange={e => setStatus(r, e.target.value as ReportRequestStatus)}
              >
                {(Object.keys(STATUS) as ReportRequestStatus[]).map(s => (
                  <option key={s} value={s}>{STATUS[s].label}</option>
                ))}
              </select>
            ) : (
              <span className={`badge ${STATUS[r.status].badge}`}>{STATUS[r.status].label}</span>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
