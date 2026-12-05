'use client';
import InputField from '@/components/ui/InputField/InputField';
import ProfileFieldRow from '@/features/profile/components/ProfileFieldRow';
import { LEAVE_POLICY_TYPES, type LeavePolicyState } from '../hooks/useLeavePolicy';

/** Settings → Leave Policy: yearly days per leave type. */
export default function LeavePolicySection({ policy }: { policy: LeavePolicyState }) {
  const { values, setDays, loaded } = policy;
  return (
    <div className='flex flex-col w-full max-w-[929px] gap-7'>
      <div>
        <h1 className='text-(--neutral-normal) text-[16px] font-semibold'>Yearly Leave Allowance</h1>
        <p className='text-(--soft-white-dark-active) text-[14px] font-medium'>
          Days each employee gets per year. Saving also updates this year&apos;s balances; days already taken stay as they are.
        </p>
      </div>

      {!loaded ? (
        <p className='text-[14px] text-(--soft-white-dark-active)'>Loading…</p>
      ) : (
        <div className='flex flex-col gap-4'>
          {LEAVE_POLICY_TYPES.map(({ type, label }) => (
            <ProfileFieldRow key={type} label={`${label} (days)`} htmlFor={`leave_${type}`}>
              <InputField
                id={`leave_${type}`}
                type='number'
                min={0}
                max={365}
                step={1}
                className='profile-text-field'
                value={values[type]}
                onChange={(e) => setDays(type, e.target.value)}
              />
            </ProfileFieldRow>
          ))}
        </div>
      )}
    </div>
  );
}
