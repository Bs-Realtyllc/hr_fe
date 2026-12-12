import { redirect } from 'next/navigation';

// Daily Punches was merged into the Monthly Timesheet (its Daily view); keep old links and bookmarks working.
export default function DailyPunchesPage() {
  redirect('/reports/attendance/timesheet');
}
