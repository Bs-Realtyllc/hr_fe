'use client';
import Button from '@/components/ui/Button/Button';
import { APPLIES_TO_LABEL, allowanceLabel, carryOverLabel, formatDays, keepsBalance, type LeaveType } from '@/features/leaves/leaveTypes';
import type { LeaveTypeSettingsState } from '../hooks/useLeaveTypeSettings';

const input =
  'w-full min-w-0 rounded-md border border-(--neutral-light-hover) bg-(--soft-white-light) px-3 py-2 text-[14px] text-(--gray-darker) outline-none focus:border-(--blue-sky-active)';
const label = 'flex flex-col gap-[6px] text-[14px] font-medium text-(--gray-darker)';
const hint = 'text-[13px] font-normal text-(--soft-white-dark-active)';

const GRID = 'grid grid-cols-[minmax(150px,1.3fr)_minmax(170px,1.4fr)_minmax(120px,1fr)_70px_100px_150px] gap-[12px]';

/** Settings → Leave Policy: the leave types employees can request, and how each is earned. */
export default function LeaveTypesSection({ settings }: { settings: LeaveTypeSettingsState }) {
  const { types, loaded, editing, startNew } = settings;

  if (!loaded) return <p className='text-[14px] text-(--soft-white-dark-active)'>Loading…</p>;

  return (
    <div className='flex flex-col gap-7 w-full'>
      <div className='flex flex-wrap items-start justify-between gap-[12px]'>
        <div className='max-w-[640px]'>
          <h1 className='text-(--neutral-normal) text-[16px] font-semibold'>Leave Types</h1>
          <p className='text-(--soft-white-dark-active) text-[14px] font-medium'>
            The kinds of leave employees can request. Days can be whole or half (e.g. 1.5 a month). Monthly leave can only be used
            once it&apos;s earned; days taken beyond what&apos;s available, or beyond what&apos;s allowed each time, are unpaid.
            Unpaid types are unpaid for every day.
          </p>
        </div>
        {!editing && (
          <Button variant='primary' size='small' type='button' onClick={startNew}>
            Add Leave Type
          </Button>
        )}
      </div>

      {editing?.mode === 'new' && <LeaveTypeEditor settings={settings} title='New Leave Type' />}

      <div className='overflow-x-auto'>
        <div className='min-w-[820px]'>
          <div className={`${GRID} px-1 pb-2`}>
            {['Leave Type', 'Allowance', 'Carry Over', 'Pay', 'For', ''].map((h, i) => (
              <span key={i} className='text-[13px] font-semibold text-(--soft-white-dark-active)'>{h}</span>
            ))}
          </div>
          {types.length === 0 && <p className='px-1 py-3 text-[14px] text-(--soft-white-dark-active)'>No leave types yet.</p>}
          {types.map((t) =>
            editing?.mode === 'edit' && editing.key === t.key ? (
              <div key={t.key} className='border-b border-(--neutral-light-hover) py-3 last:border-0'>
                <LeaveTypeEditor settings={settings} title={`Edit ${t.name}`} />
              </div>
            ) : (
              <LeaveTypeRow key={t.key} type={t} settings={settings} />
            ),
          )}
        </div>
      </div>
    </div>
  );
}

function LeaveTypeRow({ type: t, settings }: { type: LeaveType; settings: LeaveTypeSettingsState }) {
  const { editing, toggling, startEdit, toggleActive } = settings;
  const busy = toggling === t.key;
  return (
    <div className={`${GRID} items-center border-b border-(--neutral-light-hover) px-1 py-3 text-[14px] last:border-0 ${t.active ? 'text-(--gray-darker)' : 'text-(--soft-white-dark-active)'}`}>
      <span className='font-medium'>
        {t.name}
        {!t.active && <span className='ml-[8px] rounded-full bg-(--neutral-light-hover) px-2 py-[2px] text-[12px]'>Off</span>}
      </span>
      <span>{allowanceLabel(t)}</span>
      <span>{carryOverLabel(t)}</span>
      <span className={t.paid ? '' : 'text-(--error-normal)'}>{t.paid ? 'Paid' : 'Unpaid'}</span>
      <span>{APPLIES_TO_LABEL[t.applies_to]}</span>
      <span className='flex justify-end gap-[4px]'>
        <Button variant='text' size='small' type='button' disabled={!!editing || busy} onClick={() => startEdit(t)}>
          Edit
        </Button>
        <Button variant='text' size='small' type='button' disabled={!!editing || busy} onClick={() => toggleActive(t)}>
          {busy ? '…' : t.active ? 'Switch Off' : 'Switch On'}
        </Button>
      </span>
    </div>
  );
}

