'use client';
import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { canAccessRoute, isAdmin } from '@/lib/permissions';
import Button from '@/components/ui/Button/Button';
import PageHeader from '@/components/layout/PageHeader';
import Tabs from '@/components/profile/Tabs';
import FlashMessage from '@/features/profile/components/FlashMessage';
import { useFlash } from '@/features/profile/hooks/useFlash';
import { useLeaveTypeSettings } from '../hooks/useLeaveTypeSettings';
import LeaveTypesSection from './LeaveTypesSection';
import { useHolidays } from '../hooks/useHolidays';
import { useBulkHolidays } from '../hooks/useBulkHolidays';
import HolidaysSection from './HolidaysSection';
import { useWorkPolicy } from '../hooks/useWorkPolicy';
import { useLeaveBalanceSettings } from '../hooks/useLeaveBalanceSettings';
import LeaveBalancesSection from './LeaveBalancesSection';
import { useSignInDomains } from '../hooks/useSignInDomains';
import SignInSection from './SignInSection';
import WorkWeekSection from './WorkWeekSection';
import FormLayoutSection from './FormLayoutSection';
import PayRunSetupSection from './PayRunSetupSection';

/** Company-wide policies. More tabs are added here. */
type SettingsTab = 'leave' | 'balances' | 'holidays' | 'work' | 'signin' | 'form' | 'payroll';

interface TabDef {
  label: string;
  value: SettingsTab;
}

const ADMIN_TABS: TabDef[] = [
  { label: 'Leave Policy', value: 'leave' },
  { label: 'Starting Balances', value: 'balances' },
  { label: 'Holidays', value: 'holidays' },
  { label: 'Work Week', value: 'work' },
  { label: 'Sign-in', value: 'signin' },
  { label: 'Onboarding Form', value: 'form' },
  { label: 'Payroll Setup', value: 'payroll' },
];
// Leads manage only the onboarding form; the policy APIs are admin-only.
const LEAD_TABS: TabDef[] = [{ label: 'Onboarding Form', value: 'form' }];

/** The tab named in ?tab= (e.g. from the old /onboard-form-layout link), if this user has it. */
function useInitialTab(tabs: TabDef[]): SettingsTab {
  const asked = useSearchParams().get('tab');
  return tabs.find((t) => t.value === asked)?.value ?? tabs[0].value;
}

const header = <PageHeader title={'Settings'} discription={'Manage company-wide policies'} />;

export default function SettingsPage() {
  const { user, loading } = useAuth();

  if (loading) return <div>{header}</div>;

  if (!canAccessRoute(user, '/settings')) {
    return (
      <div>
        {header}
        <div className='mt-6 bg-(--soft-white-light) border border-(--soft-white-normal) rounded-lg p-6'>
          <p className='text-[14px] font-medium text-(--soft-white-dark-active)'>
            Only admins and leads can open Settings.
          </p>
        </div>
      </div>
    );
  }

  return isAdmin(user) ? <AdminSettings /> : <LeadSettings />;
}

function LeadSettings() {
  return (
    <SettingsFrame tabs={LEAD_TABS} tab='form' onTab={() => {}}>
      <FormLayoutSection />
    </SettingsFrame>
  );
}

// Split out so the policy is only fetched for admins (the API is admin-only).
function AdminSettings() {
  const [tab, setTab] = useState<SettingsTab>(useInitialTab(ADMIN_TABS));

  // Hooks are called here so data and unsaved edits survive tab switches.
  const { msg, msgType, flash } = useFlash();
  const leaveTypes = useLeaveTypeSettings(flash);
  const holidays = useHolidays(flash);
  const bulkHolidays = useBulkHolidays(flash, holidays.showYearOf);
  const workPolicy = useWorkPolicy(flash);
  const leaveBalances = useLeaveBalanceSettings(flash);
  const signInDomains = useSignInDomains(flash);

  // Work Week is saved as a whole form; leave types and holidays are saved one at a time.
  const form = tab === 'work' ? workPolicy : null;
  // One element, shown beside the tabs (≥768px) or after the form (<768px).
  const saveButton = form && (
    <Button
      variant='primary'
      size='small'
      type='button'
      disabled={form.saving || !form.isDirty}
      onClick={form.save}
    >
      {form.saving ? 'Saving…' : 'Save Changes'}
    </Button>
  );

  return (
    <SettingsFrame tabs={ADMIN_TABS} tab={tab} onTab={setTab} saveButton={saveButton} flash={<FlashMessage msg={msg} msgType={msgType} />}>
      {tab === 'leave' && <LeaveTypesSection settings={leaveTypes} />}
      {tab === 'balances' && <LeaveBalancesSection state={leaveBalances} />}
      {tab === 'holidays' && <HolidaysSection holidays={holidays} bulk={bulkHolidays} weeklyOffDays={workPolicy.values.weeklyOffDays} />}
      {tab === 'work' && <WorkWeekSection policy={workPolicy} />}
      {tab === 'signin' && <SignInSection state={signInDomains} />}
      {tab === 'form' && <FormLayoutSection />}
      {tab === 'payroll' && <PayRunSetupSection />}
    </SettingsFrame>
  );
}

interface FrameProps {
  tabs: TabDef[];
  tab: SettingsTab;
  onTab: (tab: SettingsTab) => void;
  /** Shown top right (≥768px) or after the section (<768px). */
  saveButton?: ReactNode;
  flash?: ReactNode;
  children: ReactNode;
}

/** The page: the sections as a side list (≥1024px) or tabs (smaller), and the chosen section in a card. */
function SettingsFrame({ tabs, tab, onTab, saveButton, flash, children }: FrameProps) {
  return (
    <div>
      {header}

      {flash}

      <div className='mt-6 mb-6 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-[24px] lg:items-start'>
        <nav
          aria-label='Settings'
          className='hidden lg:flex lg:flex-col lg:sticky lg:top-4 gap-[2px] rounded-lg border border-(--soft-white-normal) bg-(--soft-white-light) p-3'
        >
          {tabs.map((t) => {
            const active = tab === t.value;
            return (
              <button
                key={t.value}
                type='button'
                onClick={() => onTab(t.value)}
                aria-current={active ? 'page' : undefined}
                className={`rounded-md px-[10px] py-[8px] text-left text-[14px] transition-colors ${
                  active
                    ? 'bg-(--blue-sky-light) font-semibold text-(--blue-sky-active)'
                    : 'font-medium text-[#5A687D] hover:bg-(--blue-sky-light) hover:text-[#3C4653]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </nav>

        {/* No overflow clipping: the date picker's popover may extend past the card. */}
        <div className='min-w-0 bg-(--soft-white-light) border border-(--soft-white-normal) rounded-lg px-6 pb-6'>
          <div className='flex justify-between py-6 lg:pb-0'>
            {tabs.length > 1 && (
              <div className='min-w-0 max-w-full overflow-x-auto lg:hidden'>
                <Tabs activeTab={tab} onChange={(t) => onTab(t as SettingsTab)} tabs={tabs} />
              </div>
            )}
            {saveButton && <div className='shrink-0 max-md:hidden lg:ml-auto'>{saveButton}</div>}
          </div>

          {children}

          {saveButton && <div className='mt-8 md:hidden'>{saveButton}</div>}
        </div>
      </div>
    </div>
  );
}
