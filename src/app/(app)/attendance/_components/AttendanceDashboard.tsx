'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Tabs from '@/components/ui/Tabs';
import MaskIcon from '@/components/ui/MaskIcon';
import MonthCalendar from '@/components/ui/MonthCalendar';
import {
    format,
    isValid,
    startOfMonth,
    subDays,
    parse,
} from 'date-fns';
import AttendanceSummary from '@/features/attendance/components/AttendanceSummary';
import { WorkHoursChart } from '@/features/attendance/components/WorkHoursChart';
import AttendanceLogs from '@/features/attendance/components/AttendanceLogs';
import { Period } from '@/features/attendance/types/attendance.types';
import { useAuth } from '@/contexts/AuthContext';
import { attendanceService } from '@/features/attendance/api/attendanceService';
import { api } from '@/lib/api';
import type {
    ClockStats,
    ClockChartEntry,
} from '@/features/attendance/api/attendanceService';
import { formatHours } from '@/features/attendance/utils';
import Button from '@/components/ui/Button/Button';

interface AdminAttendanceStats {
    total_active: number;
    present_today: number;
    on_leave_today: number;
}

const INITIAL_STATS: ClockStats = {
    total_minutes: 0,
    active_minutes: 0,
    break_minutes: 0,
};

const DATE_FORMAT = 'dd/MM/yyyy';
const API_DATE_FORMAT = 'yyyy-MM-dd';

function getDateRange(
    period: Period,
    startDate: string,
    endDate: string,
) {
    const today = new Date();

    let fromDate: Date;
    let toDate = today;

    switch (period) {
        case 'last7days':
            fromDate = subDays(today, 6);
            break;

        case 'thismonth':
            fromDate = startOfMonth(today);
            break;

        case 'last30days':
            fromDate = subDays(today, 29);
            break;

        case 'custom': {
            if (!startDate || !endDate) return null;

            const start = parse(startDate, DATE_FORMAT, today);
            const end = parse(endDate, DATE_FORMAT, today);

            if (
                !isValid(start) ||
                !isValid(end) ||
                start > end
            ) {
                return null;
            }

            fromDate = start;
            toDate = end;
            break;
        }

        default:
            return null;
    }

    return {
        from: format(fromDate, API_DATE_FORMAT),
        to: format(toDate, API_DATE_FORMAT),
    };
}