function LeaveTypeEditor({ settings, title }: { settings: LeaveTypeSettingsState; title: string }) {
  const { form, setField, saving, save, cancel } = settings;
  const tracked = form.accrual !== 'none';
  const balance = keepsBalance(form.accrual);
  const days = Number(form.days);

  return (
    <form
      className='flex flex-col gap-[16px] rounded-lg border border-(--blue-sky-active) bg-(--blue-sky-light) p-4'
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <h2 className='text-[15px] font-semibold text-(--gray-darker)'>{title}</h2>

      <div className='grid grid-cols-1 gap-[16px] md:grid-cols-2'>
        <label className={label}>
          Name
          <input className={input} value={form.name} maxLength={80} placeholder='e.g. Paid Leave' onChange={(e) => setField('name', e.target.value)} />
        </label>

        <label className={label}>
          How it&apos;s earned
          <select className={input} value={form.accrual} onChange={(e) => setField('accrual', e.target.value as typeof form.accrual)}>
            <option value='monthly'>Every month</option>
            <option value='yearly'>Once a year</option>
            <option value='per_leave'>Each time it&apos;s needed (e.g. bereavement)</option>
            <option value='none'>No balance kept (just recorded)</option>
          </select>
        </label>

        {tracked && (
          <label className={label}>
            {form.accrual === 'monthly' ? 'Days earned each month' : form.accrual === 'yearly' ? 'Days each year' : 'Days allowed each time'}
            <input
              className={input}
              type='number'
              min={0.5}
              step={0.5}
              max={form.accrual === 'monthly' ? 31 : 366}
              value={form.days}
              onChange={(e) => setField('days', e.target.value)}
            />
            {form.accrual === 'monthly' && days > 0 && <span className={hint}>{formatDays(days * 12)} days over a full year</span>}
          </label>
        )}

        {balance && (
          <label className={label}>
            Unused days at year end
            <select className={input} value={form.carry_over} onChange={(e) => setField('carry_over', e.target.value as typeof form.carry_over)}>
              <option value='none'>Are lost</option>
              <option value='all'>All move to next year</option>
              <option value='limit'>Move to next year, up to a limit</option>
            </select>
          </label>
        )}

        {balance && form.carry_over === 'limit' && (
          <label className={label}>
            Most days that can move to next year
            <input className={input} type='number' min={0.5} step={0.5} value={form.carry_over_limit} onChange={(e) => setField('carry_over_limit', e.target.value)} />
          </label>
        )}

        <label className={label}>
          Pay
          <select className={input} value={form.paid ? 'paid' : 'unpaid'} onChange={(e) => setField('paid', e.target.value === 'paid')}>
            <option value='paid'>Paid</option>
            <option value='unpaid'>Unpaid (deducted from salary)</option>
          </select>
        </label>

        <label className={label}>
          Who can take it
          <select className={input} value={form.applies_to} onChange={(e) => setField('applies_to', e.target.value as typeof form.applies_to)}>
            <option value='all'>Everyone</option>
            <option value='female'>Women only</option>
            <option value='male'>Men only</option>
          </select>
        </label>
      </div>

      {form.accrual === 'per_leave' && (
        <p className={hint}>
          No yearly balance: each request can use up to this many days{form.paid ? '; any days beyond that are unpaid.' : '. Unpaid, so every day is deducted from salary.'}
        </p>
      )}
      {!tracked && (
        <p className={hint}>
          No balance is kept: requests are only recorded. {form.paid ? 'Paid, so nothing is deducted.' : 'Unpaid, so every day is deducted from salary.'}
        </p>
      )}

      <div className='flex flex-wrap items-center gap-[12px]'>
        <Button variant='primary' size='small' type='submit' disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
        <Button variant='text' size='small' type='button' disabled={saving} onClick={cancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
