'use client';

import { useMemo, useRef, useEffect } from 'react';
import {
    format,
    startOfMonth,
    endOfMonth,
    eachDayOfInterval,
    addMonths,
    isToday,
    isSameDay,
    startOfDay,
    isBefore,
} from 'date-fns';

import MaskIcon from '@/components/ui/MaskIcon';

interface MonthDropdownCalendarProps {
    currentDate: Date;
    selectedDate: Date;
    onDateChange: (date: Date) => void;
    minDate?: Date;
}

const WEEKDAYS = [
    'Mon',
    'Tue',
    'Wed',
    'Thu',
    'Fri',
    'Sat',
    'Sun',
];

export default function MonthCalendar({
    currentDate,
    selectedDate,
    onDateChange,
    minDate,
}: MonthDropdownCalendarProps) {
    const dropdownRef = useRef<HTMLDivElement>(null);

    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);

    const days = eachDayOfInterval({
        start: monthStart,
        end: monthEnd,
    });

    // Monday-first calendar offset
    const startOffset = (monthStart.getDay() + 6) % 7;

    const emptyDays = Array.from(
        { length: startOffset },
        (_, index) => index
    );

    // Navigate months
    const handlePreviousMonth = () => {
        onDateChange(addMonths(currentDate, -1));
    };

    const handleNextMonth = () => {
        onDateChange(addMonths(currentDate, 1));
    };

    // Select date
    const handleDateSelect = (date: Date) => {
        onDateChange(date);
    };

    return (
        <div
            ref={dropdownRef}
            className="absolute left-1/2 -translate-x-1/2 mt-(--space-12) bg-(--soft-white-light) rounded-(--radius-md) shadow-(--shadow-sm) p-(--space-16) z-50"
        >
            <div className="flex flex-col gap-(--space-12) w-(--calendar-month-picker-width)">

                {/* Month switcher */}
                <div className="flex items-center justify-between">

                    <button
                        type="button"
                        onClick={handlePreviousMonth}
                        aria-label="Previous month"
                        className="flex items-center cursor-pointer"
                    >
                        <MaskIcon
                            src="/icons/chevron-left.svg"
                            color="var(--gray-dark-hover)"
                            size={16}
                        />
                    </button>

                    <span className="text-(length:--title-md-size) font-semibold leading-(--title-md-leading) tracking-(--title-md-tracking) text-(--gray-darker)">
                        {format(currentDate, 'MMMM yyyy')}
                    </span>

                    <button
                        type="button"
                        onClick={handleNextMonth}
                        aria-label="Next month"
                        className="flex items-center cursor-pointer"
                    >
                        <MaskIcon
                            src="/icons/chevron-right.svg"
                            color="var(--gray-dark-hover)"
                            size={16}
                        />
                    </button>

                </div>

                <div className="flex flex-col gap-(--space-8)">

                    {/* Weekdays - Monday first */}
                    <div className="grid grid-cols-7">
                        {WEEKDAYS.map(day => (
                            <div
                                key={day}
                                className="text-center text-(length:--body-md-size) font-medium leading-(--body-md-leading) text-(--gray-dark-hover)"
                            >
                                {day}
                            </div>
                        ))}
                    </div>

                    {/* Calendar days */}
                    <div className="grid grid-cols-7">

                        {/* Empty spaces before first day */}
                        {emptyDays.map(index => (
                            <div
                                key={`empty-${index}`}
                                className="size-(--space-32)"
                            />
                        ))}

                        {/* Month dates */}
                        {days.map(date => {
                            const today = isToday(date);
                            const selected = isSameDay(
                                selectedDate,
                                date
                            );
                            const isDisabled = minDate
                                ? isBefore(date, startOfDay(minDate))
                                : false;

                            return (
                                <button
                                    key={date.toISOString()}
                                    type="button"
                                    onClick={() => handleDateSelect(date)}
                                    aria-pressed={selected}
                                    aria-current={today ? 'date' : undefined}
                                    disabled={isDisabled}
                                    className={`
                                        size-(--space-32)
                                        text-(length:--body-md-size)
                                        font-medium
                                        leading-(--body-md-leading)
                                        text-(--gray-dark)
                                        flex justify-center items-center
                                        rounded-(--radius-full)
                                        cursor-pointer
                                        transition-colors
                                        ${today
                                            ? 'border border-(--blue-dark-normal)'
                                            : 'hover:bg-(--blue-sky-light)'
                                        }
                                        ${selected
                                            ? 'bg-(--blue-sky-light) font-semibold'
                                            : ''
                                        }
                                    `}
                                >
                                    {format(date, 'd')}
                                </button>
                            );
                        })}

                    </div>
                </div>
            </div>
        </div>
    );
}
