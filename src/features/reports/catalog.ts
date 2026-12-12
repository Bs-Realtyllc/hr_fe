// Every report the Reports hub knows about. The hub (search, featured strip,
// topic grid and its count badges) is driven entirely from this list.
import type { Role } from '@/types';

export type TopicId = 'payroll' | 'attendance' | 'people' | 'performance';

/**
 * ready    — built; `href` opens it.
 * planned  — on this module's to-do list, not built yet.
 * waiting  — depends on a feature another module is still building.
 */
export type ReportStatus = 'ready' | 'planned' | 'waiting';

export interface ReportDef {
  id: string;
  topic: TopicId;
  name: string;
  description: string;
  /** Extra search terms that aren't in the name/description. */
  keywords?: string[];
  roles: readonly Role[];
  status: ReportStatus;
  /** Why it's waiting, shown on the card. */
  waitingOn?: string;
  href?: string;
}

export interface TopicDef {
  id: TopicId;
  name: string;
  description: string;
  icon: string;
}

const ADMIN: readonly Role[] = ['admin'];
const PRIVILEGED: readonly Role[] = ['admin', 'lead'];
/** Self-serve: employees and interns see only their own data. */
const EVERYONE: readonly Role[] = ['admin', 'lead', 'employee', 'intern'];

export const TOPICS: TopicDef[] = [
  { id: 'payroll', name: 'Payroll', description: 'Salary, bank, tax and SSF', icon: 'pie-chart-01.svg' },
  { id: 'attendance', name: 'Attendance & Leave', description: 'Presence, punches, leave and overtime', icon: 'clipboard.svg' },
  { id: 'people', name: 'People', description: 'Headcount, departments, tenure and hiring', icon: 'user.svg' },
  { id: 'performance', name: 'Performance', description: 'Appraisals, goals and 360 reviews', icon: 'chart-up.svg' },
];

