
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { WorkHoursChart } from './WorkHoursChart';

// Mock Recharts
vi.mock('recharts', () => ({
    ResponsiveContainer: ({ children }: any) => <div>{children}</div>,
    BarChart: ({ children }: any) => <div data-testid="bar-chart">{children}</div>,
    Bar: () => <div data-testid="bar" />,
    XAxis: () => <div data-testid="x-axis" />,
    YAxis: () => <div data-testid="y-axis" />,
    CartesianGrid: () => <div data-testid="cartesian-grid" />,
    Tooltip: () => <div data-testid="tooltip" />,
}));

describe('WorkHoursChart', () => {

    // 1. Render chart with default props
    it('renders the chart with default title', () => {
        render(<WorkHoursChart />);

        expect(
            screen.getByText('Working Hours Overview')
        ).toBeInTheDocument();
    });

    // 2. Render custom title
    it('renders custom chart title', () => {
        render(<WorkHoursChart title="Monthly Attendance" />);

        expect(
            screen.getByText('Monthly Attendance')
        ).toBeInTheDocument();
    });

    // 3. Render chart elements
    it('renders all chart components', () => {
        render(<WorkHoursChart />);

        expect(screen.getByTestId('bar-chart')).toBeInTheDocument();
        expect(screen.getByTestId('x-axis')).toBeInTheDocument();
        expect(screen.getByTestId('y-axis')).toBeInTheDocument();
        expect(screen.getByTestId('cartesian-grid')).toBeInTheDocument();
        expect(screen.getByTestId('tooltip')).toBeInTheDocument();
    });

    // 4. Render both bars
    it('renders active hours and break hours bars', () => {
        render(<WorkHoursChart />);

        expect(screen.getAllByTestId('bar')).toHaveLength(2);
    });

    // 5. Display chart legends
    it('renders active hours and break hours legends', () => {
        render(<WorkHoursChart />);

        expect(screen.getByText('Active hours')).toBeInTheDocument();
        expect(screen.getByText('Break hours')).toBeInTheDocument();
    });

    // 6. Render with custom data
    it('renders when custom chart data is provided', () => {
        render(
            <WorkHoursChart
                data={[
                    {
                        day: 'Mon',
                        activeHours: 7,
                        breakHours: 1,
                        overtimeHours: 0,
                    },
                    {
                        day: 'Tue',
                        activeHours: 8,
                        breakHours: 0.5,
                        overtimeHours: 0,
                    },
                ]}
            />
        );

        expect(
            screen.getByText('Working Hours Overview')
        ).toBeInTheDocument();
    });

    // 7. Render with clock API data
    it('renders with clock attendance data', () => {
        render(
            <WorkHoursChart
                period="last7days"
                clockData={[
                    {
                        date: '2026-12-07',
                        active_minutes: 420,
                        break_minutes: 60,
                    },
                    {
                        date: '2026-12-08',
                        active_minutes: 480,
                        break_minutes: 30,
                    },
                ]}
            />
        );

        expect(screen.getByTestId('bar-chart')).toBeInTheDocument();
    });

    // 8. Render with custom date range
    it('renders with custom date range', () => {
        render(
            <WorkHoursChart
                period="custom"
                startDate="07/12/2026"
                endDate="12/12/2026"
                clockData={[]}
            />
        );

        expect(screen.getByTestId('bar-chart')).toBeInTheDocument();
    });

});
