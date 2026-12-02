'use client'
import React from 'react'

export const AttendanceLogs = () => {
    return (
        <div className=' bg-(--soft-white-light) rounded-lg p-4 space-y-5'>
            <h1 className='text-[16px] font-semibold text-[#111827]'>Detailed Attendance Logs</h1>

            <table>
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Clock In</th>
                        <th>Clock Out</th>
                        <th>Break</th>
                        <th>Active Hours</th>
                        <th>Overtime</th>
                        <th>Total Hours</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>Sun 2026</td>
                        <td>09:00 AM</td>
                        <td>06:00 AM</td>
                        <td>01:00 hr(2 breaks)</td>
                        <td>08:00 hrs</td>
                        <td>01:00 hrs</td>
                        <td>09:00 hrs</td>
                        <td>Active</td>
                    </tr>
                    <tr>
                        <td>Sun 2026</td>
                        <td>09:00 AM</td>
                        <td>06:00 AM</td>
                        <td>01:00 hr(2 breaks)</td>
                        <td>08:00 hrs</td>
                        <td>01:00 hrs</td>
                        <td>09:00 hrs</td>
                        <td>Active</td>
                    </tr>
                    <tr>
                        <td>Sun 2026</td>
                        <td>09:00 AM</td>
                        <td>06:00 AM</td>
                        <td>01:00 hr(2 breaks)</td>
                        <td>08:00 hrs</td>
                        <td>01:00 hrs</td>
                        <td>09:00 hrs</td>
                        <td>Active</td>
                    </tr>
                </tbody>
            </table>
        </div>
    )
}
