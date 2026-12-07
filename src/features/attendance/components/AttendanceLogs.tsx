
'use client';
import { format, parse } from 'date-fns';
import {
    formatHours,
    getFilteredAttendance,
} from '../api/attendanceMockData';
import { AttendanceLogsProps } from '../types/attendance.types';

const columns = [
    'Date',
    'Clock In',
    'Clock Out',
    'Break',
    'Active Hours',
    'Overtime',
    'Total Hours',
    'Status',
];

export default function AttendanceLogs({
    period,
    startDate,
    endDate,
}: AttendanceLogsProps) {
    const logs = getFilteredAttendance(
        period,
        startDate,
        endDate
    );
    return (
        <div className="rounded-lg bg-(--soft-white-light) p-4 space-y-5 ">
            <h3 className="text-[16px] font-semibold text-(--charcoal-normal) tracking-[0.15px] leading-6">
                Detailed Attendance Logs
            </h3>

            <div className="overflow-x-auto ">
                <table className="w-full ">
                    <thead >
                        <tr className=" bg-(--soft-white-normal)">
                            {columns.map((column) => (
                                <th key={column} className="px-2 py-3 text-[14px] font-semibold text-(--gray-dark-active) mb-1">
                                    {column}
                                </th>
                            ))}
                        </tr>
                    </thead>

                    <tbody>
                        {logs.length > 0 ? (
                            logs.map((log) => {
                                const date = parse(
                                    log.date,
                                    'dd/MM/yyyy',
                                    new Date()
                                );

                                const hasAttendance =
                                    log.status === 'Active';

                                return (
                                    <tr
                                        key={log.date}
                                        className=""
                                    >
                                        <td className="whitespace-nowrap text-[16px] font-medium text-(--gray-darker)">
                                            {format(date, 'EEE, MMM dd, yyyy')}
                                        </td>

                                        <td className="text-[16px] font-medium text-(--gray-normal-active)">
                                            {log.clockIn}
                                        </td>

                                        <td className="text-[16px] font-medium text-(--gray-normal-active)">
                                            {log.clockOut}
                                        </td>

                                        <td className="whitespace-nowrap text-[16px] font-medium text-(--gray-normal-active)">
                                            {hasAttendance
                                                ? `${formatHours(log.breakHours)} hr (${log.breakCount} breaks)`
                                                : '-'}
                                        </td>

                                        <td className="text-[16px] font-medium text-(--gray-normal-active)">
                                            {hasAttendance
                                                ? `${formatHours(log.activeHours)} hrs`
                                                : '-'}
                                        </td>

                                        <td className="text-[16px] font-medium text-(--gray-normal-active)">
                                            {hasAttendance
                                                ? `${formatHours(log.overtimeHours)} hr`
                                                : '-'}
                                        </td>

                                        <td className="text-[16px] font-medium text-(--gray-normal-active)">
                                            {hasAttendance
                                                ? `${formatHours(log.activeHours + log.breakHours)} hrs`
                                                : '-'}
                                        </td>

                                        <td className="">
                                            <div className={`rounded-full px-3 py-1 flex gap-1 items-center ${log.status === 'Active'
                                                ? 'bg-(--success-light-hover)'
                                                : 'bg-(--gray-light-hover)'
                                                }`}>
                                                <span className={`rounded-full h-1.5 w-1.5 ${log.status === 'Active'
                                                    ? 'bg-(--success-normal)'
                                                    : 'bg-(--gray-normal)'
                                                    }`}></span>
                                                <span
                                                    className={` text-[12px] font-medium leading-4 ${log.status === 'Active'
                                                        ? ' text-(--success-normal)'
                                                        : ' text-(--gray-normal)'
                                                        }`}
                                                >
                                                    {log.status}
                                                </span>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })
                        ) : (
                            <tr>
                                <td
                                    colSpan={8}
                                    className="py-8 text-center text-(--gray-normal)"
                                >
                                    No attendance records found.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div >
    );
}
