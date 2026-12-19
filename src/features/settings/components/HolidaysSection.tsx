'use client';
import { useState } from 'react';
import Button from '@/components/ui/Button/Button';
import InputField from '@/components/ui/InputField/InputField';
import PillTabs from '@/components/ui/PillTabs';
import ProfileFieldRow from '@/features/profile/components/ProfileFieldRow';
import { rangeDays, type HolidaysState } from '../hooks/useHolidays';
import type { BulkHolidaysState } from '../hooks/useBulkHolidays';
import { formatRange, groupHolidays, type HolidayGroup } from '../holidayGroups';
import BulkHolidaysPanel from './BulkHolidaysPanel';
import BsDatePicker from './BsDatePicker';
import { bsYearsOf, formatBsRange } from '../holidayDates';

function todayKey(): string {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}

/** Settings → Holidays: add one (or a range) or many at once; list a year's holidays. */
export default function HolidaysSection({
  holidays: state,
  bulk,
  weeklyOffDays,
}: {
  holidays: HolidaysState;
  bulk: BulkHolidaysState;
  /** Marked on the date picker. */
  weeklyOffDays: readonly number[];
}) {
  const { year, setYear, holidays, loaded, form, setForm, adding, add, removingId, removeGroup } = state;
  const [mode, setMode] = useState<'one' | 'bulk'>('one');
  // Keyed by a group's first id.
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const today = todayKey();
  // Multi-day holiday (e.g. Dashain): one entry per day.
  const rangeCount = form.holiday_date && form.end_date > form.holiday_date ? rangeDays(form.holiday_date, form.end_date) : 1;
  // Back-to-back days with the same name show as one entry (e.g. Dashain · 5 days).
  const groups = groupHolidays(holidays);
  // Marked on the date picker so clashes show while picking.
  const holidayByDate = new Map(holidays.map((h) => [h.holiday_date.slice(0, 10), h.name]));

  const confirmRemove = async (g: HolidayGroup) => {
    await removeGroup(g);
    setConfirmingId(null);
  };

  return (
    <div className='flex flex-col w-full max-w-[929px] gap-11'>
      <div className='flex flex-col gap-7 w-full'>
        <PillTabs
          value={mode}
          onChange={(v) => setMode(v as 'one' | 'bulk')}
          options={[
            { value: 'one', label: 'Add One' },
            { value: 'bulk', label: 'Bulk Add (Excel / List)' },
          ]}
        />

        {mode === 'bulk' && <BulkHolidaysPanel bulk={bulk} weeklyOffDays={weeklyOffDays} />}

        {/* ── Add one ── */}
        {mode === 'one' && <form
          className='flex flex-col gap-7 w-full'
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <div>
            <h1 className='text-(--neutral-normal) text-[16px] font-semibold'>Add Holiday</h1>
            <p className='text-(--soft-white-dark-active) text-[14px] font-medium'>
              Holidays show on everyone&apos;s calendar and don&apos;t count as working days in attendance reports.
              For a festival over several days, set an End Date to add every day at once.
            </p>
          </div>
          <div className='flex flex-col gap-4'>
            <ProfileFieldRow label='Holiday Name' htmlFor='holiday_name'>
              <InputField
                id='holiday_name'
                type='text'
                placeholder='e.g. Dashain'
                className='profile-text-field'
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              />
            </ProfileFieldRow>
            <ProfileFieldRow label='Date' htmlFor='holiday_date'>
              <BsDatePicker
                id='holiday_date'
                value={form.holiday_date}
                onChange={(iso) => setForm((prev) => ({ ...prev, holiday_date: iso, end_date: prev.end_date && prev.end_date < iso ? '' : prev.end_date }))}
                holidays={holidayByDate}
                weeklyOffDays={weeklyOffDays}
              />
            </ProfileFieldRow>
            <ProfileFieldRow label='End Date (optional)' htmlFor='holiday_end_date'>
              <BsDatePicker
                id='holiday_end_date'
                value={form.end_date}
                onChange={(iso) => setForm((prev) => ({ ...prev, end_date: iso }))}
                min={form.holiday_date || undefined}
                openTo={form.holiday_date || undefined}
                holidays={holidayByDate}
                weeklyOffDays={weeklyOffDays}
                placeholder='Only for a holiday over several days'
              />
            </ProfileFieldRow>
            <ProfileFieldRow label='Note (optional)' htmlFor='holiday_message'>
              <InputField
                id='holiday_message'
                type='text'
                placeholder='Shown with the holiday'
                className='profile-text-field'
                value={form.message}
                onChange={(e) => setForm((prev) => ({ ...prev, message: e.target.value }))}
              />
            </ProfileFieldRow>
          </div>
          <div>
            <Button variant='primary' size='small' type='submit' disabled={adding}>
              {adding ? 'Adding…' : rangeCount > 1 ? `Add ${rangeCount} Days` : 'Add Holiday'}
            </Button>
          </div>
        </form>}
      </div>

      {/* divider */}
      <div className='border border-(--neutral-light-hover)'></div>

      {/* ── List ── */}
      <div className='flex flex-col gap-7 w-full'>
        <div className='flex justify-between items-center gap-4 flex-wrap'>
          <div>
            <h1 className='text-(--neutral-normal) text-[16px] font-semibold'>
              Holidays in {year}
              {bsYearsOf(year) && <span className='font-medium text-(--soft-white-dark-active)'> · BS {bsYearsOf(year)}</span>}
            </h1>
            <p className='text-(--soft-white-dark-active) text-[14px] font-medium'>
              {!loaded
                ? 'Loading…'
                : `${groups.length} ${groups.length === 1 ? 'holiday' : 'holidays'}${holidays.length !== groups.length ? ` · ${holidays.length} days` : ''}`}
            </p>
          </div>
          <div className='flex items-center gap-2'>
            <Button variant='secondary' size='small' type='button' aria-label='Previous year' onClick={() => setYear(year - 1)}>‹</Button>
            <span className='text-[14px] font-semibold text-(--gray-darker) min-w-[48px] text-center'>{year}</span>
            <Button variant='secondary' size='small' type='button' aria-label='Next year' onClick={() => setYear(year + 1)}>›</Button>
          </div>
        </div>

        {loaded && holidays.length === 0 && (
          <p className='text-[14px] text-(--soft-white-dark-active)'>No holidays added for {year}.</p>
        )}

        {loaded && groups.length > 0 && (
          <div className='flex flex-col'>
            {groups.map((g) => {
              const key = g.ids[0];
              const past = g.end < today;
              return (
                <div
                  key={key}
                  className={`flex justify-between gap-[16px] py-4 border-b border-(--neutral-light-hover) last:border-0 max-md:flex-col ${past ? 'opacity-60' : ''}`}
                >
                  <div className='flex flex-col min-w-0'>
                    <span className='text-[14px] font-medium text-(--gray-darker)'>{g.name}</span>
                    <span className='text-[14px] font-medium text-(--soft-white-darker-hover)'>
                      {formatRange(g.start, g.end)}
                      {g.days > 1 ? ` · ${g.days} days` : ''}
                      {past ? ' · past' : ''}
                    </span>
                    {formatBsRange(g.start, g.end) && (
                      <span className='text-[13px] font-medium text-(--soft-white-dark-active)'>{formatBsRange(g.start, g.end)} BS</span>
                    )}
                    {g.message && <span className='text-[13px] text-(--soft-white-dark-active) break-words'>{g.message}</span>}
                  </div>
                  <div className='flex items-center gap-2 shrink-0'>
                    {confirmingId === key ? (
                      <>
                        <span className='text-[14px] font-medium text-(--gray-darker)'>
                          {g.days > 1 ? `Remove all ${g.days} days?` : 'Remove this holiday?'}
                        </span>
                        <Button variant='primary' size='small' type='button' disabled={removingId === key} onClick={() => confirmRemove(g)}>
                          {removingId === key ? 'Removing…' : 'Remove'}
                        </Button>
                        <Button variant='text' size='small' type='button' disabled={removingId === key} onClick={() => setConfirmingId(null)}>
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <Button variant='text' size='small' type='button' onClick={() => setConfirmingId(key)}>
                        Remove
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
