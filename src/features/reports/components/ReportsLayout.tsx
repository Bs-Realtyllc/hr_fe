'use client';
import type { ReactNode } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import ReportsNav from './ReportsNav';

/**
 * Every /reports page: the reports nav beside the page for admins and leads.
 * Employees and interns open only their own report from the sidebar, so they
 * get the page alone.
 */
export default function ReportsLayout({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (user?.role !== 'admin' && user?.role !== 'lead') return <>{children}</>;

  return (
    <div className="reports-layout">
      <aside className="reports-layout-nav">
        <ReportsNav role={user.role} />
      </aside>
      <div className="reports-layout-main">{children}</div>
    </div>
  );
}
