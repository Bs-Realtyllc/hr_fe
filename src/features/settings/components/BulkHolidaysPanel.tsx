'use client';
import { useRef } from 'react';
import Button from '@/components/ui/Button/Button';
import { rowDates } from '../holidayImport';
import type { BulkHolidaysState, PreviewRow } from '../hooks/useBulkHolidays';
import BsDatePicker from './BsDatePicker';

const PASTE_PLACEHOLDER = [
  'Dashain: Asoj 16-20',
  '2026-11-08, Laxmi Puja, Office closed',
  'Christmas – 25 Dec 2026',
  '…or paste rows straight from Excel / Google Sheets',
].join('\n');

const cellInput =
  'w-full min-w-0 rounded-md border border-(--neutral-light-hover) bg-(--soft-white-light) px-2 py-1 text-[14px] text-(--gray-darker) outline-none focus:border-(--blue-sky-active)';

const GRID = 'grid grid-cols-[20px_minmax(140px,1.4fr)_160px_160px_minmax(110px,1fr)_40px_24px] gap-[10px]';

/** Settings → Holidays → Bulk add: upload or paste anything, check and fix the preview, add all. */
export default function BulkHolidaysPanel({ bulk, weeklyOffDays }: { bulk: BulkHolidaysState; weeklyOffDays: readonly number[] }) {
  const { rows, pasted, setPasted, reading, readFile, readPasted, downloadTemplate } = bulk;
  const fileInput = useRef<HTMLInputElement>(null);

  return (
    <div className='flex flex-col gap-7 w-full'>
      <div>
        <h1 className='text-(--neutral-normal) text-[16px] font-semibold'>Bulk Add</h1>
        <p className='text-(--soft-white-dark-active) text-[14px] font-medium'>
          Upload your own holiday sheet or paste a list. Columns can be in any order, and dates can be English or Nepali
          (e.g. 2026-10-02, 2 Oct 2026, 16 Asoj 2083, असोज १६). You&apos;ll check and fix everything before it&apos;s saved.
        </p>
      </div>

      {!rows ? (
        <>
          {/* ── Upload ── */}
          <div className='flex flex-wrap items-center gap-[12px]'>
            <input
              ref={fileInput}
              type='file'
              accept='.xlsx,.xls,.csv'
              className='hidden'
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = ''; // so picking the same file again still triggers
                if (file) readFile(file);
              }}
            />
            <Button variant='primary' size='small' type='button' disabled={reading} onClick={() => fileInput.current?.click()}>
              {reading ? 'Reading…' : 'Upload Excel / CSV'}
            </Button>
            <Button variant='text' size='small' type='button' onClick={downloadTemplate}>
              Download a template (optional)
            </Button>
          </div>

          {/* ── Paste ── */}
          <div className='flex flex-col gap-[8px]'>
            <label htmlFor='holiday_paste' className='text-[14px] font-medium text-(--gray-darker)'>
              Or paste a list (one holiday per line, the date anywhere in the line)
            </label>
            <textarea
              id='holiday_paste'
              rows={6}
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              placeholder={PASTE_PLACEHOLDER}
              className='w-full rounded-lg border border-(--neutral-light-hover) bg-(--soft-white-light) p-3 text-[14px] text-(--gray-darker) outline-none focus:border-(--blue-sky-active)'
            />
            <div>
              <Button variant='secondary' size='small' type='button' disabled={reading || !pasted.trim()} onClick={readPasted}>
                {reading ? 'Checking…' : 'Preview'}
              </Button>
            </div>
          </div>
        </>
      ) : (
        <Preview bulk={bulk} rows={rows} weeklyOffDays={weeklyOffDays} />
      )}
    </div>
  );
}

