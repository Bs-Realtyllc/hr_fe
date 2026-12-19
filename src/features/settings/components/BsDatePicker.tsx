'use client';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import MaskIcon from '@/components/ui/MaskIcon';
import { formatDay } from '../holidayGroups';
import { adToBsLabel } from '../holidayDates';
import {
  AD_MONTHS,
  BS_MONTHS,
  BS_YEAR_RANGE,
  monthDays,
  monthOf,
  otherCalendarSpan,
  shiftMonth,
  type MonthRef,
  type PickerMode,
} from '../calendarGrid';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
// Years offered in the year list. BS stops at the converter's last year.
const BS_YEARS = { min: 2070, max: BS_YEAR_RANGE.max };
const AD_YEARS = { min: 2013, max: 2033 };

function todayIso(): string {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}

/** "16 Asoj 2083 · Fri, 2 Oct 2026" */
export function bothCalendars(iso: string): string {
  const bs = adToBsLabel(iso);
  return bs ? `${bs} · ${formatDay(iso)}` : formatDay(iso);
}

interface Props {
  id: string;
  /** AD YYYY-MM-DD, or '' when nothing is picked. */
  value: string;
  /** AD YYYY-MM-DD, or '' when cleared. */
  onChange: (iso: string) => void;
  /** Earliest pickable AD date. */
  min?: string;
  /** Month to open on when there's no value yet (e.g. the start date, for an end date). */
  openTo?: string;
  /** Holidays to mark: AD date → name. */
  holidays?: ReadonlyMap<string, string>;
  /** Weekly days off to mark (0 = Sunday … 6 = Saturday). */
  weeklyOffDays?: readonly number[];
  placeholder?: string;
  /** Small trigger for table cells: BS date with the AD date beneath. */
  compact?: boolean;
  /** Accessible name when there's no visible <label for=id>. */
  ariaLabel?: string;
}

const POPOVER_WIDTH = 336;
const GAP = 4;

/**
 * Date picker with Nepali (BS) and English (AD) month views. Each day shows the
 * other calendar's date too; holidays and weekly days off are marked. Always gives AD dates.
 */
