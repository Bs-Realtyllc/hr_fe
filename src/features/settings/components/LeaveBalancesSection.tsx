'use client';
import { Fragment, useRef } from 'react';
import Button from '@/components/ui/Button/Button';
import { errorMessage } from '@/lib/api';
import type { LeaveBalanceRow } from '@/features/reports/api';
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

/** Settings → Leave Balances: set starting balances from the old sheet, and correct a balance by hand. */
export default function LeaveBalancesSection({ state }: { state: LeaveBalanceSettingsState }) {
  const { report, types, year } = state;

  if (report.isLoading) return <p className={`text-[14px] ${muted}`}>Loading…</p>;
  if (report.error) return <p className='text-[14px] text-(--error-normal)'>{errorMessage(report.error, 'Unable to load leave balances.')}</p>;
  if (!types.length) {
    return <p className={`text-[14px] ${muted}`}>No leave type keeps a balance. Set one up (earned monthly or yearly) in Leave Policy first.</p>;
  }

  return (
    <div className='flex flex-col gap-11 w-full'>
      <ImportPanel state={state} />

      <div className='flex flex-col gap-7 w-full'>
        <div>
          <h1 className='text-(--neutral-normal) text-[16px] font-semibold'>Balances in {year}</h1>
          <p className={`${muted} text-[14px] font-medium`}>
            Days left today for each employee. Use Adjust to add or take away days with a reason (for example, leave taken before the app was used).
          </p>
        </div>
        <BalanceTable state={state} />
      </div>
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

function BalanceTable({ state }: { state: LeaveBalanceSettingsState }) {
  const { report, types, adjusting, startAdjust } = state;
  const rows = report.data?.rows ?? [];
  const grid = { gridTemplateColumns: `minmax(180px,1.5fr) ${types.map(() => 'minmax(120px,1fr)').join(' ')} 90px` };

  return (
    <div className='overflow-x-auto'>
      <div className='min-w-[520px]'>
        <div className='grid gap-[12px] px-1 pb-2' style={grid}>
          <span className={`text-[13px] font-semibold ${muted}`}>Employee</span>
          {types.map((t) => (
            <span key={t.key} className={`text-[13px] font-semibold ${muted}`}>{t.name} left</span>
          ))}
          <span />
        </div>
        {rows.map((r) => (
          <Fragment key={r.employeeId}>
            <div className='grid items-center gap-[12px] border-b border-(--neutral-light-hover) px-1 py-2 text-[14px] text-(--gray-darker)' style={grid}>
              <span className='font-medium'>{r.employeeName}</span>
              {types.map((t) => (
                <BalanceCell key={t.key} row={r} type={t.key} />
              ))}
              <span className='flex justify-end'>
                <Button variant='text' size='small' type='button' disabled={adjusting != null} onClick={() => startAdjust(r.employeeId)}>
                  Adjust
                </Button>
              </span>
            </div>
            {adjusting === r.employeeId && <AdjustPanel state={state} employeeName={r.employeeName} />}
          </Fragment>
        ))}
      </div>
    </div>
  );
}

function BalanceCell({ row, type }: { row: LeaveBalanceRow; type: string }) {
  const b = row.balances[type];
  if (!b) return <span className={muted} title="Doesn't apply to this employee">—</span>;
  const parts = [`${fmt(b.taken)} taken of ${fmt(b.total)} so far`];
  if (b.carriedOver) parts.push(`${fmt(b.carriedOver)} carried from last year`);
  if (b.adjusted) parts.push(`${signed(b.adjusted)} adjusted`);
  return (
    <span title={parts.join(' · ')}>
      <strong className={b.remaining < 0 ? 'text-(--error-normal)' : ''}>{fmt(b.remaining)}</strong>
      {b.adjusted !== 0 && <span className={`${muted} text-[12px]`}> ({signed(b.adjusted)} adj.)</span>}
    </span>
  );
}

function AdjustPanel({ state, employeeName }: { state: LeaveBalanceSettingsState; employeeName: string }) {
  const { types, adjustForm, setAdjustField, saving, saveAdjust, cancelAdjust, history } = state;
  const typeName = (key: string) => types.find((t) => t.key === key)?.name ?? key;

  return (
    <div className='my-3 flex flex-col gap-[16px] rounded-lg border border-(--blue-sky-active) bg-(--blue-sky-light) p-4'>
      <h2 className='text-[15px] font-semibold text-(--gray-darker)'>Adjust {employeeName}&apos;s balance</h2>
      <form
        className='grid grid-cols-1 gap-[12px] md:grid-cols-[minmax(140px,1fr)_120px_minmax(200px,2fr)]'
        onSubmit={(e) => {
          e.preventDefault();
          saveAdjust();
        }}
      >
        {types.length > 1 && (
          <label className='flex flex-col gap-[6px] text-[14px] font-medium text-(--gray-darker)'>
            Leave
            <select className={input} value={adjustForm.leaveType} onChange={(e) => setAdjustField('leaveType', e.target.value)}>
              {types.map((t) => (
                <option key={t.key} value={t.key}>{t.name}</option>
              ))}
            </select>
          </label>
        )}
        <label className='flex flex-col gap-[6px] text-[14px] font-medium text-(--gray-darker)'>
          Days (+ or −)
          <input className={input} type='number' step={0.5} placeholder='e.g. -1' value={adjustForm.days} onChange={(e) => setAdjustField('days', e.target.value)} />
        </label>
        <label className='flex flex-col gap-[6px] text-[14px] font-medium text-(--gray-darker)'>
          Reason
          <input className={input} maxLength={200} placeholder='e.g. Leave taken in March before the app' value={adjustForm.reason} onChange={(e) => setAdjustField('reason', e.target.value)} />
        </label>
        <div className='flex flex-wrap items-center gap-[12px] md:col-span-3'>
          <Button variant='primary' size='small' type='submit' disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
          <Button variant='text' size='small' type='button' disabled={saving} onClick={cancelAdjust}>
            Close
          </Button>
        </div>
      </form>

      <div className='flex flex-col gap-[6px]'>
        <h3 className='text-[14px] font-semibold text-(--gray-darker)'>Changes this year</h3>
        {history == null ? (
          <p className={`text-[13px] ${muted}`}>Loading…</p>
        ) : history.length === 0 ? (
          <p className={`text-[13px] ${muted}`}>None yet.</p>
        ) : (
          <ul className='flex flex-col gap-[4px] text-[13px] text-(--gray-darker)'>
            {history.map((h) => (
              <li key={h.id}>
                <strong>{signed(h.days)}</strong> {typeName(h.leave_type)} · {h.reason}
                <span className={muted}>
                  {' '}· {new Date(h.created_at).toLocaleDateString()}
                  {h.created_by && ` by ${h.created_by}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
