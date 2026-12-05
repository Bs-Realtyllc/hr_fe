'use client';
import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { api, errorMessage } from '@/lib/api';
import type { Flash } from '@/features/profile/hooks/useFlash';
import type { DayMonthOrder } from '../holidayDates';
import {
  MAX_BULK_ROWS,
  checkAgainst,
  parsePastedText,
  parseTable,
  rowDates,
  type CheckedRow,
  type ImportRow,
  type ParseResult,
} from '../holidayImport';
import type { Holiday } from './useHolidays';

const TEMPLATE_HEADER = ['Date', 'End date (optional)', 'Name', 'Note (optional)'];

/** What the admin gave us, kept so changing the year or date order re-reads it. */
type Input = { kind: 'table'; cells: unknown[][]; fileName: string } | { kind: 'text'; text: string };

/** Fields the admin can fix by hand in the preview. */
export type RowEdit = Partial<Pick<ImportRow, 'name' | 'start' | 'end' | 'note'>>;

export interface PreviewRow extends CheckedRow {
  /** Position in the parsed input; stable while rows are edited or removed. */
  key: number;
  edited: boolean;
}

/**
 * Settings → Holidays → Bulk add: read an Excel/CSV file or pasted text into a
 * preview the admin can fix, then add every valid row in one request.
 */
export function useBulkHolidays(flash: Flash, onAdded: (firstDate: string) => void) {
  const [input, setInput] = useState<Input | null>(null);
  const [pasted, setPasted] = useState('');
  const [defaultYear, setDefaultYearState] = useState(() => new Date().getFullYear());
  const [order, setOrderState] = useState<DayMonthOrder>('dmy');
  const [edits, setEdits] = useState<Map<number, RowEdit>>(new Map());
  const [removed, setRemoved] = useState<Set<number>>(new Set());
  // Saved holidays, date → name, fetched when a list is previewed.
  const [existing, setExisting] = useState<ReadonlyMap<string, string>>(new Map());
  const [reading, setReading] = useState(false);
  const [adding, setAdding] = useState(false);

  const parsed: ParseResult | null = useMemo(() => {
    if (!input) return null;
    const ctx = { defaultYear, order };
    return input.kind === 'table' ? parseTable(input.cells, ctx) : parsePastedText(input.text, ctx);
  }, [input, defaultYear, order]);

  const rows: PreviewRow[] | null = useMemo(() => {
    if (!parsed) return null;
    const current = parsed.rows.flatMap((row, key) => {
      if (removed.has(key)) return [];
      const edit = edits.get(key);
      if (!edit) return [{ ...row, key, edited: false }];
      const dateEdited = 'start' in edit || 'end' in edit;
      const merged: ImportRow = {
        ...row,
        ...edit,
        // A date typed into the preview is an AD date and replaces whatever was read.
        ...(dateEdited ? { calendar: null, ambiguous: false, dateError: null } : {}),
      };
      return [{ ...merged, key, edited: true }];
    });
    const checked = checkAgainst(current, existing);
    return current.map((row, i) => ({ ...row, errors: checked[i].errors }));
  }, [parsed, edits, removed, existing]);

  const startPreview = async (next: Input) => {
    const saved = await api.get<Holiday[]>('/holidays');
    setExisting(new Map(saved.map((h) => [h.holiday_date.slice(0, 10), h.name])));
    setEdits(new Map());
    setRemoved(new Set());
    setInput(next);
  };

  /** Re-reading with a new year or order drops hand edits, which may no longer match the rows. */
  const resetEdits = () => {
    setEdits(new Map());
    setRemoved(new Set());
  };
  const setDefaultYear = (year: number) => {
    setDefaultYearState(year);
    resetEdits();
  };
  const setOrder = (next: DayMonthOrder) => {
    setOrderState(next);
    resetEdits();
  };

  const readFile = async (file: File) => {
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) {
      flash('Upload an Excel (.xlsx, .xls) or CSV file.', 'err');
      return;
    }
    setReading(true);
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      // raw: dates arrive as Excel serials, which holidayImport reads without time-zone shifts.
      const cells = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: '' });
      await startPreview({ kind: 'table', cells, fileName: file.name });
    } catch (err) {
      flash(errorMessage(err, "Couldn't read that file."), 'err');
    } finally {
      setReading(false);
    }
  };

  const readPasted = async () => {
    setReading(true);
    try {
      await startPreview({ kind: 'text', text: pasted });
    } catch (err) {
      flash(errorMessage(err, 'Unable to check the list.'), 'err');
    } finally {
      setReading(false);
    }
  };

  const editRow = (key: number, edit: RowEdit) => {
    // An emptied field means "none": no end date, no note, or a date still to fill in.
    const clean: RowEdit = Object.fromEntries(
      Object.entries(edit).map(([field, value]) => [field, field !== 'name' && value === '' ? null : value]),
    );
    setEdits((prev) => new Map(prev).set(key, { ...prev.get(key), ...clean }));
  };

  const removeRow = (key: number) => setRemoved((prev) => new Set(prev).add(key));

  const clear = () => {
    setInput(null);
    setPasted('');
    resetEdits();
  };

  const validRows = (rows ?? []).filter((r) => !r.errors.length);
  const validDays = validRows.reduce((n, r) => n + rowDates(r).length, 0);
  const hasAmbiguous = (rows ?? []).some((r) => r.ambiguous);

  const addAll = async () => {
    if (!validRows.length) return;
    if (validRows.length > MAX_BULK_ROWS) {
      flash(`That's ${validRows.length} holidays; add at most ${MAX_BULK_ROWS} at a time.`, 'err');
      return;
    }
    setAdding(true);
    try {
      const { count } = await api.post<{ count: number }>('/holidays/bulk', {
        holidays: validRows.map((r) => ({ name: r.name, holiday_date: r.start, end_date: r.end, message: r.note })),
      });
      const skipped = (rows?.length ?? 0) - validRows.length;
      flash(`Added ${validRows.length} ${validRows.length === 1 ? 'holiday' : 'holidays'} (${count} ${count === 1 ? 'day' : 'days'})${skipped ? `, skipped ${skipped} with problems` : ''}.`);
      const firstDate = validRows.map((r) => r.start!).sort()[0];
      clear();
      onAdded(firstDate);
    } catch (err) {
      flash(errorMessage(err, 'Unable to add the holidays. Nothing was added.'), 'err');
    } finally {
      setAdding(false);
    }
  };

  const downloadTemplate = () => {
    const sheet = XLSX.utils.aoa_to_sheet([
      TEMPLATE_HEADER,
      ['2026-10-02', '2026-10-06', 'Dashain', 'Office closed'],
      ['2083-07-22', '', 'Laxmi Puja', 'Nepali (BS) dates work too'],
    ]);
    sheet['!cols'] = [{ wch: 14 }, { wch: 20 }, { wch: 28 }, { wch: 32 }];
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Holidays');
    XLSX.writeFile(book, 'holidays-template.xlsx');
  };

  return {
    rows,
    /** Saved holidays, date → name (marked on the preview's date pickers). */
    existing,
    layout: parsed?.layout ?? '',
    fileName: input?.kind === 'table' ? input.fileName : null,
    pasted,
    setPasted,
    defaultYear,
    setDefaultYear,
    order,
    setOrder,
    hasAmbiguous,
    reading,
    adding,
    readFile,
    readPasted,
    editRow,
    removeRow,
    clear,
    validRows,
    validDays,
    addAll,
    downloadTemplate,
  };
}

export type BulkHolidaysState = ReturnType<typeof useBulkHolidays>;