export default function BsDatePicker({
  id, value, onChange, min, openTo, holidays, weeklyOffDays = [], placeholder = 'Select a date', compact = false, ariaLabel,
}: Props) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<PickerMode>('BS');
  const [view, setView] = useState<MonthRef>(() => monthOf(value || openTo || todayIso(), 'BS'));
  const wrapper = useRef<HTMLDivElement>(null);
  const popover = useRef<HTMLDivElement>(null);
  // Fixed position next to the trigger; the popover lives in <body> so scrolling/overflow containers can't clip it.
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const today = todayIso();
  const offDays = useMemo(() => new Set(weeklyOffDays), [weeklyOffDays]);

  const days = useMemo(() => monthDays(view, mode), [view, mode]);
  const range = mode === 'BS' ? BS_YEARS : AD_YEARS;
  const canGo = (by: number) => {
    const next = shiftMonth(view, by);
    return next.year >= range.min && next.year <= range.max && monthDays(next, mode).length > 0;
  };

  const openPicker = () => {
    setView(monthOf(value || openTo || today, mode));
    setOpen(true);
  };

  const switchMode = (next: PickerMode) => {
    // Keep showing the same part of the year: jump to the other calendar's month holding this month's middle day.
    const middle = days[Math.floor(days.length / 2)]?.iso ?? value ?? today;
    setMode(next);
    setView(monthOf(middle, next));
  };

  const pick = (iso: string) => {
    onChange(iso);
    setOpen(false);
  };

  // Below the trigger, or above it when there's no room below; kept inside the window.
  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return;
    }
    const place = () => {
      const trigger = wrapper.current?.getBoundingClientRect();
      if (!trigger) return;
      const height = popover.current?.offsetHeight ?? 400;
      const below = trigger.bottom + GAP;
      const top = below + height > window.innerHeight - 8 && trigger.top - GAP - height > 8 ? trigger.top - GAP - height : below;
      const left = Math.max(8, Math.min(trigger.left, window.innerWidth - Math.min(POPOVER_WIDTH, window.innerWidth - 16) - 8));
      setPosition({ top, left });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, days.length]);

  // Close on a click outside (trigger and popover both count as inside) or Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!wrapper.current?.contains(target) && !popover.current?.contains(target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const select = 'rounded-md border border-(--neutral-light-hover) bg-(--soft-white-light) px-1 py-[2px] text-[14px] font-semibold text-(--gray-darker)';

  return (
    <div ref={wrapper} className={compact ? 'w-full min-w-0' : 'profile-text-field'}>
      {/* ── Trigger: looks like the other inputs ── */}
      <button
        id={id}
        type='button'
        aria-haspopup='dialog'
        aria-expanded={open}
        aria-label={ariaLabel ? `${ariaLabel}${value ? `: ${bothCalendars(value)}` : ''}` : undefined}
        title={value ? bothCalendars(value) : undefined}
        onClick={() => (open ? setOpen(false) : openPicker())}
        className={`flex w-full items-center justify-between gap-[8px] border bg-(--soft-white-light) text-left ${
          compact ? 'min-h-[36px] rounded-md px-2 py-[2px]' : 'h-[48px] rounded-lg px-4 text-[16px]'
        } ${open ? 'border-(--blue-sky-dark)' : 'border-(--neutral-light-hover)'}`}
      >
        {compact ? (
          <span className='flex min-w-0 flex-col leading-tight'>
            {value ? (
              <>
                <span className='truncate text-[13px] text-(--gray-darker)'>{adToBsLabel(value) || formatDay(value)}</span>
                {adToBsLabel(value) && <span className='truncate text-[11px] text-(--soft-white-dark-active)'>{formatDay(value)}</span>}
              </>
            ) : (
              <span className='truncate text-[13px] text-(--soft-white-dark-active)'>{placeholder}</span>
            )}
          </span>
        ) : (
          <span className={`truncate ${value ? 'text-(--gray-darker)' : 'text-(--soft-white-dark-active)'}`}>
            {value ? bothCalendars(value) : placeholder}
          </span>
        )}
        <MaskIcon src='/icons/calendar.svg' size={compact ? 16 : 20} color='var(--neutral-dark)' className='shrink-0' />
      </button>

      {/* ── Popover (in <body>, fixed next to the trigger) ── */}
      {open && createPortal(
        <div
          ref={popover}
          role='dialog'
          aria-label='Choose a date'
          style={{ top: position?.top ?? -9999, left: position?.left ?? -9999, width: POPOVER_WIDTH }}
          className='fixed z-[1100] max-w-[calc(100vw-16px)] rounded-xl border border-(--neutral-light-hover) bg-(--soft-white-light) p-3 shadow-lg'
        >
          {/* Calendar switch */}
          <div className='mb-2 flex items-center justify-between'>
            <div className='flex rounded-md border border-(--neutral-light-hover) p-[2px] text-[13px] font-medium'>
              {(['BS', 'AD'] as const).map((m) => (
                <button
                  key={m}
                  type='button'
                  aria-pressed={mode === m}
                  onClick={() => mode !== m && switchMode(m)}
                  className={`rounded px-2 py-[2px] ${mode === m ? 'bg-(--blue-sky-dark) text-white' : 'text-(--gray-darker)'}`}
                >
                  {m === 'BS' ? 'नेपाली (BS)' : 'English (AD)'}
                </button>
              ))}
            </div>
            <span className='text-[12px] text-(--soft-white-dark-active)'>{otherCalendarSpan(days, mode)}</span>
          </div>

          {/* Month navigation */}
          <div className='mb-2 flex items-center justify-between gap-[4px]'>
            <button type='button' aria-label='Previous month' disabled={!canGo(-1)} onClick={() => setView(shiftMonth(view, -1))} className='rounded p-1 hover:bg-(--blue-sky-light) disabled:opacity-30'>
              <MaskIcon src='/icons/chevron-left.svg' size={16} color='var(--neutral-dark)' />
            </button>
            <div className='flex items-center gap-[6px]'>
              <select aria-label='Month' className={select} value={view.month} onChange={(e) => setView({ ...view, month: Number(e.target.value) })}>
                {(mode === 'BS' ? BS_MONTHS : AD_MONTHS).map((name, i) => (
                  <option key={name} value={i + 1}>{name}</option>
                ))}
              </select>
              <select aria-label='Year' className={select} value={view.year} onChange={(e) => setView({ ...view, year: Number(e.target.value) })}>
                {Array.from({ length: range.max - range.min + 1 }, (_, i) => range.min + i).map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
            <button type='button' aria-label='Next month' disabled={!canGo(1)} onClick={() => setView(shiftMonth(view, 1))} className='rounded p-1 hover:bg-(--blue-sky-light) disabled:opacity-30'>
              <MaskIcon src='/icons/chevron-right.svg' size={16} color='var(--neutral-dark)' />
            </button>
          </div>

          {/* Days */}
          <div className='grid grid-cols-7 gap-[2px] text-center'>
            {WEEKDAYS.map((w, i) => (
              <span key={w} className={`py-1 text-[12px] font-medium ${offDays.has(i) ? 'text-(--error-normal)' : 'text-(--soft-white-dark-active)'}`}>{w}</span>
            ))}
            {days.length > 0 && Array.from({ length: days[0].weekday }, (_, i) => <span key={`blank-${i}`} />)}
            {days.map((d) => {
              const selected = d.iso === value;
              const holiday = holidays?.get(d.iso);
              const off = offDays.has(d.weekday);
              const disabled = !!min && d.iso < min;
              const label = [bothCalendars(d.iso), holiday, off && !holiday ? 'Weekly day off' : ''].filter(Boolean).join(' — ');
              return (
                <button
                  key={d.iso}
                  type='button'
                  title={label}
                  aria-label={label}
                  aria-pressed={selected}
                  disabled={disabled}
                  onClick={() => pick(d.iso)}
                  className={`flex h-[40px] flex-col items-center justify-center rounded-md leading-none disabled:cursor-not-allowed disabled:opacity-30 ${
                    selected
                      ? 'bg-(--blue-sky-dark) text-white'
                      : holiday
                        ? 'bg-(--error-light) text-(--error-normal) hover:outline hover:outline-1 hover:outline-(--error-normal)'
                        : `hover:bg-(--blue-sky-light) ${off ? 'text-(--error-normal)' : 'text-(--gray-darker)'}`
                  } ${d.iso === today && !selected ? 'outline outline-1 outline-(--blue-sky-dark)' : ''}`}
                >
                  <span className='text-[14px] font-medium'>{d.day}</span>
                  <span className={`mt-[2px] text-[9px] ${selected ? 'text-white/80' : 'text-(--soft-white-dark-active)'}`}>{d.other}</span>
                </button>
              );
            })}
          </div>
          {days.length === 0 && (
            <p className='py-6 text-center text-[13px] text-(--soft-white-dark-active)'>Nepali dates are available up to {BS_YEAR_RANGE.max} BS.</p>
          )}

          {/* Footer */}
          <div className='mt-2 flex items-center justify-between border-t border-(--neutral-light-hover) pt-2 text-[12px]'>
            <div className='flex items-center gap-[10px] text-(--soft-white-dark-active)'>
              <span className='flex items-center gap-[4px]'><span className='inline-block h-[10px] w-[10px] rounded-sm bg-(--error-light) outline outline-1 outline-(--error-normal)' />Holiday</span>
              <span className='flex items-center gap-[4px]'><span className='font-semibold text-(--error-normal)'>7</span>Day off</span>
            </div>
            <div className='flex items-center gap-[8px] font-medium'>
              <button type='button' className='text-(--blue-sky-dark) hover:underline disabled:opacity-30' disabled={!!min && today < min} onClick={() => pick(today)}>Today</button>
              {value && <button type='button' className='text-(--soft-white-dark-active) hover:underline' onClick={() => pick('')}>Clear</button>}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
