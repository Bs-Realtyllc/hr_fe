'use client';
import { useRef } from 'react';
import Link from 'next/link';
import Button from '@/components/ui/Button/Button';
import { errorMessage } from '@/lib/api';
import type { LeaveBalanceSettingsState } from '../hooks/useLeaveBalanceSettings';

const input =
  'w-full min-w-0 rounded-md border border-(--neutral-light-hover) bg-(--soft-white-light) px-3 py-2 text-[14px] text-(--gray-darker) outline-none focus:border-(--blue-sky-active)';
const muted = 'text-(--soft-white-dark-active)';

function fmt(n: number): string {
  return String(Math.round(n * 10) / 10);
}

/** "+2" / "−1.5" */
function signed(n: number): string {
  return n > 0 ? `+${fmt(n)}` : `−${fmt(-n)}`;
}

/** Settings → Leave Balances: set everyone's starting balance from the old leave sheet (once, when starting to use the app). */
export default function LeaveBalancesSection({ state }: { state: LeaveBalanceSettingsState }) {
  const { report, types } = state;

  if (report.isLoading) return <p className={`text-[14px] ${muted}`}>Loading…</p>;
  if (report.error) return <p className='text-[14px] text-(--error-normal)'>{errorMessage(report.error, 'Unable to load leave balances.')}</p>;
  if (!types.length) {
    return <p className={`text-[14px] ${muted}`}>No leave type keeps a balance. Set one up (earned monthly or yearly) in Leave Policy first.</p>;
  }

  return (
    <div className='flex flex-col gap-7 w-full'>
      <ImportPanel state={state} />
      <p className={`text-[14px] ${muted}`}>
        To see balances or correct one person&apos;s, use{' '}
        <Link href='/reports/attendance/leave-balance' className='font-medium text-(--blue-sky-active) underline'>
          Reports → Leave Balance
        </Link>{' '}
        (Adjust on each row).
      </p>
    </div>
  );
}

function ImportPanel({ state }: { state: LeaveBalanceSettingsState }) {
  const { preview, pasted, setPasted, reading, readFile, readPasted, downloadCurrent, types } = state;
  const fileInput = useRef<HTMLInputElement>(null);

  return (
    <div className='flex flex-col gap-7 w-full'>
      <div>
        <h1 className='text-(--neutral-normal) text-[16px] font-semibold'>Starting Balances</h1>
        <p className={`${muted} text-[14px] font-medium`}>
          Bring over what each employee has left from your leave sheet. Upload it as it is: it needs a name (or employee ID) column and a column
          with the days left, named after the leave type (e.g. &quot;{types[0].name} remaining&quot;). Other columns are ignored. Enter what&apos;s left
          today, including this month&apos;s day. You&apos;ll see every change before it&apos;s saved.
        </p>
      </div>

      {!preview ? (
        <>
          <div className='flex flex-wrap items-center gap-[12px]'>
            <input
              ref={fileInput}
              type='file'
              accept='.xlsx,.xls,.csv'
              className='hidden'
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) readFile(file);
              }}
            />
            <Button variant='primary' size='small' type='button' disabled={reading} onClick={() => fileInput.current?.click()}>
              {reading ? 'Reading…' : 'Upload Excel / CSV'}
            </Button>
            <Button variant='text' size='small' type='button' onClick={downloadCurrent}>
              Download current balances (to fill in)
            </Button>
          </div>
          <div className='flex flex-col gap-[8px]'>
            <label htmlFor='balance_paste' className='text-[14px] font-medium text-(--gray-darker)'>
              Or paste from Excel / Google Sheets (include the header row)
            </label>
            <textarea
              id='balance_paste'
              rows={5}
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              placeholder={`Employee\t${types[0].name} remaining\nSita Sharma\t7.5`}
              className='w-full rounded-lg border border-(--neutral-light-hover) bg-(--soft-white-light) p-3 text-[14px] text-(--gray-darker) outline-none focus:border-(--blue-sky-active)'
            />
            <div>
              <Button variant='secondary' size='small' type='button' disabled={!pasted.trim()} onClick={readPasted}>
                Preview
              </Button>
            </div>
          </div>
        </>
      ) : (
        <ImportPreview state={state} />
      )}
    </div>
  );
}

const PREVIEW_GRID = 'grid grid-cols-[20px_70px_minmax(180px,1.5fr)_minmax(110px,1fr)_70px_70px_80px] gap-[10px]';

function ImportPreview({ state }: { state: LeaveBalanceSettingsState }) {
  const { preview, layout, fileName, ready, changes, applying, applyImport, clearImport, types } = state;
  if (!preview) return null;
  const typeName = (key: string) => types.find((t) => t.key === key)?.name ?? key;
  const skipped = preview.length - ready.length;

  return (
    <div className='flex flex-col gap-[16px]'>
      <p className='rounded-lg bg-(--blue-sky-light) p-3 text-[13px] text-(--gray-darker)'>
        {fileName && <span className='font-semibold'>{fileName}: </span>}
        {layout}
      </p>
      <p className='text-[14px] font-medium text-(--gray-darker)'>
        {changes.length} of {preview.length} will change
        {ready.length - changes.length > 0 && <span className={muted}> · {ready.length - changes.length} already match</span>}
        {skipped > 0 && <span className='text-(--error-normal)'> · {skipped} with problems will be skipped</span>}
      </p>

      <div className='overflow-x-auto'>
        <div className='min-w-[680px]'>
          <div className={`${PREVIEW_GRID} px-1 pb-2`}>
            {['', 'Row', 'Employee', 'Leave', 'Now', 'New', 'Change'].map((h, i) => (
              <span key={i} className={`text-[13px] font-semibold ${muted}`}>{h}</span>
            ))}
          </div>
          {preview.map((r) => {
            const ok = r.errors.length === 0;
            const change = ok && r.current != null && r.remaining != null ? Math.round((r.remaining - r.current) * 10) / 10 : null;
            return (
              <div key={r.key} className='border-b border-(--neutral-light-hover) py-2 text-[14px] last:border-0'>
                <div className={`${PREVIEW_GRID} items-center px-1 text-(--gray-darker)`}>
                  <span className={ok ? 'text-(--success-normal)' : 'text-(--error-normal)'}>{ok ? '✓' : '!'}</span>
                  <span className={muted}>{r.source}</span>
                  <span>
                    {r.employeeName ?? r.employeeText}
                    {r.employeeName && r.employeeName.toLowerCase() !== r.employeeText.toLowerCase() && (
                      <span className={`${muted} text-[13px]`}> (“{r.employeeText}”)</span>
                    )}
                  </span>
                  <span>{typeName(r.leaveType)}</span>
                  <span>{r.current == null ? '—' : fmt(r.current)}</span>
                  <span className='font-semibold'>{r.remaining == null ? '—' : fmt(r.remaining)}</span>
                  <span className={change ? '' : muted}>{change == null ? '—' : change === 0 ? 'same' : signed(change)}</span>
                </div>
                {!ok && <p className='pl-[30px] pt-1 text-[13px] text-(--error-normal)'>{r.errors.join('; ')}</p>}
              </div>
            );
          })}
        </div>
      </div>

      <div className='flex flex-wrap items-center gap-[12px]'>
        <Button variant='primary' size='small' type='button' disabled={applying || !changes.length} onClick={applyImport}>
          {applying ? 'Saving…' : `Set ${changes.length} ${changes.length === 1 ? 'Balance' : 'Balances'}`}
        </Button>
        <Button variant='text' size='small' type='button' disabled={applying} onClick={clearImport}>
          Start Over
        </Button>
      </div>
    </div>
  );
}