function Preview({ bulk, rows, weeklyOffDays }: { bulk: BulkHolidaysState; rows: PreviewRow[]; weeklyOffDays: readonly number[] }) {
  const { existing, layout, fileName, defaultYear, setDefaultYear, order, setOrder, hasAmbiguous, adding, editRow, removeRow, clear, validRows, validDays, addAll } = bulk;
  const skipped = rows.length - validRows.length;

  return (
    <div className='flex flex-col gap-[16px]'>
      {/* ── How it was read, and the two choices that change it ── */}
      <div className='flex flex-col gap-[8px] rounded-lg bg-(--blue-sky-light) p-3 text-[13px] text-(--gray-darker)'>
        <p>
          {fileName && <span className='font-semibold'>{fileName}: </span>}
          {layout}
        </p>
        <div className='flex flex-wrap items-center gap-x-[24px] gap-y-[8px]'>
          <label className='flex items-center gap-[8px]'>
            Year for dates written without one
            <input
              type='number'
              min={2000}
              max={2099}
              value={defaultYear}
              onChange={(e) => {
                const y = Number(e.target.value);
                if (y >= 2000 && y <= 2099) setDefaultYear(y);
              }}
              className={`${cellInput} w-[84px]`}
            />
          </label>
          {hasAmbiguous && (
            <fieldset className='flex items-center gap-[12px]'>
              <legend className='float-left mr-[8px]'>Dates like 02/10/2026 mean</legend>
              <label className='flex items-center gap-[4px]'>
                <input type='radio' name='day_month_order' checked={order === 'dmy'} onChange={() => setOrder('dmy')} />
                2 October (day first)
              </label>
              <label className='flex items-center gap-[4px]'>
                <input type='radio' name='day_month_order' checked={order === 'mdy'} onChange={() => setOrder('mdy')} />
                February 10 (month first)
              </label>
            </fieldset>
          )}
        </div>
        <p className='text-(--soft-white-dark-active)'>Changing these re-reads the list and undoes edits made below.</p>
      </div>

      <p className='text-[14px] font-medium text-(--gray-darker)'>
        {validRows.length} of {rows.length} ready to add
        {skipped > 0 && <span className='text-(--error-normal)'> · fix or remove the {skipped} marked rows, or they&apos;ll be skipped</span>}
      </p>

      {/* ── Rows (editable) ── */}
      <div className='overflow-x-auto'>
        <div className='min-w-[760px]'>
          <div className={`${GRID} px-1 pb-2`}>
            <span />
            {['Holiday', 'From', 'To (optional)', 'Note', 'Days'].map((h) => (
              <span key={h} className='text-[13px] font-semibold text-(--soft-white-dark-active)'>{h}</span>
            ))}
            <span />
          </div>
          {rows.map((r) => {
            const ok = r.errors.length === 0;
            return (
              <div key={r.key} className='border-b border-(--neutral-light-hover) py-2 last:border-0'>
                <div className={`${GRID} items-center px-1`}>
                  <span className={ok ? 'text-(--success-normal)' : 'text-(--error-normal)'} title={ok ? 'Ready' : 'Has problems'}>
                    {ok ? '✓' : '!'}
                  </span>
                  <input aria-label={`${r.source} holiday name`} className={cellInput} value={r.name} onChange={(e) => editRow(r.key, { name: e.target.value })} />
                  <BsDatePicker
                    compact
                    id={`bulk_start_${r.key}`}
                    ariaLabel={`${r.source} start date`}
                    value={r.start ?? ''}
                    onChange={(iso) => editRow(r.key, iso && r.end && r.end < iso ? { start: iso, end: '' } : { start: iso })}
                    holidays={existing}
                    weeklyOffDays={weeklyOffDays}
                    placeholder='Pick a date'
                  />
                  <BsDatePicker
                    compact
                    id={`bulk_end_${r.key}`}
                    ariaLabel={`${r.source} end date`}
                    value={r.end ?? ''}
                    onChange={(iso) => editRow(r.key, { end: iso })}
                    min={r.start ?? undefined}
                    openTo={r.start ?? undefined}
                    holidays={existing}
                    weeklyOffDays={weeklyOffDays}
                    placeholder='—'
                  />
                  <input aria-label={`${r.source} note`} className={cellInput} value={r.note ?? ''} onChange={(e) => editRow(r.key, { note: e.target.value })} />
                  <span className='text-[14px] text-(--gray-darker)'>{ok ? rowDates(r).length : '—'}</span>
                  <button
                    type='button'
                    aria-label={`Remove ${r.source} from the list`}
                    title='Remove from the list'
                    className='text-[16px] text-(--soft-white-dark-active) hover:text-(--error-normal)'
                    onClick={() => removeRow(r.key)}
                  >
                    ×
                  </button>
                </div>
                <RowNote row={r} />
              </div>
            );
          })}
        </div>
      </div>

      <div className='flex flex-wrap items-center gap-[12px]'>
        <Button variant='primary' size='small' type='button' disabled={adding || !validRows.length} onClick={addAll}>
          {adding
            ? 'Adding…'
            : `Add ${validRows.length} ${validRows.length === 1 ? 'Holiday' : 'Holidays'} (${validDays} ${validDays === 1 ? 'day' : 'days'})`}
        </Button>
        <Button variant='text' size='small' type='button' disabled={adding} onClick={clear}>
          Start Over
        </Button>
      </div>
    </div>
  );
}

/** Under a row: what was written (so a Nepali conversion can be checked) and any problems. */
function RowNote({ row }: { row: PreviewRow }) {
  const written =
    row.dateText && !row.edited && (row.calendar === 'BS' || row.ambiguous || row.dateText !== row.start)
      ? `${row.source} · written as “${row.dateText}”${row.calendar === 'BS' ? ' (Nepali date)' : ''}${row.ambiguous ? ' — check day and month' : ''}`
      : null;
  if (!written && row.errors.length === 0) return null;
  return (
    <div className='flex flex-col pl-[31px] pt-1 text-[13px]'>
      {written && <span className='text-(--soft-white-dark-active)'>{written}</span>}
      {row.errors.length > 0 && (
        <span className='text-(--error-normal)'>
          {written ? '' : `${row.source}: `}
          {row.errors.join('; ')}
        </span>
      )}
    </div>
  );
}
