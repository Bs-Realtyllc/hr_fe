'use client';
import { useMemo, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import MaskIcon from '@/components/ui/MaskIcon';
import Button from '@/components/ui/Button/Button';
import { isAdmin } from '@/lib/permissions';
import { errorMessage } from '@/lib/api';
import { showToast } from '@/lib/toast';
import {
  FEATURED_IDS, QUICK_SEARCHES, TOPICS,
  reportsFor, searchReports, type TopicId,
} from '../catalog';
import { useStarredReports, useToggleStar } from '../api';
import ReportCard from './ReportCard';
import AskForReportModal from './AskForReportModal';
import ReportRequests from './ReportRequests';

const topicName = (id: TopicId) => TOPICS.find(t => t.id === id)?.name;

export default function ReportsHub() {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [openTopic, setOpenTopic] = useState<TopicId | null>(null);
  const [asking, setAsking] = useState(false);
  const { data: starredIds = [] } = useStarredReports();
  const toggleStar = useToggleStar();

  const visible = useMemo(() => reportsFor(user?.role), [user?.role]);
  const results = useMemo(() => searchReports(visible, query), [visible, query]);
  const featured = FEATURED_IDS
    .map(id => visible.find(r => r.id === id))
    .filter((r): r is NonNullable<typeof r> => !!r);
  const topics = TOPICS
    .map(t => ({ ...t, reports: visible.filter(r => r.topic === t.id) }))
    .filter(t => t.reports.length > 0);
  const searching = query.trim().length > 0;
  // Starred, in the order they were starred; ids of reports this role can't see are skipped.
  const starred = starredIds
    .map(id => visible.find(r => r.id === id))
    .filter((r): r is NonNullable<typeof r> => !!r);

  const starProps = (id: string) => ({
    starred: starredIds.includes(id),
    onToggleStar: () => toggleStar.mutate(
      starredIds.includes(id) ? starredIds.filter(x => x !== id) : [...starredIds, id],
      { onError: err => showToast('error', errorMessage(err, 'Could not update your starred reports.')) },
    ),
  });

  return (
    <div className="reports-hub">
      <div className="page-header">
        <div>
          <h1>Reports</h1>
          <p>Live HR analytics across payroll, attendance, people and performance</p>
        </div>
        <Button variant="secondary" size="small" onClick={() => setAsking(true)}>Ask for a report</Button>
      </div>

      <div className="card reports-search">
        <label className="reports-search-field">
          <MaskIcon src="/icons/search.svg" size={18} color="var(--color-text-muted)" />
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search reports by name or description"
            aria-label="Search reports"
          />
        </label>
        <div className="reports-quick">
          <span className="text-muted">Try:</span>
          {QUICK_SEARCHES.map(q => (
            <button key={q} type="button" className="pill" onClick={() => setQuery(q)}>{q}</button>
          ))}
        </div>
      </div>

      {searching ? (
        <section className="reports-section">
          <h2 className="reports-section-title">
            {results.length} {results.length === 1 ? 'result' : 'results'} for “{query.trim()}”
          </h2>
          {results.length ? (
            <div className="reports-grid">
              {results.map(r => <ReportCard key={r.id} {...starProps(r.id)} report={r} topicName={topicName(r.topic)} />)}
            </div>
          ) : (
            <div className="card empty-state"><p>No reports match your search.</p></div>
          )}
        </section>
      ) : (
        <>
          {starred.length > 0 && (
            <section className="reports-section">
              <h2 className="reports-section-title">Starred</h2>
              <div className="reports-grid">
                {starred.map(r => <ReportCard key={r.id} {...starProps(r.id)} report={r} topicName={topicName(r.topic)} />)}
              </div>
            </section>
          )}

          {featured.length > 0 && (
            <section className="reports-section">
              <h2 className="reports-section-title">Where most teams start</h2>
              <div className="reports-grid reports-grid-featured">
                {featured.map(r => <ReportCard key={r.id} {...starProps(r.id)} report={r} topicName={topicName(r.topic)} />)}
              </div>
            </section>
          )}

          <section className="reports-section">
            <h2 className="reports-section-title">Browse by topic</h2>
            <div className="reports-topics">
              {topics.map(t => {
                const open = openTopic === t.id;
                return (
                  <div key={t.id} className={`reports-topic ${open ? 'reports-topic-open' : ''}`}>
                    <button
                      type="button"
                      className="card reports-topic-card"
                      aria-expanded={open}
                      onClick={() => setOpenTopic(open ? null : t.id)}
                    >
                      <MaskIcon src={`/icons/${t.icon}`} size={22} color="var(--color-primary)" />
                      <span className="reports-topic-text">
                        <span className="reports-topic-name">{t.name}</span>
                        <span className="reports-topic-desc">{t.description}</span>
                      </span>
                      <span className="reports-topic-count">{t.reports.length}</span>
                      <MaskIcon src={`/icons/chevron-${open ? 'up' : 'down'}.svg`} size={16} color="var(--color-text-muted)" />
                    </button>
                    {open && (
                      <div className="reports-grid reports-topic-list">
                        {t.reports.map(r => <ReportCard key={r.id} {...starProps(r.id)} report={r} />)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <ReportRequests isAdmin={isAdmin(user)} />
        </>
      )}

      {asking && <AskForReportModal onClose={() => setAsking(false)} />}
    </div>
  );
}
