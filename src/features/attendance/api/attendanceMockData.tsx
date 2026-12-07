
import {
    startOfDay,
    endOfDay,
    startOfMonth,
    endOfMonth,
    subDays,
    parse,
    isValid,
    eachDayOfInterval,
} from 'date-fns';
import { AttendanceHoursSummary, Period, WorkEntry, WorkingHoursData } from '../types/attendance.types';

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const parseAttendanceDate = (date: string): Date =>
    parse(date, 'dd/MM/yyyy', new Date());

function formatWeekday(date: Date): string {
    return WEEKDAY_SHORT[date.getDay()];
}

function formatMonthDay(date: Date): string {
    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
    });
}

// Mock Attendance Data

export const sampleWorkEntries: WorkEntry[] = [
    {
        date: '06/11/2026',
        clockIn: '09:00 AM',
        clockOut: '06:00 PM',
        activeHours: 8,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 1,
        status: 'Active',
    },
    {
        date: '07/11/2026',
        clockIn: '-',
        clockOut: '-',
        activeHours: 0,
        breakHours: 0,
        breakCount: 0,
        overtimeHours: 0,
        status: 'Inactive',
    },
    {
        date: '08/11/2026',
        clockIn: '09:00 AM',
        clockOut: '06:00 PM',
        activeHours: 8,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 1,
        status: 'Active',
    },
    {
        date: '09/11/2026',
        clockIn: '08:45 AM',
        clockOut: '06:15 PM',
        activeHours: 8.5,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 1.5,
        status: 'Active',
    },
    {
        date: '10/11/2026',
        clockIn: '09:10 AM',
        clockOut: '05:40 PM',
        activeHours: 7.5,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 0,
        status: 'Active',
    },
    {
        date: '11/11/2026',
        clockIn: '09:00 AM',
        clockOut: '06:00 PM',
        activeHours: 8,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 1,
        status: 'Active',
    },
    {
        date: '12/11/2026',
        clockIn: '09:30 AM',
        clockOut: '05:30 PM',
        activeHours: 7,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 0,
        status: 'Active',
    },
    {
        date: '13/11/2026',
        clockIn: '08:30 AM',
        clockOut: '06:30 PM',
        activeHours: 9,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 2,
        status: 'Active',
    },
    {
        date: '14/11/2026',
        clockIn: '-',
        clockOut: '-',
        activeHours: 0,
        breakHours: 0,
        breakCount: 0,
        overtimeHours: 0,
        status: 'Inactive',
    },
    {
        date: '15/11/2026',
        clockIn: '09:00 AM',
        clockOut: '06:00 PM',
        activeHours: 8,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 1,
        status: 'Active',
    },
    {
        date: '16/11/2026',
        clockIn: '09:00 AM',
        clockOut: '05:30 PM',
        activeHours: 7.5,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 0,
        status: 'Active',
    },
    {
        date: '17/11/2026',
        clockIn: '08:50 AM',
        clockOut: '06:20 PM',
        activeHours: 8.5,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 1.5,
        status: 'Active',
    },
    {
        date: '18/11/2026',
        clockIn: '09:15 AM',
        clockOut: '06:00 PM',
        activeHours: 7.75,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 0,
        status: 'Active',
    },
    {
        date: '19/11/2026',
        clockIn: '09:00 AM',
        clockOut: '06:00 PM',
        activeHours: 8,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 1,
        status: 'Active',
    },
    {
        date: '20/11/2026',
        clockIn: '09:00 AM',
        clockOut: '05:00 PM',
        activeHours: 7,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 0,
        status: 'Active',
    },
    {
        date: '21/11/2026',
        clockIn: '-',
        clockOut: '-',
        activeHours: 0,
        breakHours: 0,
        breakCount: 0,
        overtimeHours: 0,
        status: 'Inactive',
    },
    {
        date: '22/11/2026',
        clockIn: '09:00 AM',
        clockOut: '06:00 PM',
        activeHours: 8,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 1,
        status: 'Active',
    },
    {
        date: '23/11/2026',
        clockIn: '08:45 AM',
        clockOut: '06:15 PM',
        activeHours: 8.5,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 1.5,
        status: 'Active',
    },
    {
        date: '24/11/2026',
        clockIn: '09:00 AM',
        clockOut: '05:30 PM',
        activeHours: 7.5,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 0,
        status: 'Active',
    },
    {
        date: '25/11/2026',
        clockIn: '09:00 AM',
        clockOut: '06:00 PM',
        activeHours: 8,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 1,
        status: 'Active',
    },
    {
        date: '26/11/2026',
        clockIn: '09:00 AM',
        clockOut: '06:00 PM',
        activeHours: 8,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 1,
        status: 'Active',
    },
    {
        date: '27/11/2026',
        clockIn: '09:00 AM',
        clockOut: '06:00 PM',
        activeHours: 8,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 1,
        status: 'Active',
    },
    {
        date: '28/11/2026',
        clockIn: '-',
        clockOut: '-',
        activeHours: 0,
        breakHours: 0,
        breakCount: 0,
        overtimeHours: 0,
        status: 'Inactive',
    },
    {
        date: '29/11/2026',
        clockIn: '09:00 AM',
        clockOut: '06:00 PM',
        activeHours: 8,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 1,
        status: 'Active',
    },
    {
        date: '30/11/2026',
        clockIn: '09:00 AM',
        clockOut: '06:00 PM',
        activeHours: 8,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 1,
        status: 'Active',
    },
    {
        date: '01/12/2026',
        clockIn: '09:00 AM',
        clockOut: '06:00 PM',
        activeHours: 8,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 1,
        status: 'Active',
    },
    {
        date: '02/12/2026',
        clockIn: '09:00 AM',
        clockOut: '02:00 PM',
        activeHours: 4.5,
        breakHours: 0.5,
        breakCount: 1,
        overtimeHours: 0,
        status: 'Active',
    },
    {
        date: '03/12/2026',
        clockIn: '09:00 AM',
        clockOut: '04:30 PM',
        activeHours: 6.5,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 0,
        status: 'Active',
    },
    {
        date: '04/12/2026',
        clockIn: '09:00 AM',
        clockOut: '06:00 PM',
        activeHours: 8,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 1,
        status: 'Active',
    },
    {
        date: '05/12/2026',
        clockIn: '-',
        clockOut: '-',
        activeHours: 0,
        breakHours: 0,
        breakCount: 0,
        overtimeHours: 0,
        status: 'Inactive',
    },
    {
        date: '06/12/2026',
        clockIn: '09:00 AM',
        clockOut: '06:00 PM',
        activeHours: 8,
        breakHours: 1,
        breakCount: 2,
        overtimeHours: 1,
        status: 'Active',
    },
    {
        date: '07/12/2026',
        clockIn: '09:00 AM',
        clockOut: '02:00 PM',
        activeHours: 4.5,
        breakHours: 0.5,
        breakCount: 1,
        overtimeHours: 0,
        status: 'Active',
    },
];


