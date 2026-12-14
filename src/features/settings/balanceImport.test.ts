import { describe, expect, it } from 'vitest';
import { matchEmployee, parseBalanceSheet, pastedCells, readDays } from './balanceImport';

const employees = [
  { id: 7, name: 'Sita Sharma' },
  { id: 8, name: 'Ram Bahadur Thapa' },
  { id: 9, name: 'Hari KC' },
  { id: 10, name: 'Hari Prasad' },
];
const sick = [{ key: 'sick', name: 'Sick' }];

describe('parseBalanceSheet', () => {
  it('finds the columns by header in any order, ignoring extra columns', () => {
    const r = parseBalanceSheet(
      [
        ['Leave sheet 2026'],
        ['S.N.', 'Sick Taken', 'Employee Name', 'Sick Remaining', 'Remarks'],
        [1, 4, 'Sita Sharma', 7.5, ''],
        [2, '2', 'ram bahadur thapa', '10 days', 'ok'],
        ['', '', 'Total', 17.5, ''],
      ],
      employees,
      sick,
    );
    expect(r.error).toBeNull();
    expect(r.layout).toBe('Using Employee → column C; Sick left → column D (Sick Remaining).');
    expect(r.rows.map((x) => [x.employeeId, x.leaveType, x.remaining, x.errors])).toEqual([
      [7, 'sick', 7.5, []],
      [8, 'sick', 10, []],
    ]);
  });

  it('takes a plain "Balance" column when one type keeps a balance', () => {
    const r = parseBalanceSheet([['Name', 'Balance'], ['Sita', 3]], employees, sick);
    expect(r.rows[0]).toMatchObject({ employeeId: 7, remaining: 3, errors: [] });
  });

  it('reads several types and matches by ID', () => {
    const r = parseBalanceSheet(
      [['Emp ID', 'Sick', 'Home Leave Left'], ['9', 2, 1.5]],
      employees,
      [...sick, { key: 'home_leave', name: 'Home Leave' }],
    );
    expect(r.rows.map((x) => [x.employeeId, x.leaveType, x.remaining])).toEqual([
      [9, 'sick', 2],
      [9, 'home_leave', 1.5],
    ]);
  });

  it('flags unknown, ambiguous and repeated employees and bad numbers', () => {
    const r = parseBalanceSheet(
      [['Name', 'Sick left'], ['Gita', 1], ['Hari', 2], ['Sita Sharma', 'lots'], ['Sita Sharma', 1.25], ['Ram Bahadur Thapa', ''], ['Ram Bahadur Thapa', 4]],
      employees,
      sick,
    );
    expect(r.rows.map((x) => x.errors)).toEqual([
      ['No employee called "Gita"'],
      ['"Hari" matches more than one employee; use the full name or ID'],
      ['Sick: not a number of days'],
      ['Sick: use whole or half days (e.g. 7 or 7.5)', 'Sita Sharma is already in Row 4'],
      [],
    ]);
  });

  it('reads back the downloaded "current balances" sheet', () => {
    const r = parseBalanceSheet([['Employee ID', 'Employee', 'Sick remaining'], [9, 'Hari KC', 4.5]], employees, sick);
    expect(r.layout).toBe('Using Employee → column B; ID → column A; Sick left → column C (Sick remaining).');
    expect(r.rows[0]).toMatchObject({ employeeId: 9, remaining: 4.5, errors: [] });
  });

  it("reads the company's monthly sheet: today's balance, not last month's", () => {
    const cells = [
      ['Leave Taken by Employees in the month of September'],
      ['Name of Employee', 'Total number of paid leave REMAINING from last month', 'Total leave taken this month', 'Remaining leave'],
      ['Sita Sharma', 9, 1, 8],
    ];
    for (const name of ['Sick', 'Paid Leave']) {
      const r = parseBalanceSheet(cells, employees, [{ key: 'sick', name }]);
      expect(r.layout).toBe(`Using Employee → column A; ${name} left → column D (Remaining leave).`);
      expect(r.rows[0]).toMatchObject({ employeeId: 7, remaining: 8, errors: [] });
    }
  });

  it("explains when the columns can't be found", () => {
    expect(parseBalanceSheet([['Who', 'Days']], employees, sick).error).toMatch(/Couldn't find the columns/);
  });
});

describe('helpers', () => {
  it('reads days', () => {
    expect(readDays(' 7.5 days')).toBe(7.5);
    expect(readDays('-')).toBeUndefined();
    expect(readDays('-2')).toBe(-2);
    expect(readDays('x')).toBeNaN();
  });
  it('prefers the ID, then the name', () => {
    expect(matchEmployee('', '8', employees).employee?.id).toBe(8);
    expect(matchEmployee('Hari KC', '', employees).employee?.id).toBe(9);
  });
  it('splits pasted cells', () => {
    expect(pastedCells('Name\tSick\nSita\t3\n')).toEqual([['Name', 'Sick'], ['Sita', '3']]);
    expect(pastedCells('Name, Sick\nSita, 3')).toEqual([['Name', 'Sick'], ['Sita', '3']]);
  });
});
