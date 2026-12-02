'use client'
import React from 'react'

export const WorkHours = () => {

    const cardClass = 'w-full bg-(--soft-white-light) rounded-lg p-4 space-y-3 md:w-[270px] lg:w-[270px]'
    const hrsClass = 'text-[32px] font-semibold text-(--gray-darker)';
    const pClass = 'text-[14px] font-medium text-(--gray-normal-hover)';
    return (
        <div className='w-full flex justify-between flex-wrap gap-4'>

            <div className={`${cardClass}`}>
                <h4 className={`${pClass}`}>Total Hours</h4>
                <h1 className={`${hrsClass}`}>82:00 hrs</h1>
                <p className={`${pClass}`}>Total time from clock in to clock out</p>
            </div>
            <div className={`${cardClass}`}>
                <h4 className={`${pClass}`}>Active Hours</h4>
                <h1 className={`${hrsClass}`}>76:00 hrs</h1>
                <p className={`${pClass}`}>Working hours (excluding break)</p>
            </div>
            <div className={`${cardClass}`}>
                <h4 className={`${pClass}`}>Break Hours</h4>
                <h1 className={`${hrsClass}`}>06:00 hrs</h1>
                <p className={`${pClass}`}>Total break duration</p>
            </div>
            <div className={`${cardClass}`}>
                <h4 className={`${pClass}`}>Overtime Hours</h4>
                <h1 className={`${hrsClass}`}>04:00 hrs</h1>
                <p className={`${pClass}`}>Total time from clock in to clock out</p>
            </div>

        </div>
    )
}

