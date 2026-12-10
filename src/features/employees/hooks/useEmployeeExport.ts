'use client';
import { useState } from 'react';
import * as XLSX from 'xlsx';
import { api } from '@/lib/api';
import { showToast } from '@/lib/toast';

type ExportRow = Record<string, unknown>;

// Header overrides where title-casing the snake_case key reads badly.
const HEADER_OVERRIDES: Record<string, string> = {
  id: 'ID',
  employee_id: 'Employee ID',
  dob: 'Date of Birth',
  pan_no: 'PAN No',
  github_url: 'GitHub URL',
  linkedin_url: 'LinkedIn URL',
  portfolio_url: 'Portfolio URL',
  two_factor_enabled: '2FA Enabled',
};

function toHeader(key: string): string {
  return (
    HEADER_OVERRIDES[key] ??
    key
      .split('_')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ')
  );
}

// Education / experience come back as arrays of objects: one line per entry,
// "field: value" pairs joined with commas.
function toCell(value: unknown): string | number | boolean {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean' || typeof value === 'number') return value;
  if (Array.isArray(value)) {
    return value
      .map((entry) =>
        entry && typeof entry === 'object'
          ? Object.entries(entry)
              .filter(([, v]) => v !== null && v !== undefined && v !== '')
              .map(([k, v]) => `${k}: ${v}`)
              .join(', ')
          : String(entry),
      )
      .join('\n');
  }
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

/** Admin/lead export: GET /employees/export, then download it as an .xlsx file. */
export function useEmployeeExport() {
  const [exporting, setExporting] = useState(false);

  const exportReport = async () => {
    setExporting(true);
    try {
      const rows = await api.get<ExportRow[]>('/employees/export');
      if (rows.length === 0) {
        showToast('info', 'No employees to export');
        return;
      }
      const data = rows.map((row) =>
        Object.fromEntries(Object.entries(row).map(([k, v]) => [toHeader(k), toCell(v)])),
      );
      const ws = XLSX.utils.json_to_sheet(data);
      ws['!cols'] = Object.keys(data[0]).map((h) => ({ wch: Math.max(h.length + 2, 14) }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Employees');
      XLSX.writeFile(wb, `employee_report_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch {
      showToast('error', 'Failed to export employee report');
    } finally {
      setExporting(false);
    }
  };

  return { exporting, exportReport };
}
