'use client';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import Button from '@/components/ui/Button/Button';
import MaskIcon from '@/components/ui/MaskIcon';
import { REPORTS, TOPICS } from '../catalog';

interface ReportShellProps {
  /** Id from the report catalog — supplies the title, description and allowed roles. */
  reportId: string;
  /** Filter controls shown above the report. */
  filters?: ReactNode;
  /** Stat cards / chart shown between the filters and the table. */
  summary?: ReactNode;
  onExport?: () => void;
  exportDisabled?: boolean;
  children: ReactNode;
}

/**
 * Frame every report page shares: back link, title, filters, export and
 * a role check. The role check only hides the page — each report's API
 * endpoint must check the role on the server as well.
 */
export default function ReportShell({ reportId, filters, summary, onExport, exportDisabled, children }: ReportShellProps) {
  const { user, loading } = useAuth();
  const report = REPORTS.find(r => r.id === reportId);
  const topic = TOPICS.find(t => t.id === report?.topic);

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
      <Link href="/reports" className="report-back">
        <MaskIcon src="/icons/chevron-left.svg" size={14} color="currentColor" />
        Reports{topic ? ` / ${topic.name}` : ''}
      </Link>

      <div className="page-header">
        <div>
          <h1>{report.name}</h1>
          <p>{report.description}</p>
        </div>
      </div>

      {(filters || onExport) && (
        <div className="report-toolbar">
          <div className="report-filters">{filters}</div>
          {onExport && (
            <Button variant="secondary" size="small" onClick={onExport} disabled={exportDisabled}>
              Export XLSX
            </Button>
          )}
        </div>
      )}

      {summary && <div className="report-summary">{summary}</div>}

      {children}
    </div>
  );
}
