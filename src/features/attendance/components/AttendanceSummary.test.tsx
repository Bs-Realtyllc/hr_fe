
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import AttendanceSummary from './AttendanceSummary';
import type { AttendanceSummaryItem } from '../types/attendance.types';

describe('AttendanceSummary', () => {
    const mockItems: AttendanceSummaryItem[] = [
        {
            title: 'Total Hours',
            value: '40 hrs',
            description: 'Total time from clock in to clock out',
        },
        {
            title: 'Active Hours',
            value: '35 hrs',
            description: 'Working hours (excluding break)',
        },
        {
            title: 'Break Hours',
            value: '5 hrs',
            description: 'Total break duration',
        },
    ];

    // 1. Render all summary items
    it('renders all attendance summary items', () => {
        render(<AttendanceSummary items={mockItems} />);

        expect(screen.getByText('Total Hours')).toBeInTheDocument();
        expect(screen.getByText('Active Hours')).toBeInTheDocument();
        expect(screen.getByText('Break Hours')).toBeInTheDocument();
    });

    // 2. Display correct values
    it('displays the correct values for each item', () => {
        render(<AttendanceSummary items={mockItems} />);

        expect(screen.getByText('40 hrs')).toBeInTheDocument();
        expect(screen.getByText('35 hrs')).toBeInTheDocument();
        expect(screen.getByText('5 hrs')).toBeInTheDocument();
    });

    // 3. Display descriptions
    it('displays descriptions for each item', () => {
        render(<AttendanceSummary items={mockItems} />);

        expect(
            screen.getByText('Total time from clock in to clock out')
        ).toBeInTheDocument();

        expect(
            screen.getByText('Working hours (excluding break)')
        ).toBeInTheDocument();

        expect(
            screen.getByText('Total break duration')
        ).toBeInTheDocument();
    });

    // 4. Render the correct number of cards
    it('renders the correct number of summary cards', () => {
        const { container } = render(
            <AttendanceSummary items={mockItems} />
        );

        const cards = container.querySelectorAll(
            '.bg-\\(--soft-white-light\\)'
        );

        expect(cards).toHaveLength(3);
    });

    it('renders without errors when items array is empty', () => {
        const { container } = render(
            <AttendanceSummary items={[]} />
        );

        expect(container.firstChild).toBeInTheDocument();
        expect(container.firstChild?.childNodes).toHaveLength(0);
    });
});
