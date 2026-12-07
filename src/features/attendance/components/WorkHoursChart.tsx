'use client';

import { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Rectangle,
} from 'recharts';
import {
  buildSeriesForRange,
  getPeriodRange,
  sampleWorkEntries,
} from '../api/attendanceMockData';
import { WorkHoursChartProps, WorkingHoursData } from '../types/attendance.types';

export type { WorkingHoursData };

interface DynamicRadiusBarProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fill?: string;
}

const DynamicRadiusBar = ({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  fill,
}: DynamicRadiusBarProps) => {
  if (width <= 0 || height <= 0) {
    return null;
  }
  const targetRadius = Math.min(4, Math.max(2, width * 0.05 + 1.5));
  const r = Math.min(targetRadius, width / 2, height / 2);

  const d = [
    `M ${x},${y + height}`,
    `L ${x},${y + r}`,
    `Q ${x},${y} ${x + r},${y}`,
    `L ${x + width - r},${y}`,
    `Q ${x + width},${y} ${x + width},${y + r}`,
    `L ${x + width},${y + height}`,
    'Z',
  ].join(' ');

  return <path d={d} fill={fill} />;
};

export const WorkHoursChart = ({
  data,
  entries = sampleWorkEntries,
  period = 'last7days',
  startDate = '',
  endDate = '',
  title = 'Working Hours Overview',
}: WorkHoursChartProps) => {
  const chartData = useMemo((): WorkingHoursData[] => {
    if (data) return data;

    const range = getPeriodRange(period, startDate, endDate);
    if (!range) {
      const fallback = getPeriodRange('last7days', '', '');
      return fallback
        ? buildSeriesForRange(fallback.start, fallback.end, entries, 'weekday')
        : [];
    }
    return buildSeriesForRange(
      range.start,
      range.end,
      entries,
      period === 'last7days' ? 'weekday' : 'monthDay'
    );
  }, [data, entries, period, startDate, endDate]);

  const xAxisInterval = Math.max(0, Math.ceil(chartData.length / 12) - 1);

  return (
    <div className="w-full bg-(--soft-white-light) rounded-lg p-4 space-y-5">
      {/* Chart Header */}
      <div className="flex justify-between gap-2">
        <div>
          <h3 className="text-[16px] font-semibold text-(--neutral-normal)">{title}</h3>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1">
            <div className="h-2.5 w-2.5 rounded-xs bg-(--success-normal)" />
            <span className='text-[11px] font-medium text-(--gray-dark-active)'>Active hours</span>
          </div>

          <div className="flex items-center gap-1">
            <div className="h-2.5 w-2.5 rounded-xs bg-(--blue-sky)" />
            <span className='text-[11px] font-medium text-(--gray-dark-active)'>Break hours</span>
          </div>
        </div>
      </div>

      {/* Bar Chart */}
      <div className="h-[253px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{
              top: 10,
              right: 2,
              left: -15,
              bottom: 0,
            }}
            barGap={1}
            barCategoryGap="20%"
          >
            <CartesianGrid
              vertical={false}
              stroke="#D9DDE0"
            />
            <XAxis
              dataKey="day"
              axisLine={false}
              tickLine={false}
              tick={{
                fontSize: 14,
                fontWeight: 500,
                fill: '#545657',
              }}
              interval={xAxisInterval}
            />

            <YAxis
              domain={[0, 10]}
              ticks={[0, 2, 4, 6, 8, 10]}
              axisLine={false}
              tickLine={false}
              tick={{
                fontSize: 14,
                fontWeight: 500,
                fill: '#545657',
              }}
              tickFormatter={(value) => `${value} hrs`}
            />

            <Tooltip
              cursor={false}
              formatter={(value, name) => [
                `${value} hrs`,
                name,
              ]}
              contentStyle={{
                borderRadius: '6px',
                border: '1px solid #E5E7EB',
                fontSize: '11px',
              }}
            />

            <Bar
              dataKey="activeHours"
              name="Active hours"
              fill="var(--success-normal)"
              maxBarSize={50}
              shape={<DynamicRadiusBar />}
              activeBar={false}
            />

            <Bar
              dataKey="breakHours"
              name="Break hours"
              fill="var(--blue-sky)"
              maxBarSize={50}
              shape={<DynamicRadiusBar />}
              activeBar={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};