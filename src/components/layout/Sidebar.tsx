'use client';
import Link from 'next/link';
import { LEARNING_URL } from '@/config/env';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
//redux
import { useAppSelector, useAppDispatch } from '@/store/hooks';
import { BSRealtyAvatar } from '@bsrealtyllc/design-system';
import { setSidebarOpen } from '@/store/slices/sidebarSlice'
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';

import { canAccessRoute } from '@/lib/permissions';
import type { Role } from '@/types';

interface NavItem {
  href: string;
  label: string;
  icon: string;
  external?: boolean;
  // Which roles see this item in the menu. Route access itself is still
  // enforced by ROUTE_ROLES (canAccessRoute); this only picks the menu
  // layout per role (e.g. /active is "Attendance" for employees).
  roles?: Role[];
}


// Groups are by task; each role sees only the links it may open, and empty groups are hidden.
const allNav: { section: string; items: NavItem[] }[] = [
  // ── Overview ────────────────────────────────────────────
  {
    section: 'Overview',
    items: [
      { href: '/', label: 'Dashboard', icon: 'dashboard.svg' },
      { href: '/inbox', label: 'Inbox', icon: 'inbox.svg' },
    ],
  },

  // ── People (admin / lead) ────────────────────────────────
  {
    section: 'People',
    items: [
      { href: '/employees',          label: 'Team Directory',     icon: 'user-02.svg',           roles: ['admin', 'lead'] as Role[] },
      { href: '/org-chart',          label: 'Org Chart',          icon: 'users.svg',             roles: ['admin', 'lead'] as Role[] },
      { href: '/active',             label: 'Active Employees',   icon: 'shield.svg',            roles: ['admin', 'lead'] as Role[] },
      { href: '/onboarding',         label: 'Onboarding',         icon: 'user-plus-02.svg',      roles: ['admin', 'lead'] as Role[] },
      { href: '/onboard-form-layout',label: 'Form Layout',        icon: 'edit.svg',              roles: ['admin', 'lead'] as Role[] },
    ],
  },

  // ── Attendance & Leave (admin / lead) ────────────────────
  {
    section: 'Attendance & Leave',
    items: [
      { href: '/tracker', label: 'Time Tracker',    icon: 'clock.svg',          roles: ['lead'] as Role[] },
      { href: '/leaves',  label: 'Leave Requests',  icon: 'calendar.svg',       roles: ['admin', 'lead'] as Role[] },
      { href: '/overtime',label: 'Overtime',         icon: 'clock-01.svg',       roles: ['admin', 'lead'] as Role[] },
    ],
  },

  // ── Finance (admin) ──────────────────────────────────────
  {
    section: 'Time & Leave',
    items: [
      { href: '/payroll', label: 'Payroll & Taxes', icon: 'dollar.svg', roles: ['admin'] as Role[] },
    ],
  },

  // ── Work (admin / lead) ──────────────────────────────────
  // Execution-focused: things the team *does* day-to-day.
  {
    section: 'Work',
    items: [
      { href: '/projects',  label: 'Projects',         icon: 'briefcase-02.svg',      roles: ['admin', 'lead'] as Role[] },
      { href: '/my-issues', label: 'Issues',            icon: 'list-checks.svg',       roles: ['admin', 'lead'] as Role[] },
      { href: '/goals',     label: 'Goals & OKRs',      icon: 'si_target-line.svg',    roles: ['admin', 'lead'] as Role[] },
      { href: '/standups',  label: 'Standups',          icon: 'message-square-01.svg', roles: ['admin', 'lead'] as Role[] },
      { href: '/calendar',  label: 'Calendar',          icon: 'calendar.svg',          roles: ['admin', 'lead'] as Role[] },
      { href: '/servers',   label: 'Services & Access', icon: 'server-01.svg',         roles: ['admin', 'lead'] as Role[] },
    ],
  },

  // ── Growth (admin / lead) ────────────────────────────────
  // People-development: who team members are becoming, not what they do.
  {
    section: 'Growth',
    items: [
      { href: '/performance',              label: 'Performance Reviews', icon: 'trend-up.svg',    roles: ['admin', 'lead'] as Role[] },
      { href: '/performance/cycles',       label: 'Review Cycles',       icon: 'repeat.svg',      roles: ['admin', 'lead'] as Role[] },
      { href: '/performance/calibration',  label: 'Calibration',         icon: 'sliders.svg',     roles: ['admin', 'lead'] as Role[] },
      { href: '/feedback',                 label: 'Feedback',            icon: 'message-circle-02.svg', roles: ['admin', 'lead'] as Role[] },
      { href: LEARNING_URL,                label: 'Learning',            icon: 'book-open.svg',   roles: ['admin', 'lead'] as Role[], external: true },
    ],
  },

  // ── Documents & Culture (admin / lead) ───────────────────
  {
    section: 'Resources',
    items: [
      { href: '/documents', label: 'Documents',          icon: 'document.svg',      roles: ['admin', 'lead'] as Role[] },
      { href: '/resources', label: 'Resources',          icon: 'book-open.svg',     roles: ['admin', 'lead'] as Role[] },
      { href: '/culture',   label: 'Events & Milestones',icon: 'calendar-check.svg',roles: ['admin', 'lead'] as Role[] },
    ],
  },

  // ── Reports (admin / lead) ───────────────────────────────
  {
    section: 'Pay',
    items: [
      { href: '/payroll',      label: 'Payroll & Taxes', icon: 'dollar.svg', roles: ['admin'] as Role[] },
      { href: '/payroll/runs', label: 'Pay Runs',        icon: 'dollar.svg', roles: ['admin', 'lead'] as Role[] },
      { href: '/payroll',      label: 'My Pay',          icon: 'dollar.svg', roles: ['employee', 'intern'] as Role[] },
      { href: '/payroll/slips',label: 'Payslips',        icon: 'dollar.svg', roles: ['employee', 'intern'] as Role[] },
    ],
  },
  {
    section: 'Reports',
    items: [
      { href: '/reports',           label: 'Monthly Reports',  icon: 'chart-down.svg',   roles: ['admin', 'lead'] as Role[] },
      { href: '/weekly-reports',    label: 'Weekly Reports',   icon: 'chart-up.svg',     roles: ['admin', 'lead'] as Role[] },
      { href: '/leave-report',      label: 'Leave Report',     icon: 'clipboard.svg',    roles: ['admin'] as Role[] },
      { href: '/financial-report',  label: 'Financial Report', icon: 'pie-chart-01.svg', roles: ['admin'] as Role[] },
    ],
  },

  // ════════════════════════════════════════════════════════
  // Employee / Intern view — entirely separate sections so
  // their sidebar feels tailored, not a filtered-down admin view.
  // ════════════════════════════════════════════════════════

  // ── My Work (employee / intern) ──────────────────────────
  {
    section: 'My Work',
    items: [
      { href: '/projects',  label: 'Projects',      icon: 'briefcase-02.svg',      roles: ['employee', 'intern'] as Role[] },
      { href: '/my-issues', label: 'My Issues',     icon: 'list-checks.svg',       roles: ['employee', 'intern'] as Role[] },
      { href: '/goals',     label: 'My Goals',      icon: 'si_target-line.svg',    roles: ['employee', 'intern'] as Role[] },
      { href: '/standups',  label: 'Standups',      icon: 'message-square-01.svg', roles: ['employee', 'intern'] as Role[] },
      { href: '/calendar',  label: 'Calendar',      icon: 'calendar.svg',          roles: ['employee', 'intern'] as Role[] },
    ],
  },

  // ── Attendance (employee / intern) ───────────────────────
  {
    section: 'Attendance',
    items: [
      { href: '/active',   label: 'Attendance',        icon: 'calendar-check-02.svg', roles: ['employee', 'intern'] as Role[] },
      { href: '/leaves',   label: 'Leave Request',     icon: 'calendar.svg',          roles: ['employee', 'intern'] as Role[] },
      { href: '/overtime', label: 'Overtime Request',  icon: 'clock-01.svg',          roles: ['employee', 'intern'] as Role[] },
    ],
  },

  // ── My Pay (employee / intern) ───────────────────────────
  {
    section: 'My Pay',
    items: [
      { href: '/payroll', label: 'My Payslips', icon: 'dollar.svg', roles: ['employee', 'intern'] as Role[] },
    ],
  },

  // ── Growth (employee / intern) ───────────────────────────
  // Personal development: reviews they receive and feedback they give.
  {
    section: 'My Growth',
    items: [
      { href: '/performance', label: 'My Reviews',  icon: 'trend-up.svg',          roles: ['employee', 'intern'] as Role[] },
      { href: '/feedback',    label: 'Feedback',    icon: 'message-circle-02.svg', roles: ['employee', 'intern'] as Role[] },
    ],
  },

  // ── Company (employee / intern) ──────────────────────────
  {
    section: 'Company',
    items: [
      { href: '/resources', label: 'Resources',          icon: 'book-open.svg',     roles: ['employee', 'intern'] as Role[] },
      { href: '/culture',   label: 'Events & Milestones',icon: 'calendar-check.svg',roles: ['employee', 'intern'] as Role[] },
    ],
  },
];

