'use client';
import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { canAccessRoute } from '@/lib/permissions';
import Button from '@/components/ui/Button/Button';
import PageHeader from '@/components/layout/PageHeader';
import Tabs from '@/components/profile/Tabs';
import FlashMessage from '@/features/profile/components/FlashMessage';
import { useFlash } from '@/features/profile/hooks/useFlash';
import { useLeavePolicy } from '../hooks/useLeavePolicy';
import LeavePolicySection from './LeavePolicySection';
import { useHolidays } from '../hooks/useHolidays';
import HolidaysSection from './HolidaysSection';
import { useWorkPolicy } from '../hooks/useWorkPolicy';
import WorkWeekSection from './WorkWeekSection';

/** Company-wide policies. More tabs are added here. */
type SettingsTab = 'leave' | 'holidays' | 'work';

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
  const leavePolicy = useLeavePolicy(flash);
  const holidays = useHolidays(flash);
  const workPolicy = useWorkPolicy(flash);

  // Leave Policy and Work Week are saved as a whole form; Holidays add and remove one at a time.
  const form = tab === 'leave' ? leavePolicy : tab === 'work' ? workPolicy : null;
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
        <div className='bg-(--soft-white-light) border border-(--soft-white-normal) rounded-lg px-6 pb-6' style={{ overflow: 'hidden' }}>
          <div className='flex justify-between py-6'>
            <div className='min-w-0 max-w-full overflow-x-auto'>
              <Tabs
                activeTab={tab}
                onChange={(newTab) => setTab(newTab as SettingsTab)}
                tabs={[
                  { label: 'Leave Policy', value: 'leave' },
                  { label: 'Holidays', value: 'holidays' },
                  { label: 'Work Week', value: 'work' },
                ]}
              />
            </div>
            {saveButton && <div className='shrink-0 max-md:hidden'>{saveButton}</div>}
          </div>

          {tab === 'leave' && <LeavePolicySection policy={leavePolicy} />}
          {tab === 'holidays' && <HolidaysSection holidays={holidays} />}
          {tab === 'work' && <WorkWeekSection policy={workPolicy} />}

          {saveButton && <div className='mt-8 md:hidden'>{saveButton}</div>}
        </div>
      </div>
    </div>
  );
}
