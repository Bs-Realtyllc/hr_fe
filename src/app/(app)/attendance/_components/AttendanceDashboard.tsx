'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { calculateAttendanceSummary, formatHours, getFilteredAttendance } from '@/features/attendance/api/attendanceMockData';
import Tabs from '@/components/ui/Tabs';
import MaskIcon from '@/components/ui/MaskIcon';
import MonthCalendar from '@/components/ui/MonthCalendar';
import { format } from 'date-fns';
import AttendanceSummary from '@/features/attendance/components/AttendanceSummary';
import { WorkHoursChart } from '@/features/attendance/components/WorkHoursChart';
import AttendanceLogs from '@/features/attendance/components/AttendanceLogs';
import { Period } from '@/features/attendance/types/attendance.types';
import { useAttendance } from '@/features/attendance/hooks/useAttendance';

export default function AttendanceDashboard() {
    const [period, setPeriod] = useState<Period>('last7days');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [activeCalendar, setActiveCalendar] = useState<
        'start' | 'end' | null
    >(null);
    const [startCalendarDate, setStartCalendarDate] = useState(new Date());
    const [endCalendarDate, setEndCalendarDate] = useState(new Date());

    const dateRangeRef = useRef<HTMLDivElement>(null);

    const { entries, loading, error } = useAttendance();

    console.log(entries)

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

    const filteredEntries = useMemo(
        () => getFilteredAttendance(period, startDate, endDate),
        [period, startDate, endDate]
    );

    const summary = useMemo(
        () => calculateAttendanceSummary(filteredEntries),
        [filteredEntries]
    );

    const attendanceSummary = [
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

    return (
        <div className="space-y-6">

            {/* Date Filters */}
            <div className=''>
                <Tabs
                    activeTab={period}
                    onChange={(newTab) => setPeriod(newTab as Period)}
                    tabs={[
                        { label: "Last 7 Days", value: "last7days", },
                        { label: "This Month", value: "thismonth", },
                        { label: "Last 30 Days", value: "last30days" },
                        { label: "Custom Range", value: "custom", },

                    ]}
                />

                {/* Custom Date Range */}
                {period === 'custom' && (
                    <div
                        ref={dateRangeRef}
                        className=" top-full mt-5 ml-40 z-40 flex gap-4 w-[388px] rounded-lg p-6 bg-(--soft-white-light)">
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
                                            selectedDate={
                                                startDate
                                                    ? new Date(`${startDate}T00:00:00`)
                                                    : new Date()
                                            }
                                            onDateChange={(date) => {
                                                // Month navigation
                                                if (
                                                    date.getDate() === startCalendarDate.getDate() &&
                                                    date.getMonth() !== startCalendarDate.getMonth()
                                                ) {
                                                    setStartCalendarDate(date);
                                                    return;
                                                }

                                                // Date selection
                                                const formatted = format(date, 'dd/MM/yyyy');

                                                setStartDate(formatted);
                                                setStartCalendarDate(date);
                                                setActiveCalendar(null);

                                                if (endDate && formatted > endDate) {
                                                    setEndDate('');
                                                }
                                            }}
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
                                            selectedDate={
                                                endDate
                                                    ? new Date(`${endDate}T00:00:00`)
                                                    : new Date(`${startDate}T00:00:00`)
                                            }
                                            minDate={new Date(`${startDate}T00:00:00`)}
                                            onDateChange={(date) => {
                                                // Month navigation
                                                if (
                                                    date.getDate() === endCalendarDate.getDate() &&
                                                    date.getMonth() !== endCalendarDate.getMonth()
                                                ) {
                                                    setEndCalendarDate(date);
                                                    return;
                                                }

                                                // Date selection
                                                setEndDate(format(date, 'dd/MM/yyyy'));
                                                setEndCalendarDate(date);
                                                setActiveCalendar(null);
                                            }}
                                        />
                                    </div>
                                )}
                            </div>
                        </div>
                    </div >
                )
                }
            </div >

            {/* Summary Cards */}
            <AttendanceSummary items={attendanceSummary} />

            {/* Working Hours Chart */}
            < WorkHoursChart
                period={period}
                startDate={startDate}
                endDate={endDate}
                entries={filteredEntries}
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
