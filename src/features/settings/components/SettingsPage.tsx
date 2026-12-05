'use client';
import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { canAccessRoute } from '@/lib/permissions';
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

/** Company-wide policies. More tabs are added here. */
type SettingsTab = 'leave' | 'balances' | 'holidays' | 'work' | 'signin';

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
            Only admins can change company settings.
          </p>
        </div>
      </div>
    );
  }

  return <AdminSettings />;
}

// Split out so the policy is only fetched for admins (the API is admin-only).
function AdminSettings() {
  const [tab, setTab] = useState<SettingsTab>('leave');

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
    <div>
      {header}

      <FlashMessage msg={msg} msgType={msgType} />

      <div className='mt-6 mb-6'>
        {/* No overflow clipping: the date picker's popover may extend past the card. */}
        <div className='bg-(--soft-white-light) border border-(--soft-white-normal) rounded-lg px-6 pb-6'>
          <div className='flex justify-between py-6'>
            <div className='min-w-0 max-w-full overflow-x-auto'>
              <Tabs
                activeTab={tab}
                onChange={(newTab) => setTab(newTab as SettingsTab)}
                tabs={[
                  { label: 'Leave Policy', value: 'leave' },
                  { label: 'Leave Balances', value: 'balances' },
                  { label: 'Holidays', value: 'holidays' },
                  { label: 'Work Week', value: 'work' },
                  { label: 'Sign-in', value: 'signin' },
                ]}
              />
            </div>
            {saveButton && <div className='shrink-0 max-md:hidden'>{saveButton}</div>}
          </div>

          {tab === 'leave' && <LeaveTypesSection settings={leaveTypes} />}
          {tab === 'balances' && <LeaveBalancesSection state={leaveBalances} />}
          {tab === 'holidays' && <HolidaysSection holidays={holidays} bulk={bulkHolidays} weeklyOffDays={workPolicy.values.weeklyOffDays} />}
          {tab === 'work' && <WorkWeekSection policy={workPolicy} />}
          {tab === 'signin' && <SignInSection state={signInDomains} />}

          {saveButton && <div className='mt-8 md:hidden'>{saveButton}</div>}
        </div>
      </div>
    </div>
  );
}
