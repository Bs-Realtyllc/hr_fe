'use client';
import { useState } from 'react';
import Button from '@/components/ui/Button/Button';
import InputField from '@/components/ui/InputField/InputField';
import ProfileFieldRow from '@/features/profile/components/ProfileFieldRow';
import { rangeDays, type Holiday, type HolidaysState } from '../hooks/useHolidays';

/** "2026-12-25" → "Fri, 25 Dec 2026", read as a calendar date (no time-zone shift). */
function formatHolidayDate(value: string): string {
  const [y, m, d] = value.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

function todayKey(): string {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}

/** Settings → Holidays: company holidays for a year; add and remove. */
export default function HolidaysSection({ holidays: state }: { holidays: HolidaysState }) {
  const { year, setYear, holidays, loaded, form, setForm, adding, add, removingId, remove } = state;
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const today = todayKey();
  // Multi-day holiday (e.g. Dashain): one entry per day.
  const rangeCount = form.holiday_date && form.end_date > form.holiday_date ? rangeDays(form.holiday_date, form.end_date) : 1;

  const confirmRemove = async (h: Holiday) => {
    await remove(h);
    setConfirmingId(null);
  };

  return (
    <div className='flex flex-col w-full max-w-[929px] gap-11'>
      {/* ── Add ── */}
      <form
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
            <InputField
              id='holiday_date'
              type='date'
              className='profile-text-field'
              value={form.holiday_date}
              onChange={(e) => setForm((prev) => ({ ...prev, holiday_date: e.target.value }))}
            />
          </ProfileFieldRow>
          <ProfileFieldRow label='End Date (optional)' htmlFor='holiday_end_date'>
            <InputField
              id='holiday_end_date'
              type='date'
              className='profile-text-field'
              min={form.holiday_date || undefined}
              value={form.end_date}
              onChange={(e) => setForm((prev) => ({ ...prev, end_date: e.target.value }))}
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
      </form>

      {/* divider */}
      <div className='border border-(--neutral-light-hover)'></div>

      {/* ── List ── */}
      <div className='flex flex-col gap-7 w-full'>
        <div className='flex justify-between items-center gap-4 flex-wrap'>
          <div>
            <h1 className='text-(--neutral-normal) text-[16px] font-semibold'>Holidays in {year}</h1>
            <p className='text-(--soft-white-dark-active) text-[14px] font-medium'>
              {loaded ? `${holidays.length} ${holidays.length === 1 ? 'holiday' : 'holidays'}` : 'Loading…'}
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

        {loaded && holidays.length > 0 && (
          <div className='flex flex-col'>
            {holidays.map((h) => {
              const past = h.holiday_date.slice(0, 10) < today;
              return (
                <div
                  key={h.id}
                  className={`flex justify-between gap-[16px] py-4 border-b border-(--neutral-light-hover) last:border-0 max-md:flex-col ${past ? 'opacity-60' : ''}`}
                >
                  <div className='flex flex-col min-w-0'>
                    <span className='text-[14px] font-medium text-(--gray-darker)'>{h.name}</span>
                    <span className='text-[14px] font-medium text-(--soft-white-darker-hover)'>
                      {formatHolidayDate(h.holiday_date)}{past ? ' · past' : ''}
                    </span>
                    {h.message && <span className='text-[13px] text-(--soft-white-dark-active) break-words'>{h.message}</span>}
                  </div>
                  <div className='flex items-center gap-2 shrink-0'>
                    {confirmingId === h.id ? (
                      <>
                        <span className='text-[14px] font-medium text-(--gray-darker)'>Remove this holiday?</span>
                        <Button variant='primary' size='small' type='button' disabled={removingId === h.id} onClick={() => confirmRemove(h)}>
                          {removingId === h.id ? 'Removing…' : 'Remove'}
                        </Button>
                        <Button variant='text' size='small' type='button' disabled={removingId === h.id} onClick={() => setConfirmingId(null)}>
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <Button variant='text' size='small' type='button' onClick={() => setConfirmingId(h.id)}>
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
