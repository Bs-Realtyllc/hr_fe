import { describe, expect, it } from 'vitest';
import { columnTotals, formatCell, sortRows, toSheetRows, type ReportColumn } from './table';

interface Row { name: string; salary: number | null }

const rows: Row[] = [
  { name: 'Sita', salary: 50000 },
  { name: 'aarav', salary: null },
  { name: 'Bina', salary: 30000 },
];

const columns: ReportColumn<Row>[] = [
  { key: 'name', header: 'Employee', value: r => r.name },
  { key: 'salary', header: 'Salary', value: r => r.salary, format: 'money', total: true },
  { key: 'avatar', header: '', value: () => null, noExport: true },
];

describe('sortRows', () => {
  it('returns the rows untouched without a sort', () => {
    expect(sortRows(rows, columns, null)).toBe(rows);
  });

  it('sorts text case-insensitively', () => {
    expect(sortRows(rows, columns, { key: 'name', dir: 'asc' }).map(r => r.name)).toEqual(['aarav', 'Bina', 'Sita']);
  });

  it('sorts numbers and keeps empty values last in both directions', () => {
    expect(sortRows(rows, columns, { key: 'salary', dir: 'asc' }).map(r => r.name)).toEqual(['Bina', 'Sita', 'aarav']);
    expect(sortRows(rows, columns, { key: 'salary', dir: 'desc' }).map(r => r.name)).toEqual(['Sita', 'Bina', 'aarav']);
  });

  it('does not mutate the input', () => {
    const copy = [...rows];
    sortRows(rows, columns, { key: 'name', dir: 'desc' });
    expect(rows).toEqual(copy);
  });
});

describe('columnTotals', () => {
  it('sums only total columns, skipping empty values', () => {
    expect(columnTotals(rows, columns)).toEqual({ salary: 80000 });
  });
});

describe('toSheetRows', () => {
  it('keys by header, drops noExport columns and blanks empty values', () => {
    expect(toSheetRows(rows, columns)).toEqual([
      { Employee: 'Sita', Salary: 50000 },
      { Employee: 'aarav', Salary: '' },
      { Employee: 'Bina', Salary: 30000 },
    ]);
  });
});

describe('formatCell', () => {
  it('formats by column type', () => {
    expect(formatCell(1234.6, 'money')).toBe('Rs. 1,235');
    expect(formatCell(87.25, 'percent')).toBe('87.3%');
    expect(formatCell(null, 'money')).toBe('—');
    expect(formatCell('Sales')).toBe('Sales');
  });
});