function initials(name: string) {
  return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
}

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const isOpen = useAppSelector((state) => state.sidebar.isOpen);
  const dispatch = useAppDispatch();

  const [showProfileToogle, setShowProfileToogle] = useState(false);

  const profileMenuRef = useRef<HTMLDivElement>(null);

  // For profile menu
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setShowProfileToogle(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);


  const nav = allNav
    .map(group => ({
      ...group,
      // External links (Learning) are open to every role; internal ones follow ROUTE_ROLES.
      items: group.items.filter(item =>
        item.href &&
        (!item.roles || (!!user && item.roles.includes(user.role))) &&
        (item.external || canAccessRoute(user, item.href))),
    }))
    .filter(group => group.items.length > 0);

  // function handleLogout() {
  //   logout();
  //   router.replace('/login');
  // }

  // No-op on desktop (the sidebar isn't off-canvas there); closes the mobile drawer.
  function closeMobileSidebar() {
    dispatch(setSidebarOpen(false));
  }

  // Profile picture
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);

  useEffect(() => {
    api.get<{ profile_picture: string | null }>('/profile')
      .then(({ profile_picture }) => {
        if (profile_picture) {
          const backend = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:6002/api')
            .replace('/api', '');
          setPhotoUrl(`${backend}/uploads/profile/photo/${encodeURIComponent(profile_picture)}`);
        }
      })
      .catch(() => { });
  }, []);

  return (
    <>
      <div
        className={`sidebar-backdrop ${isOpen ? 'sidebar-open' : ''}`}
        onClick={closeMobileSidebar}
        aria-hidden="true"
      />
      <aside className={`sidebar ${isOpen ? 'sidebar-open' : ''}`}>
        <div className='sidebar-wrapper'>
          <div className="sidebar-contant">

            <div className='py-5 '>
              <img height={'20px'} width={'111px'} src="/logos/gitgi-hr-logo.svg" alt="" />
            </div>

            <nav className=" sidebar-nav overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
              {nav.map(group => (
                <div className='sidebar-section' key={group.section}>
                  <div className="sidebar-section-label">{group.section}</div>
                  {group.items.map(item => {
                    const iconStyle = {
                      WebkitMaskImage: `url(/icons/${item.icon})`,
                      maskImage: `url(/icons/${item.icon})`,
                    };
                    return item.external ? (
                      <a
                        key={item.href}
                        href={item.href}
                        target="_blank"
                        rel="noreferrer"
                        className="sidebar-link"
                        onClick={closeMobileSidebar}
                      >
                        <span className="icon" style={iconStyle} />
                        {item.label}
                        <span className="sidebar-link-external">↗</span>
                      </a>
                    ) : (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`sidebar-link ${pathname === item.href ? 'active' : ''}`}
                        onClick={closeMobileSidebar}
                      >
                        <span className="icon" style={iconStyle} />
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              ))}
            </nav>
          </div>
        </div>

        <div className="relative py-3 px-6 border-t border-(--gray-light-hover)" ref={profileMenuRef}>
          <div
            className={`sidebar-profile cursor-pointer overflow-visible ${showProfileToogle
              ? 'bg-(--blue-sky-light)'
              : 'hover:bg-(--blue-sky-light)'
              }`}
            onClick={() => setShowProfileToogle(prev => !prev)}
          >

            <BSRealtyAvatar size='md' src={photoUrl || undefined} name={user ? initials(user.name) : '?'} />
            <div className="flex flex-col min-w-0 w-full">
              <div className='flex  items-center justify-between'>
                <span className="text-[14px] font-medium leading-5 text-(--neutral-normal) truncate">{user?.name ?? ''}</span>
                <span
                  className="border inline-block h-4 w-4 bg-(--neutral-dark)"
                  style={{
                    WebkitMaskImage: 'url(/icons/chevron-right.svg)',
                    maskImage: 'url(/icons/chevron-right.svg)',
                    WebkitMaskRepeat: 'no-repeat',
                    maskRepeat: 'no-repeat',
                    WebkitMaskPosition: 'center',
                    maskPosition: 'center',
                    WebkitMaskSize: 'contain',
                    maskSize: 'contain',
                  }}
                />
              </div>
              <span className="text-[12px] font-normal text-(--gray-normal-active) truncate">{user?.email ?? ''}</span>
            </div>


          </div>
          {
            showProfileToogle && (
              <>
                <div className=" w-[230px] absolute flex flex-col justify-end py-3 px-2 rounded-lg gap-2 left-4 bottom-24  bg-(--soft-white-light) shadow-(--shadow-sm) z-50 overflow-hidden " >
                  <div className={`flex items-center p-2 gap-2 cursor-pointer rounded-lg  $
                  ? 'bg-(--blue-sky-light)'
                  : 'hover:bg-(--blue-sky-light)'
                  }`}
                  >
                    <BSRealtyAvatar src={photoUrl || undefined} size='sm' name={user ? initials(user.name) : '?'} />

                    <div className="flex min-w-0 flex-col">
                      <span className="text-[14px] font-medium leading-5 text-(--neutral-normal) truncate">{user?.name ?? ''}</span>
                      <span className="sidebar-profile-email truncate">{user?.email ?? ''}</span>
                    </div>
                    <span
                      className="inline-block h-4 w-4 bg-(--neutral-dark)"
                      style={{
                        WebkitMaskImage: 'url(/icons/chevron-right.svg)',
                        maskImage: 'url(/icons/chevron-right.svg)',
                        WebkitMaskRepeat: 'no-repeat',
                        maskRepeat: 'no-repeat',
                        WebkitMaskPosition: 'center',
                        maskPosition: 'center',
                        WebkitMaskSize: 'contain',
                        maskSize: 'contain',
                      }}
                    />
                  </div>
                  {/* divider */}
                  <div className='border-b w-[90%] mx-auto border-(--soft-white-normal-active)'></div>

                  <div className="flex flex-col gap-2">
                    <div className={`flex items-center py-2 px-3 gap-1 rounded-lg text-[14px] font-medium text-(--neutral-normal) cursor-pointer ${pathname === '/profile'
                      ? 'bg-(--blue-sky-light)'
                      : 'hover:bg-(--blue-sky-light)'
                      }`}
                      onClick={() => {
                        setShowProfileToogle(false);
                        router.push('/profile');
                      }} title="Profile">
                      <span
                        className="inline-block h-[18px] w-[18px] bg-(--neutral-dark)"
                        style={{
                          WebkitMaskImage: 'url(/icons/user.svg)',
                          maskImage: 'url(/icons/user.svg)',
                          WebkitMaskRepeat: 'no-repeat',
                          maskRepeat: 'no-repeat',
                          WebkitMaskPosition: 'center',
                          maskPosition: 'center',
                          WebkitMaskSize: 'contain',
                          maskSize: 'contain',
                        }}
                      />
                      <span>Profile</span>
                    </div>
                    {canAccessRoute(user, '/settings') && (
                    <div className={`flex items-center py-2 px-3 gap-1 rounded-lg text-[14px] font-medium text-(--neutral-normal) cursor-pointer ${pathname === '/settings'
                      ? 'bg-(--blue-sky-light)'
                      : 'hover:bg-(--blue-sky-light)'
                      }`}
                      onClick={() => {
                        setShowProfileToogle(false);
                        router.push('/settings');
                      }} title="Settings">
                      <span
                        className="inline-block h-[18px] w-[18px] bg-(--neutral-dark)"
                        style={{
                          WebkitMaskImage: 'url(/icons/settings.svg)',
                          maskImage: 'url(/icons/settings.svg)',
                          WebkitMaskRepeat: 'no-repeat',
                          maskRepeat: 'no-repeat',
                          WebkitMaskPosition: 'center',
                          maskPosition: 'center',
                          WebkitMaskSize: 'contain',
                          maskSize: 'contain',
                        }}
                      />
                      <span>Setting</span>
                    </div>
                    )}
                    <div className={`flex items-center py-2 px-3 gap-1 rounded-lg text-[14px] font-medium text-(--neutral-normal) cursor-pointer ${pathname === '/updates'
                      ? 'bg-(--blue-sky-light)'
                      : 'hover:bg-(--blue-sky-light)'
                      }`}
                      onClick={() => {
                        setShowProfileToogle(false);
                        router.push('/updates');
                      }} title="Updates">
                      <span
                        className="inline-block h-[18px] w-[18px] bg-(--neutral-dark)"
                        style={{
                          WebkitMaskImage: 'url(/icons/info-circle.svg)',
                          maskImage: 'url(/icons/info-circle.svg)',
                          WebkitMaskRepeat: 'no-repeat',
                          maskRepeat: 'no-repeat',
                          WebkitMaskPosition: 'center',
                          maskPosition: 'center',
                          WebkitMaskSize: 'contain',
                          maskSize: 'contain',
                        }}
                      />
                      <span>Updates</span>
                    </div>

                    {/* divider */}
                    <div className='border-b w-[90%] mx-auto border-(--soft-white-normal-active)'></div>

                    <div className="flex items-center py-2 px-3 gap-1 rounded-lg hover:bg-(--error-light) cursor-pointer" onClick={() => router.push('/logout')} title="Sign out">
                      <button className="flex items-center gap-1 text-[14px] font-medium text-(--error-normal) " >
                        <span
                          className="inline-block h-[18px] w-[18px] "
                          style={{
                            WebkitMaskImage: 'url(/icons/log-out.svg)',
                            maskImage: 'url(/icons/log-out.svg)',
                            WebkitMaskRepeat: 'no-repeat',
                            maskRepeat: 'no-repeat',
                            WebkitMaskPosition: 'center',
                            maskPosition: 'center',
                            WebkitMaskSize: 'contain',
                            maskSize: 'contain',
                            background: 'currentColor'
                          }}
                        />
                        <span>Logout</span>
                      </button>
                    </div>
                  </div>

                </div>


              </>
            )
          }
        </div>

      </aside>
    </>
  );
}
