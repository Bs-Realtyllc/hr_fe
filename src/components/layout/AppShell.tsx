'use client';
import { usePathname, useRouter } from 'next/navigation';
import { tracksAttendance } from '@/lib/permissions';
import { useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { rememberReturnPath, SESSION_EXPIRED_LOGIN_ROUTE } from '@/lib/auth';
import Sidebar from '@/components/layout/Sidebar';
import Clock from '@/components/layout/Clock';
import ClockInPopup from '@/components/layout/ClockInPopup';
import { useAppDispatch } from '@/store/hooks';
import { setSidebarOpen } from '@/store/slices/sidebarSlice';
import { RxHamburgerMenu } from 'react-icons/rx';


/**
 * The signed-in shell, used by app/(app)/layout.tsx. Every page rendered
 * here requires a user: signed-out visitors are sent to /login.
 */
export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, sessionExpired } = useAuth();
  const dispatch = useAppDispatch();

  // Signed out on a page that needs a user: remember the page so signing in
  // brings them back to it. Not after a deliberate logout, which clears
  // `user` from the /logout page (outside this shell), so it never gets here.
  useEffect(() => {
    if (!loading && !user) {
      rememberReturnPath(window.location.pathname + window.location.search);
      router.replace(sessionExpired ? SESSION_EXPIRED_LOGIN_ROUTE : '/login');
    }
  }, [user, loading, sessionExpired, router]);

  // Route changes close the mobile drawer; harmless on desktop, where the
  // sidebar's layout doesn't depend on this flag at all.
  useEffect(() => {
    dispatch(setSidebarOpen(false));
  }, [pathname, dispatch]);

  if (loading || !user) return null;

  // Admin doesn't track their own attendance — same roles that see Tracker
  // in the sidebar are the only ones that clock in/out, so only they get
  // the global clock widget and its reminder popup. Suppressed on the
  // Tracker page itself, which already shows the full live timer — pause/
  // resume/clock-out there don't broadcast to this compact widget the way
  // clock-in does, so showing both risks two clocks disagreeing.
  const showClock = tracksAttendance(user) && !pathname.startsWith('/tracker');

  // The inbox is a full-screen, Discord-style app with its own navigation
  // (including a "Go back to Dashboard" button), so it renders without the
  // app sidebar and mobile top bar.
  if (pathname.startsWith('/inbox')) {
    return (
      <>
        {showClock && <ClockInPopup />}
        {children}
      </>
    );
  }

  return (
    <div className="app-shell">
      <Sidebar />
      {showClock && <ClockInPopup />}
      <div className="mobile-topbar">
        <button
          className="mobile-topbar-toggle"
          onClick={() => dispatch(setSidebarOpen(true))}
          aria-label="Open menu"
        >
          <RxHamburgerMenu />
        </button>
        <span className="mobile-topbar-title">HR Platform</span>
      </div>
      <main className="main-content">
        <div className="page-container">{children}</div>
      </main>
      {/* Fixed overlay, not part of any page's layout flow, so it stays
          mounted (and in sync) across every route, not just Dashboard. */}
      {showClock && (
        <div className="global-clock-overlay">
          <Clock />
        </div>
      )}
    </div>
  );
}
