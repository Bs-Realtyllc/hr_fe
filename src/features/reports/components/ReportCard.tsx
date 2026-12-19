import Link from 'next/link';
import MaskIcon from '@/components/ui/MaskIcon';
import type { ReportDef } from '../catalog';

function StatusBadge({ report }: { report: ReportDef }) {
  if (report.status === 'ready') return null;
  if (report.status === 'waiting') {
    return <span className="badge badge-warning" title={`Needs ${report.waitingOn}`}>Waits on {report.waitingOn}</span>;
  }
  return <span className="badge badge-neutral">Coming soon</span>;
}

interface ReportCardProps {
  report: ReportDef;
  topicName?: string;
  starred?: boolean;
  /** Shows the star button when given. */
  onToggleStar?: () => void;
}

/** One report — a link when it's built, a disabled card otherwise. */
export default function ReportCard({ report, topicName, starred, onToggleStar }: ReportCardProps) {
  const body = (
    <>
      <div className="report-card-head">
        <span className="report-card-name">{report.name}</span>
        <StatusBadge report={report} />
      </div>
      <p className="report-card-desc">{report.description}</p>
      {topicName && <span className="report-card-topic">{topicName}</span>}
    </>
  );

  const card = report.status === 'ready' && report.href
    ? <Link href={report.href} className="report-card">{body}</Link>
    : <div className="report-card report-card-disabled" aria-disabled="true">{body}</div>;

  if (!onToggleStar) return card;

  // The star sits beside the card, not inside it — a button inside a link isn't valid HTML.
  return (
    <div className="report-card-wrap">
      {card}
      <button
        type="button"
        className={`report-star ${starred ? 'report-star-on' : ''}`}
        onClick={onToggleStar}
        aria-pressed={starred}
        aria-label={starred ? `Unstar ${report.name}` : `Star ${report.name}`}
        title={starred ? 'Remove from Starred' : 'Add to Starred'}
      >
        <MaskIcon src="/icons/star.svg" size={16} color="currentColor" />
      </button>
    </div>
  );
}
