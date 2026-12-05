'use client';
import InputField from '@/components/ui/InputField/InputField';
import NotificationInfo from '@/features/profile/components/NotificationInfo';
import ProfileFieldRow from '@/features/profile/components/ProfileFieldRow';
import { WEEK_DAYS, workingDaysLabel } from '@/lib/weekDays';
import type { WorkPolicyState } from '../hooks/useWorkPolicy';

/** Settings → Work Week: weekly days off, the monthly overtime cap and the attendance threshold. */
export default function WorkWeekSection({ policy }: { policy: WorkPolicyState }) {
  const { values, toggleDayOff, setOvertimeCapHours, setAttendanceThresholdPct, loaded } = policy;

  if (!loaded) return <p className='text-[14px] text-(--soft-white-dark-active)'>Loading…</p>;

  return (
    <div className='flex flex-col w-full max-w-[929px] gap-11'>
      <div className='flex flex-col gap-7 w-full'>
        <div>
          <h1 className='text-(--neutral-normal) text-[16px] font-semibold'>Weekly Days Off</h1>
          <p className='text-(--soft-white-dark-active) text-[14px] font-medium'>
            Days nobody is expected to work. They don&apos;t count as working days in attendance reports.
          </p>
        </div>
        <div className='flex flex-wrap gap-[8px]' role='group' aria-label='Weekly days off'>
          {WEEK_DAYS.map(({ day, long }) => {
            const off = values.weeklyOffDays.includes(day);
            return (
              <label
                key={day}
                className={`flex cursor-pointer items-center gap-[8px] rounded-lg border px-3 py-2 text-[14px] font-medium ${
                  off
                    ? 'border-(--blue-sky-active) bg-(--blue-sky-light) text-(--gray-darker)'
                    : 'border-(--neutral-light-hover) text-(--soft-white-dark-active)'
                }`}
              >
                <input type='checkbox' checked={off} onChange={() => toggleDayOff(day)} />
                {long}
              </label>
            );
          })}
        </div>
        <p className='text-[14px] font-medium text-(--gray-darker)'>
          Working days: {workingDaysLabel(values.weeklyOffDays, 'long')}
        </p>
      </div>

      {/* divider */}
      <div className='border border-(--neutral-light-hover)'></div>

      <div className='flex flex-col gap-7 w-full'>
        <div>
          <h1 className='text-(--neutral-normal) text-[16px] font-semibold'>Overtime</h1>
          <p className='text-(--soft-white-dark-active) text-[14px] font-medium'>
            The overtime report flags anyone whose approved overtime in a month goes over this.
          </p>
        </div>
        <ProfileFieldRow
          htmlFor='overtime_cap_hours'
          label={<>
            Monthly Cap (hours)
            <NotificationInfo text='Approved overtime hours per employee per month. It only flags people on the overtime report; it does not block overtime requests.' />
          </>}
        >
          <InputField
            id='overtime_cap_hours'
            type='number'
            min={0}
            max={300}
            step={1}
            className='profile-text-field'
            value={values.overtimeCapHours}
            onChange={(e) => setOvertimeCapHours(e.target.value)}
          />
        </ProfileFieldRow>
      </div>

      {/* divider */}
      <div className='border border-(--neutral-light-hover)'></div>

      <div className='flex flex-col gap-7 w-full'>
        <div>
          <h1 className='text-(--neutral-normal) text-[16px] font-semibold'>Attendance</h1>
          <p className='text-(--soft-white-dark-active) text-[14px] font-medium'>
            The attendance summary report marks anyone whose attendance falls below this.
          </p>
        </div>
        <ProfileFieldRow
          htmlFor='attendance_threshold_pct'
          label={<>
            Flag Below (%)
            <NotificationInfo text='Share of working days someone was present. For example, 17 of 20 working days is 85%. It only highlights people on the report; it changes nothing else.' />
          </>}
        >
          <InputField
            id='attendance_threshold_pct'
            type='number'
            min={1}
            max={100}
            step={1}
            className='profile-text-field'
            value={values.attendanceThresholdPct}
            onChange={(e) => setAttendanceThresholdPct(e.target.value)}
          />
        </ProfileFieldRow>
      </div>
    </div>
  );
}
