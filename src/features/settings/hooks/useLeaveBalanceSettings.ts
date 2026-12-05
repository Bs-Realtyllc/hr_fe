'use client';
import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { api, errorMessage } from '@/lib/api';
import { getQueryClient } from '@/providers/getQueryClient';
import { reportKeys, useLeaveBalance } from '@/features/reports/api';
import type { Flash } from '@/features/profile/hooks/useFlash';
import { parseBalanceSheet, pastedCells, type BalanceImportResult, type BalanceImportRow } from '../balanceImport';

export interface BalanceAdjustment {
  id: number;
  leave_type: string;
  days: number;
  reason: string;
  created_at: string;
  created_by: string | null;
}

export interface ImportPreviewRow extends BalanceImportRow {
  key: string;
  /** What the app has left today, before the import. */
  current: number | null;
}

interface AdjustForm {
  leaveType: string;
  days: string;
  reason: string;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Settings → Leave Balances: this year's balances, starting balances import and manual corrections (admin only). */
export function useLeaveBalanceSettings(flash: Flash) {
  const year = new Date().getFullYear();
  const report = useLeaveBalance(year, null);
  const types = useMemo(
    () => (report.data?.leaveTypes ?? []).map((key) => ({ key, name: report.data?.leaveTypeNames[key] ?? key })),
    [report.data],
  );
  const employees = useMemo(() => (report.data?.rows ?? []).map((r) => ({ id: r.employeeId, name: r.employeeName })), [report.data]);

  const currentOf = (employeeId: number, leaveType: string): number | null =>
    report.data?.rows.find((r) => r.employeeId === employeeId)?.balances[leaveType]?.remaining ?? null;

  const refresh = () => getQueryClient().invalidateQueries({ queryKey: [...reportKeys.all, 'leave-balance'] });

  // ── Import ──
  const [parsed, setParsed] = useState<BalanceImportResult | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [pasted, setPasted] = useState('');
  const [reading, setReading] = useState(false);
  const [applying, setApplying] = useState(false);

  const preview: ImportPreviewRow[] | null = useMemo(() => {
    if (!parsed) return null;
    return parsed.rows.map((r, i) => ({
      ...r,
      key: `${r.source}-${r.leaveType}-${i}`,
      current: r.employeeId != null ? currentOf(r.employeeId, r.leaveType) : null,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- currentOf reads report.data
  }, [parsed, report.data]);

  const ready = (preview ?? []).filter((r) => r.errors.length === 0 && r.employeeId != null && r.remaining != null);
  const changes = ready.filter((r) => r.current == null || round1(r.remaining! - r.current) !== 0);

  const startPreview = (cells: unknown[][], name: string | null) => {
    if (!types.length) {
      flash('No leave type keeps a balance. Set one up in Leave Policy first.', 'err');
      return;
    }
    const result = parseBalanceSheet(cells, employees, types);
    if (result.error && !result.rows.length) {
      flash(result.error, 'err');
      return;
    }
    setParsed(result);
    setFileName(name);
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
      startPreview(XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: '' }), file.name);
    } catch (err) {
      flash(errorMessage(err, "Couldn't read that file."), 'err');
    } finally {
      setReading(false);
    }
  };

  const readPasted = () => startPreview(pastedCells(pasted), null);

  const clearImport = () => {
    setParsed(null);
    setFileName(null);
  };

  const applyImport = async () => {
    if (!changes.length) return;
    setApplying(true);
    try {
      const res = await api.post<{ updated: number; unchanged: number }>('/leave-balances/import', {
        rows: changes.map((r) => ({ employee_id: r.employeeId, leave_type: r.leaveType, remaining: r.remaining })),
      });
      await refresh();
      clearImport();
      setPasted('');
      flash(`${res.updated} ${res.updated === 1 ? 'balance' : 'balances'} set.`);
    } catch (err) {
      flash(errorMessage(err, 'Unable to set the balances. Nothing was changed.'), 'err');
    } finally {
      setApplying(false);
    }
  };

  /** Everyone's balance today, as a sheet to fill in and upload back. */
  const downloadCurrent = () => {
    const header = ['Employee ID', 'Employee', ...types.map((t) => `${t.name} remaining`)];
    const rows = (report.data?.rows ?? []).map((r) => [r.employeeId, r.employeeName, ...types.map((t) => r.balances[t.key]?.remaining ?? '')]);
    const sheet = XLSX.utils.aoa_to_sheet([header, ...rows]);
    sheet['!cols'] = [{ wch: 12 }, { wch: 28 }, ...types.map(() => ({ wch: 18 }))];
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Leave balances');
    XLSX.writeFile(book, `leave-balances-${year}.xlsx`);
  };

  // ── Manual adjustment (one employee at a time) ──
  const [adjusting, setAdjusting] = useState<number | null>(null);
  const [adjustForm, setAdjustForm] = useState<AdjustForm>({ leaveType: '', days: '', reason: '' });
  const [history, setHistory] = useState<BalanceAdjustment[] | null>(null);
  const [saving, setSaving] = useState(false);

  const loadHistory = async (employeeId: number) => {
    setHistory(null);
    try {
      setHistory(await api.get<BalanceAdjustment[]>(`/leave-balances/adjustments?employee_id=${employeeId}`));
    } catch (err) {
      setHistory([]);
      flash(errorMessage(err, 'Unable to load the changes.'), 'err');
    }
  };

  const startAdjust = (employeeId: number) => {
    setAdjusting(employeeId);
    setAdjustForm({ leaveType: types[0]?.key ?? '', days: '', reason: '' });
    loadHistory(employeeId);
  };

  const cancelAdjust = () => setAdjusting(null);

  const setAdjustField = <K extends keyof AdjustForm>(field: K, value: AdjustForm[K]) =>
    setAdjustForm((prev) => ({ ...prev, [field]: value }));

  const saveAdjust = async () => {
    if (adjusting == null) return;
    const days = Number(adjustForm.days);
    if (!adjustForm.days.trim() || !Number.isFinite(days) || days === 0) {
      flash('Enter the days to add (e.g. 2) or take away (e.g. -1).', 'err');
      return;
    }
    if (!Number.isInteger(days * 2) || Math.abs(days) > 366) {
      flash('Use whole or half days, up to 366.', 'err');
      return;
    }
    if (!adjustForm.reason.trim()) {
      flash('Add a reason, so everyone can see why the balance changed.', 'err');
      return;
    }
    setSaving(true);
    try {
      const res = await api.post<{ remaining: number }>('/leave-balances/adjustments', {
        employee_id: adjusting,
        leave_type: adjustForm.leaveType,
        days,
        reason: adjustForm.reason.trim(),
      });
      await refresh();
      await loadHistory(adjusting);
      setAdjustForm((prev) => ({ ...prev, days: '', reason: '' }));
      flash(`Saved. ${res.remaining} ${res.remaining === 1 ? 'day' : 'days'} left now.`);
    } catch (err) {
      flash(errorMessage(err, 'Unable to change the balance.'), 'err');
    } finally {
      setSaving(false);
    }
  };

  return {
    year,
    report,
    types,
    // import
    preview,
    layout: parsed?.layout ?? '',
    fileName,
    pasted,
    setPasted,
    reading,
    applying,
    ready,
    changes,
    readFile,
    readPasted,
    clearImport,
    applyImport,
    downloadCurrent,
    // adjust
    adjusting,
    adjustForm,
    setAdjustField,
    history,
    saving,
    startAdjust,
    cancelAdjust,
    saveAdjust,
  };
}

export type LeaveBalanceSettingsState = ReturnType<typeof useLeaveBalanceSettings>;