export default function AttendanceDashboard() {
    const { user } = useAuth();
    const isAdmin = user?.role === 'admin';
    const [period, setPeriod] = useState<Period>('last7days');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [activeCalendar, setActiveCalendar] = useState<
        'start' | 'end' | null
    >(null);
    const [startCalendarDate, setStartCalendarDate] = useState(new Date());
    const [endCalendarDate, setEndCalendarDate] = useState(new Date());

    const [status, setStatus] = useState<ClockStats>(INITIAL_STATS);
    const [chartData, setChartData] = useState<ClockChartEntry[]>([]);
    const [adminStats, setAdminStats] = useState<AdminAttendanceStats | null>(null);
    const dateRangeRef = useRef<HTMLDivElement>(null);
    const [appliedStartDate, setAppliedStartDate] = useState('');
    const [appliedEndDate, setAppliedEndDate] = useState('');
    const [showCustomRange, setShowCustomRange] = useState(false);

    const dateRange = useMemo(
        () =>
            getDateRange(
                period,
                appliedStartDate,
                appliedEndDate
            ),
        [period, appliedStartDate, appliedEndDate]
    );

    useEffect(() => {
        if (!dateRange) {
            setStatus(INITIAL_STATS);
            setChartData([]);
            return;
        }
        let cancelled = false;

        const fetchAttendanceData = async () => {
            try {
                // Attendance records
                const attendance = await attendanceService.getMyAttendance();
                if (cancelled) return;

                console.log('Attendance Records:', attendance.data);

                // Clock stats
                const stats = await attendanceService.getMyClockStats({
                    from: dateRange.from,
                    to: dateRange.to,
                });
                if (cancelled) return;
                setStatus(stats)

                // Clock chart
                const chart = await attendanceService.getMyClockChart({
                    from: dateRange.from,
                    to: dateRange.to,
                });
                if (cancelled) return;
                setChartData(chart)

            } catch (error) {
                if (!cancelled) {
                    console.error('Attendance API Error:', error);
                }
            }
        };

        fetchAttendanceData();
        return () => {
            cancelled = true;
        };

    }, [dateRange]);

    useEffect(() => {
        if (!isAdmin) return;

        let cancelled = false;

        api.get<AdminAttendanceStats>('/dashboard/stats')
            .then((stats) => {
                if (!cancelled) setAdminStats(stats);
            })
            .catch((error) => {
                if (!cancelled) {
                    console.error('Failed to fetch admin attendance stats:', error);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [isAdmin]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (
                dateRangeRef.current &&
                !dateRangeRef.current.contains(event.target as Node)
            ) {
                setActiveCalendar(null);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);


    const summary = {
        totalHours: Number((status.total_minutes / 60).toFixed(2)),
        activeHours: Number((status.active_minutes / 60).toFixed(2)),
        breakHours: Number((status.break_minutes / 60).toFixed(2)),
        overtimeHours: 0,
    }

    const employeeSummary = [
        {
            title: 'Total Hours',
            value: `${formatHours(summary.totalHours)} hrs`,
            description: 'Total time from clock in to clock out',
        },
        {
            title: 'Active Hours',
            value: `${formatHours(summary.activeHours)} hrs`,
            description: 'Working hours (excluding break)',
        },
        {
            title: 'Break Hours',
            value: `${formatHours(summary.breakHours)} hrs`,
            description: 'Total break duration',
        },
        {
            title: 'Overtime Hours',
            value: `${formatHours(summary.overtimeHours)} hrs`,
            description: 'Total time from clock in to clock out',
        },
    ];

    const adminSummary = [
        {
            title: 'Total Employees',
            value: adminStats ? String(adminStats.total_active) : '—',
        },
        {
            title: 'Active Today',
            value: adminStats ? String(adminStats.present_today) : '—',
        },
        {
            title: 'Leave Today',
            value: adminStats ? String(adminStats.on_leave_today) : '—',
        },
    ]

    // Handle start date selection
    const handleStartDateChange = (date: Date) => {
        if (
            date.getDate() === startCalendarDate.getDate() &&
            (
                date.getMonth() !== startCalendarDate.getMonth() ||
                date.getFullYear() !== startCalendarDate.getFullYear()
            )
        ) {
            setStartCalendarDate(date);
            return;
        }

        const formatted = format(date, DATE_FORMAT);

        setStartDate(formatted);
        setStartCalendarDate(date);
        setActiveCalendar(null);

        // Reset end date if it is before the new start date
        if (endDate) {
            const selectedEnd = parse(endDate, DATE_FORMAT, new Date());

            if (date > selectedEnd) {
                setEndDate('');
            }
        }

        // Keep end calendar from showing an earlier month
        setEndCalendarDate((current) =>
            current < date ? date : current,
        );
    };

    // Handle end date selection
    const handleEndDateChange = (date: Date) => {
        if (
            date.getDate() === startCalendarDate.getDate() &&
            (
                date.getMonth() !== startCalendarDate.getMonth() ||
                date.getFullYear() !== startCalendarDate.getFullYear()
            )
        ) {
            setStartCalendarDate(date);
            return;
        }

        setEndDate(format(date, DATE_FORMAT));
        setEndCalendarDate(date);
        setActiveCalendar(null);
    };

    const selectedStartDate = startDate
        ? parse(startDate, DATE_FORMAT, new Date())
        : new Date();

    const selectedEndDate = endDate
        ? parse(endDate, DATE_FORMAT, new Date())
        : selectedStartDate;

    const handleApplyDateRange = () => {
        if (!startDate || !endDate) return;

        const start = parse(startDate, DATE_FORMAT, new Date());
        const end = parse(endDate, DATE_FORMAT, new Date());

        if (!isValid(start) || !isValid(end) || start > end) {
            return;
        }

        setAppliedStartDate(startDate);
        setAppliedEndDate(endDate);

        setActiveCalendar(null);
        setShowCustomRange(false);
    };

    return (
        <div className="space-y-6">

            {/* Date Filters */}
            <div className='relative'>
                <Tabs
                    activeTab={period}
                    onChange={(newTab) => {
                        const selectedTab = newTab as Period;

                        setPeriod(selectedTab);
                        setActiveCalendar(null);

                        setShowCustomRange(selectedTab === 'custom');
                    }}
                    tabs={[
                        { label: "Last 7 Days", value: "last7days", },
                        { label: "This Month", value: "thismonth", },
                        { label: "Last 30 Days", value: "last30days" },
                        { label: "Custom Range", value: "custom", },

                    ]}
                />

                {/* Custom Date Range */}
                {period === 'custom' && showCustomRange && (
                    <div
                        ref={dateRangeRef}
                        className=" absolute top-full mt-5 lg:ml-40 z-100 rounded-lg p-6 bg-(--soft-white-light) space-y-4 shadow-sm">
                        <div className='flex gap-4'>
                            {/* Start Date */}
                            <div className="flex flex-col gap-2 ">
                                <label className='text-[14px] font-medium text-(--gray-normal-hover)'>Start Date</label>

                                <div className="relative">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setActiveCalendar(
                                                activeCalendar === 'start' ? null : 'start'
                                            )
                                        }
                                        className="flex items-center gap-3 rounded-[5px] border border-[#999999] px-4 py-3"
                                    >
                                        <span>
                                            {startDate || 'dd/mm/yyyy'}
                                        </span>
                                        <MaskIcon src="/icons/calendar.svg" size={20} />
                                    </button>

                                    {activeCalendar === 'start' && (
                                        <div className="absolute right-0 top-full z-50">
                                            <MonthCalendar
                                                currentDate={startCalendarDate}
                                                selectedDate={selectedStartDate}
                                                onDateChange={handleStartDateChange}
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* End Date */}
                            <div className="flex flex-col gap-2">
                                <label className='text-[14px] font-medium text-(--gray-normal-hover)'>End Date</label>

                                <div className="relative">
                                    <button
                                        type="button"
                                        // disabled={!startDate}
                                        onClick={() =>
                                            setActiveCalendar(
                                                activeCalendar === 'end' ? null : 'end'
                                            )
                                        }
                                        className="flex items-center gap-3 rounded-[5px] border border-[#999999] px-4 py-3 "
                                    >
                                        <span>
                                            {endDate || 'dd/mm/yyyy'}
                                        </span>
                                        <MaskIcon src="/icons/calendar.svg" size={20} />
                                    </button>

                                    {activeCalendar === 'end' && (
                                        <div className="absolute right-0 top-full z-50">
                                            <MonthCalendar
                                                currentDate={endCalendarDate}
                                                selectedDate={selectedEndDate}
                                                minDate={selectedStartDate}
                                                onDateChange={handleEndDateChange}
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                        <div className='w-full'>
                            <Button variant='primary' size='xs' className='w-30!'
                                onClick={handleApplyDateRange}
                            >Apply</Button>
                        </div>

                    </div >
                )
                }
            </div >

            {/* Summary Cards */}
            <AttendanceSummary items={isAdmin ? adminSummary : employeeSummary} />

            {/* Working Hours Chart */}
            <WorkHoursChart
                clockData={chartData}
                period={period}
                startDate={startDate}
                endDate={endDate}
            />

            {/* Attendance Logs */}
            <AttendanceLogs
                period={period}
                startDate={startDate}
                endDate={endDate}
            />
        </div >
    );
}
