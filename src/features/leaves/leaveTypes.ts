// Leave types come from Settings → Leave Policy (GET /leave-types), not from code.
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

/** monthly / yearly keep a balance; per_leave allows up to `days` each time it's taken; none is just recorded. */
export type LeaveAccrual = 'monthly' | 'yearly' | 'per_leave' | 'none';

export function keepsBalance(accrual: LeaveAccrual): boolean {
  return accrual === 'monthly' || accrual === 'yearly';
}
export type LeaveCarryOver = 'all' | 'limit' | 'none';
export type LeaveAppliesTo = 'all' | 'female' | 'male';

export interface LeaveType {
  key: string;
  name: string;
  accrual: LeaveAccrual;
  /** Days per month (monthly), per year (yearly) or each time (per_leave); whole or half days. */
  days: number;
  carry_over: LeaveCarryOver;
  carry_over_limit: number | null;
  paid: boolean;
  applies_to: LeaveAppliesTo;
  active: boolean;
}

export const leaveTypeKeys = {
  all: ['leave-types'] as const,
  active: ['leave-types', 'active'] as const,
  admin: ['leave-types', 'admin'] as const,
};

/** Active leave types, in the order set in Settings. */
export function useLeaveTypes() {
  return useQuery({
    queryKey: leaveTypeKeys.active,
    queryFn: ({ signal }) => api.get<LeaveType[]>('/leave-types', { signal }),
    staleTime: 5 * 60_000,
  });
}

/** "sick_leave" → "Sick Leave": for a type that's no longer in the list. */
function prettifyKey(key: string): string {
  return key
    .split('_')
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ');
}

/** Display name for a leave request's type. */
export function leaveTypeName(types: readonly LeaveType[] | undefined, key: string): string {
  return types?.find((t) => t.key === key)?.name ?? prettifyKey(key);
}

/** Whether a type is offered to someone; unknown gender sees every type. */
export function offeredTo(type: LeaveType, gender: string | null | undefined): boolean {
  const g = gender?.toLowerCase();
  if (type.applies_to === 'female') return g !== 'male';
  if (type.applies_to === 'male') return g !== 'female';
  return true;
}

/** "1.5" / "12" — half days without a trailing ".0". */
export function formatDays(n: number): string {
  return String(Math.round(n * 10) / 10);
}

function dayWord(n: number): string {
  return n === 1 ? 'day' : 'days';
}

/** "1.5 days a month (18 a year)" / "12 days a year" / "3 days each time" / "No balance kept". */
export function allowanceLabel(t: Pick<LeaveType, 'accrual' | 'days'>): string {
  if (t.accrual === 'none') return 'No balance kept';
  if (t.accrual === 'per_leave') return `${formatDays(t.days)} ${dayWord(t.days)} each time`;
  if (t.accrual === 'yearly') return `${formatDays(t.days)} ${dayWord(t.days)} a year`;
  return `${formatDays(t.days)} ${dayWord(t.days)} a month (${formatDays(t.days * 12)} a year)`;
}

/** "All unused days" / "Up to 10 days" / "None". */
export function carryOverLabel(t: Pick<LeaveType, 'accrual' | 'carry_over' | 'carry_over_limit'>): string {
  if (!keepsBalance(t.accrual) || t.carry_over === 'none') return 'None';
  if (t.carry_over === 'all') return 'All unused days';
  const limit = t.carry_over_limit ?? 0;
  return `Up to ${formatDays(limit)} ${dayWord(limit)}`;
}

export const APPLIES_TO_LABEL: Record<LeaveAppliesTo, string> = {
  all: 'Everyone',
  female: 'Women only',
  male: 'Men only',
};

// Badge colours, picked by the type's position in Settings so a new type gets one too.
// The first four keep the colours sick/bereavement/maternity/paternity always had.
const BADGE_COLORS = [
  'var(--color-warning)',
  'var(--color-error)',
  'var(--color-accent)',
  'var(--color-info)',
  'var(--color-success)',
  'var(--color-primary)',
  'var(--color-highlight)',
];

/** Text colour and a light background for a leave type's badge. */
export function leaveTypeColor(types: readonly LeaveType[] | undefined, key: string): { color: string; background: string } {
  const i = types?.findIndex((t) => t.key === key) ?? -1;
  const color = i >= 0 ? BADGE_COLORS[i % BADGE_COLORS.length] : 'var(--color-text-muted)';
  return { color, background: `color-mix(in srgb, ${color} 13%, transparent)` };
}