// Date Range

export function getPeriodRange(
    period: Period,
    customStartStr: string,
    customEndStr: string,
    baseDate: Date = new Date()
): { start: Date; end: Date } | null {
    const today = startOfDay(baseDate);

    switch (period) {
        case 'last7days':
            return {
                start: startOfDay(subDays(today, 6)),
                end: endOfDay(today),
            };

        case 'thismonth':
            return {
                start: startOfDay(startOfMonth(today)),
                end: endOfDay(endOfMonth(today)),
            };

        case 'last30days':
            return {
                start: startOfDay(subDays(today, 29)),
                end: endOfDay(today),
            };

        case 'custom': {
            if (!customStartStr || !customEndStr) return null;

            const start = parseAttendanceDate(customStartStr);
            const end = parseAttendanceDate(customEndStr);

            if (
                !isValid(start) ||
                !isValid(end) ||
                start > end
            ) {
                return null;
            }

            return {
                start: startOfDay(start),
                end: endOfDay(end),
            };
        }

        default:
            return null;
    }
}

// Filter Attendance

export function getFilteredAttendance(
    period: Period,
    startDate: string,
    endDate: string,
    baseDate: Date = new Date()
): WorkEntry[] {
    const range = getPeriodRange(
        period,
        startDate,
        endDate,
        baseDate
    );

    if (!range) return [];

    return sampleWorkEntries.filter((entry) => {
        const date = parseAttendanceDate(entry.date);

        return (
            isValid(date) &&
            date >= range.start &&
            date <= range.end
        );
    });
}

// Calculate Summary

export function calculateAttendanceSummary(
    entries: WorkEntry[]
): AttendanceHoursSummary {
    const activeHours = entries.reduce(
        (sum, entry) => sum + entry.activeHours,
        0
    );

    const breakHours = entries.reduce(
        (sum, entry) => sum + entry.breakHours,
        0
    );

    const overtimeHours = entries.reduce(
        (sum, entry) => sum + entry.overtimeHours,
        0
    );

    return {
        totalHours: activeHours + breakHours,
        activeHours,
        breakHours,
        overtimeHours,
    };
}

// Build Chart Series

export function buildSeriesForRange(
    start: Date,
    end: Date,
    entries: WorkEntry[],
    labelFormat: 'weekday' | 'monthDay' = 'monthDay',
    maxDays = 90
): WorkingHoursData[] {
    const entryMap = new Map(
        entries.map((item) => [item.date, item])
    );

    const days = eachDayOfInterval({
        start: startOfDay(start),
        end: startOfDay(end),
    }).slice(0, maxDays);

    return days.map((date) => {
        const entryDate = [
            String(date.getDate()).padStart(2, '0'),
            String(date.getMonth() + 1).padStart(2, '0'),
            date.getFullYear(),
        ].join('/');

        const match = entryMap.get(entryDate);

        return {
            day:
                labelFormat === 'weekday'
                    ? formatWeekday(date)
                    : formatMonthDay(date),

            activeHours: match?.activeHours ?? 0,
            breakHours: match?.breakHours ?? 0,
            overtimeHours: match?.overtimeHours ?? 0,
        };
    });
}

// Format Hours

export const formatHours = (hours: number): string => {
    const totalMinutes = Math.round(hours * 60);

    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;

    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};
