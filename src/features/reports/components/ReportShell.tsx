'use client';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import Button from '@/components/ui/Button/Button';
import MaskIcon from '@/components/ui/MaskIcon';
import { REPORTS, TOPICS } from '../catalog';
import { useStarred } from './useStarred';

interface ReportShellProps {
  /** Id from the report catalog — supplies the title, description and allowed roles. */
  reportId: string;
  /** Filter controls shown above the report. */
  filters?: ReactNode;
  /** Stat cards / chart shown between the filters and the table. */
  summary?: ReactNode;
  onExport?: () => void;
  /** Adds an "Export PDF" button next to the XLSX one. */
  onExportPdf?: () => void;
  exportDisabled?: boolean;
  children: ReactNode;
}

/**
 * Frame every report page shares: back link, title, filters, export and
 * a role check. The role check only hides the page — each report's API
 * endpoint must check the role on the server as well.
 */
export default function ReportShell({ reportId, filters, summary, onExport, onExportPdf, exportDisabled, children }: ReportShellProps) {
  const { user, loading } = useAuth();
  const { isStarred, toggle } = useStarred();
  const report = REPORTS.find(r => r.id === reportId);
  const topic = TOPICS.find(t => t.id === report?.topic);
  // Employees and interns reach their self-serve report from the sidebar, not the hub.
  const fromHub = user?.role === 'admin' || user?.role === 'lead';

  if (loading) return null;
  if (!report) throw new Error(`Unknown report id "${reportId}"`);

  if (!user || !report.roles.includes(user.role)) {
    return (
      <div className="card empty-state">
        <p>You don&apos;t have access to this report.</p>
        <Link href="/reports" className="card-link">Back to Reports</Link>
      </div>
    );
  }

  return (
    <div className="report-page">
      {fromHub && (
        <Link href="/reports" className="report-back">
          <MaskIcon src="/icons/chevron-left.svg" size={14} color="currentColor" />
          Reports{topic ? ` / ${topic.name}` : ''}
        </Link>
      )}

      <div className="page-header">
        <div>
          <div className="report-title-row">
            <h1>{report.name}</h1>
            {fromHub && (
              <button
                type="button"
                className={`report-star report-star-inline ${isStarred(report.id) ? 'report-star-on' : ''}`}
                onClick={() => toggle(report.id)}
                aria-pressed={isStarred(report.id)}
                aria-label={isStarred(report.id) ? `Unstar ${report.name}` : `Star ${report.name}`}
                title={isStarred(report.id) ? 'Remove from Starred' : 'Add to Starred'}
              >
                <MaskIcon src="/icons/star.svg" size={18} color="currentColor" />
              </button>
            )}
          </div>
          <p>{report.description}</p>
        </div>
      </div>

      {(filters || onExport || onExportPdf) && (
        <div className="report-toolbar">
          <div className="report-filters">{filters}</div>
          {(onExport || onExportPdf) && (
            <div className="report-actions">
              {onExport && (
                <Button variant="secondary" size="small" onClick={onExport} disabled={exportDisabled}>
                  Export XLSX
                </Button>
              )}
              {onExportPdf && (
                <Button variant="secondary" size="small" onClick={onExportPdf} disabled={exportDisabled}>
                  Export PDF
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {summary && <div className="report-summary">{summary}</div>}

      {children}
    </div>
  );
}
