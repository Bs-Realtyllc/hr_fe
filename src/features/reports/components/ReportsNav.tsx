'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import MaskIcon from '@/components/ui/MaskIcon';
import { TOPICS, reportsFor, type ReportDef } from '../catalog';
import type { Role } from '@/types';
import { useStarred } from './useStarred';

const HUB = '/reports';

interface NavGroup {
  id: string;
  name: string;
  icon?: string;
  reports: ReportDef[];
}

/** The groups shown in the nav: Starred, then each topic's built reports. */
export function navGroups(role: Role | undefined, starredIds: readonly string[]): NavGroup[] {
  const ready = reportsFor(role).filter((r) => r.status === 'ready' && r.href);
  const starred = starredIds.map((id) => ready.find((r) => r.id === id)).filter((r): r is ReportDef => !!r);
  const topics = TOPICS.map((t) => ({ id: t.id, name: t.name, icon: t.icon, reports: ready.filter((r) => r.topic === t.id) }));
  return [{ id: 'starred', name: 'Starred', reports: starred }, ...topics].filter((g) => g.reports.length > 0);
}

/** Reports' local navigation: a side list on wide screens, a dropdown on smaller ones. */
export default function ReportsNav({ role }: { role: Role }) {
  const pathname = usePathname();
  const router = useRouter();
  const { starredIds } = useStarred();
  const groups = navGroups(role, starredIds);
  const isActive = (href: string) => pathname === href;

  return (
    <>
      <nav className="reports-nav" aria-label="Reports">
        <Link href={HUB} className={`reports-nav-link reports-nav-overview ${isActive(HUB) ? 'reports-nav-active' : ''}`}>
          <MaskIcon src="/icons/search.svg" size={16} color="currentColor" />
          All reports
        </Link>
        {groups.map((g) => (
          <div key={g.id} className="reports-nav-group">
            <div className="reports-nav-heading">
              {g.icon ? (
                <MaskIcon src={`/icons/${g.icon}`} size={14} color="currentColor" />
              ) : (
                <MaskIcon src="/icons/star.svg" size={14} color="currentColor" />
              )}
              {g.name}
            </div>
            {g.reports.map((r) => (
              <Link
                key={r.id}
                href={r.href!}
                className={`reports-nav-link ${isActive(r.href!) ? 'reports-nav-active' : ''}`}
                aria-current={isActive(r.href!) ? 'page' : undefined}
              >
                {r.name}
              </Link>
            ))}
          </div>
        ))}
      </nav>

      <label className="reports-nav-select">
        <span className="sr-only">Go to report</span>
        <select className="form-select" value={pathname} onChange={(e) => router.push(e.target.value)}>
          <option value={HUB}>All reports</option>
          {groups.map((g) => (
            <optgroup key={g.id} label={g.name}>
              {g.reports.map((r) => (
                <option key={`${g.id}-${r.id}`} value={r.href}>{r.name}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
    </>
  );
}
