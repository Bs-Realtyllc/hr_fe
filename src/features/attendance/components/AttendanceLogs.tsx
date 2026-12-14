'use client';
import { format, parse } from 'date-fns';
import {
    getFilteredAttendance,
} from '../api/attendanceMockData';
import { AttendanceLogsProps } from '../types/attendance.types';
import SearchBox from '@/components/ui/SearchBox';
import { BSRealtyDropdown } from '@bsrealtyllc/design-system';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { formatHours } from '../utils';
import { Table, TableColumn } from '@/components/ui/Table';

type AttendanceLog = ReturnType<typeof getFilteredAttendance>[number];

const attendanceColumns: TableColumn<AttendanceLog>[] = [
    {
        key: 'date',
        title: 'Date',
        render: (row) => {
            const date = parse(row.date, 'dd/MM/yyyy', new Date());
            return format(date, 'EEE, MMM dd, yyyy');
        },
    },
    {
        key: 'clockIn',
        title: 'Clock In',
    },
    {
        key: 'clockOut',
        title: 'Clock Out',
    },
    {
        key: 'breakHours',
        title: 'Break',
        render: (row) =>
            row.status === 'Active'
                ? `${formatHours(row.breakHours)} hr (${row.breakCount} breaks)`
                : '-',
    },
    {
        key: 'activeHours',
        title: 'Active Hours',
        render: (row) =>
            row.status === 'Active'
                ? `${formatHours(row.activeHours)} hrs`
                : '-',
    },
    {
        key: 'overtimeHours',
        title: 'Overtime',
        render: (row) =>
            row.status === 'Active'
                ? `${formatHours(row.overtimeHours)} hr`
                : '-',
    },
    {
        key: 'totalHours',
        title: 'Total Hours',
        render: (row) =>
            row.status === 'Active'
                ? `${formatHours(row.activeHours + row.breakHours)} hrs`
                : '-',
    },
    {
        key: 'status',
        title: 'Status',
        align: 'center',
        render: (row) => (
            <div
                className={`mx-auto flex w-fit items-center justify-center gap-1 rounded-full px-3 py-1 ${row.status === 'Active'
                    ? 'bg-(--success-light-hover)'
                    : 'bg-(--gray-light-hover)'
                    }`}
            >
                <span
                    className={`h-1.5 w-1.5 rounded-full ${row.status === 'Active'
                        ? 'bg-(--success-normal)'
                        : 'bg-(--gray-normal)'
                        }`}
                />

                <span
                    className={`text-[12px] font-medium leading-4 ${row.status === 'Active'
                        ? 'text-(--success-normal)'
                        : 'text-(--gray-normal)'
                        }`}
                >
                    {row.status}
                </span>
            </div>
        ),
    },
];

interface Department {
    id: number;
    name: string;
}

export default function AttendanceLogs({
    period,
    startDate,
    endDate,
}: AttendanceLogsProps) {
    const { user } = useAuth();
    const isAdmin = user?.role === 'admin';
    const [departments, setDepartments] = useState<Department[]>([]);
    const [department, setDepartment] = useState('');
    const [status, setStatus] = useState('');
    const [search, setSearch] = useState('');

    const logs = getFilteredAttendance(
        period,
        startDate,
        endDate
    );

    useEffect(() => {
        const fetchDepartments = async () => {
            try {
                const response = await api.get<Department[]>('/departments');
                setDepartments(response);
            } catch (error) {
                console.error('Failed to fetch departments:', error);
            }
        };
        fetchDepartments();
    }, []);

    const departmentOptions = departments?.map((dep) => ({
        label: dep.name,
        value: String(dep.id),
    }));

    const statusOptions = [
        { label: 'Active', value: 'active' },
        { label: 'Inactive', value: 'inactive' },
        { label: 'On Leave', value: 'on_leave' },
        { label: 'Terminated', value: 'terminated' },
    ];
    return (
        <div className="rounded-lg bg-(--soft-white-light) p-4 space-y-5 ">
            <div className='flex justify-between'>
                <h3 className="text-[16px] font-semibold text-(--charcoal-normal) tracking-[0.15px] leading-6">
                    Detailed Attendance Logs
                </h3>

                {
                    isAdmin &&
                    (
                        <div className='flex gap-2'>
                            <SearchBox
                                className="lg:w-[265px]"
                                value={search}
                                onChange={setSearch}
                                placeholder="Search by employee name or ID..."
                            />

                            <BSRealtyDropdown
                                placeholder='Department'
                                className='w-[185px]!'
                                options={departmentOptions}
                                value={department}
                                onChange={(value) => setDepartment(value)}
                            />

                            <BSRealtyDropdown
                                placeholder='Status'
                                className='w-[158px]!'
                                options={statusOptions}
                                value={status}
                                onChange={(value) => setStatus(value)}
                            />
                        </div>
                    )
                }
            </div>

            {/* <div className="overflow-x-auto ">
                <table className="w-full border-separate border-spacing-y-2 ">

                    <thead>
                        <tr className=" bg-(--soft-white-normal)">
                            {columns.map((column) => (
                                <th key={column} className="text-[14px] font-semibold text-(--gray-dark-active) py-2 h-11">
                                    {column}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody aria-hidden="true" className="h-2 block"></tbody>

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

                                        <td>
                                            <div className={`mx-auto w-fit h-full   rounded-full px-3 py-1 flex gap-1 items-center justify-center ${log.status === 'Active'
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
            </div> */}

            {/* Table component */}
            <Table
                columns={attendanceColumns}
                data={logs}
                rowKey='date'
                emptyMessage="No attendance records found."
            />
        </div >
    );
}