export const REPORTS: ReportDef[] = [
  // ── Payroll ──
  {
    id: 'salary-sheet', topic: 'payroll', name: 'Salary Sheet',
    description: "Every employee's gross, deductions and net pay for a selected month.",
    keywords: ['payslip', 'net', 'gross'], roles: ADMIN,
    status: 'ready', href: '/reports/payroll/salary-sheet',
  },
  {
    id: 'bank-sheet', topic: 'payroll', name: 'Bank Sheet',
    description: 'Payment-ready list of account numbers and net amounts.',
    keywords: ['transfer', 'account'], roles: ADMIN, status: 'planned',
  },
  {
    id: 'tax-summary', topic: 'payroll', name: 'Tax Summary',
    description: 'PAN, annual salary, estimated annual TDS and monthly TDS per employee.',
    keywords: ['tds', 'pan', 'income tax', 'etds'], roles: ADMIN,
    status: 'ready', href: '/reports/payroll/tax-summary',
  },
  {
    id: 'ssf-summary', topic: 'payroll', name: 'SSF Summary',
    description: 'Employee and employer SSF contributions per month, for deposit filing.',
    keywords: ['ssf', 'pf', 'provident fund', 'social security'], roles: ADMIN,
    status: 'waiting', waitingOn: 'SSF in payroll',
  },
  {
    id: 'salary-journal', topic: 'payroll', name: 'Salary Journal',
    description: 'Double-entry accounting view of payroll entries for the finance team.',
    keywords: ['accounting', 'ledger'], roles: ADMIN,
    status: 'waiting', waitingOn: 'Pay runs',
  },
  {
    id: 'payroll-trend', topic: 'payroll', name: 'Payroll Trend',
    description: 'Month-by-month payroll totals over time.',
    keywords: ['history', 'chart'], roles: ADMIN,
    status: 'waiting', waitingOn: 'Pay runs',
  },

  // ── Attendance & Leave ──
  {
    id: 'attendance-summary', topic: 'attendance', name: 'Attendance Summary',
    description: 'Attendance % per employee with days present, absent and late. Flags anyone below 85%.',
    keywords: ['present', 'absent', 'late'], roles: PRIVILEGED,
    status: 'ready', href: '/reports/attendance/attendance-summary',
  },
  {
    id: 'timesheet', topic: 'attendance', name: 'Monthly Timesheet',
    description: 'Clock-in, lunch and clock-out per employee per day, with leave, holidays and absences, plus a summary of regular and overtime hours. Exports the timesheet Excel.',
    keywords: ['timesheet', 'time sheet', 'clock', 'check-in', 'punch', 'daily punches', 'lunch', 'task', 'late', 'excel'], roles: PRIVILEGED,
    status: 'ready', href: '/reports/attendance/timesheet',
  },
  {
    id: 'leave-balance', topic: 'attendance', name: 'Leave Balance',
    description: 'Remaining leave days per type for each employee.',
    keywords: ['leave', 'remaining', 'sick'], roles: EVERYONE,
    status: 'ready', href: '/reports/attendance/leave-balance',
  },
  {
    id: 'leave-monthly', topic: 'attendance', name: 'Monthly Leave',
    description: 'Leave days per month for each employee, with unpaid days, earned and what’s left — like a leave sheet.',
    keywords: ['leave', 'sheet', 'month', 'ledger', 'sick', 'unpaid', 'carried'], roles: PRIVILEGED,
    status: 'ready', href: '/reports/attendance/leave-monthly',
  },
  {
    id: 'leave-by-type', topic: 'attendance', name: 'Days by Leave Type',
    description: 'Breakdown of leave taken by type.',
    keywords: ['leave', 'sick', 'maternity'], roles: PRIVILEGED, status: 'planned',
  },
  {
    id: 'overtime', topic: 'attendance', name: 'Overtime & Caps',
    description: 'Overtime hours per employee against the policy cap.',
    keywords: ['ot', 'overtime', 'extra hours', 'cap'], roles: PRIVILEGED,
    status: 'ready', href: '/reports/attendance/overtime',
  },

  // ── People ──
  {
    id: 'headcount', topic: 'people', name: 'Headcount',
    description: 'Active employees over time and the current count by department.',
    keywords: ['staff', 'employees', 'count'], roles: PRIVILEGED,
    status: 'ready', href: '/reports/people/headcount',
  },
  {
    id: 'department-breakdown', topic: 'people', name: 'Department Breakdown',
    description: 'Employees per department with joins and exits per period.',
    keywords: ['team', 'department'], roles: PRIVILEGED,
    status: 'ready', href: '/reports/people/department-breakdown',
  },
  {
    id: 'intern-duration', topic: 'people', name: 'Intern Duration',
    description: 'Each intern\u2019s joining date, internship length, days completed and remaining (leave and absences taken off), and status.',
    keywords: ['intern', 'internship', 'duration', 'days remaining', 'extension', 'converted'], roles: PRIVILEGED,
    status: 'ready', href: '/reports/people/intern-duration',
  },
  {
    id: 'tenure', topic: 'people', name: 'Tenure Analysis',
    description: 'How long people have been here: under 1 year, 1–2, 2–5 and 5+ years.',
    keywords: ['seniority', 'years'], roles: PRIVILEGED,
    status: 'ready', href: '/reports/people/tenure',
  },
  {
    id: 'hires-exits', topic: 'people', name: 'New Hires & Exits',
    description: 'Monthly hires and exits with the net headcount change.',
    keywords: ['joiners', 'leavers', 'turnover', 'attrition'], roles: PRIVILEGED,
    status: 'ready', href: '/reports/people/hires-exits',
  },
  {
    id: 'salary-distribution', topic: 'people', name: 'Salary Distribution',
    description: 'Spread of salary ranges across the company.',
    keywords: ['pay bands', 'histogram'], roles: ADMIN,
    status: 'ready', href: '/reports/people/salary-distribution',
  },

  // ── Performance ──
  {
    id: 'appraisal-results', topic: 'performance', name: 'Appraisal Results',
    description: 'All submitted reviews with period, overall rating, category scores and status.',
    keywords: ['review', 'rating'], roles: PRIVILEGED,
    status: 'ready', href: '/reports/performance/appraisal-results',
  },
  {
    id: 'goal-status', topic: 'performance', name: 'Goal Status',
    description: 'Share of goals achieved, in progress and missed.',
    keywords: ['okr', 'objectives'], roles: PRIVILEGED,
    status: 'ready', href: '/reports/performance/goal-status',
  },
  {
    id: '360-summary', topic: 'performance', name: '360 Summary',
    description: 'Multi-rater average per category compared with the self-rating.',
    keywords: ['360', 'peer review'], roles: PRIVILEGED,
    status: 'waiting', waitingOn: '360 reviews',
  },
];

/** The "Where most teams start" strip. */
export const FEATURED_IDS = ['salary-sheet', 'attendance-summary', 'leave-balance', 'headcount'];

/** Quick-link chips under the search bar; each fills the search box. */
export const QUICK_SEARCHES = ['SSF', 'leave', 'overtime', 'headcount'];

export function reportsFor(role: Role | undefined): ReportDef[] {
  if (!role) return [];
  return REPORTS.filter(r => r.roles.includes(role));
}

export function searchReports(reports: ReportDef[], query: string): ReportDef[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return reports;
  return reports.filter(r => {
    const haystack = [r.name, r.description, ...(r.keywords ?? [])].join(' ').toLowerCase();
    return terms.every(t => haystack.includes(t));
  });
}
