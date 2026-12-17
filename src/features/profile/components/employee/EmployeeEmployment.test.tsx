import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import EmployeeEmployment from './EmployeeEmployment';
import { profileService } from '@/features/profile/api/profileService';
import { api } from '@/lib/api';
import { showToast } from '@/lib/toast';

vi.mock('@/features/profile/api/profileService', () => ({
    profileService: {
        getProfile: vi.fn(),
        updateProfile: vi.fn(),
    },
}));

vi.mock('@/lib/api', () => ({
    api: {
        get: vi.fn(),
    },
}));

vi.mock('@/lib/toast', () => ({
    showToast: vi.fn(),
}));

vi.mock('@/components/ui/Button/Button', () => ({
    default: ({ children, ...props }: any) => (
        <button {...props}>{children}</button>
    ),
}));

vi.mock('@/components/ui/MaskIcon', () => ({
    default: () => <span data-testid="mask-icon" />,
}));

vi.mock('@bsrealtyllc/design-system', () => ({
    BSRealtyDropdown: ({ value, onChange, options, placeholder }: any) => (
        <select
            aria-label={placeholder}
            value={value}
            onChange={(e) => onChange(e.target.value)}
        >
            <option value="">Select</option>
            {options.map((option: any) => (
                <option key={option.value} value={option.value}>
                    {option.label}
                </option>
            ))}
        </select>
    ),
}));

const mockProfile = {
    employee_id: 'EMP-001',
    designation_id: 2,
    department_id: 3,
    start_date: '2024-01-15',
    work_hours: '40 hours',
    manager_id: 5,
    work_location: 'onsite',
};

const mockDesignations = [
    { id: 2, name: 'Software Developer' },
    { id: 4, name: 'UI Designer' },
];

const mockDepartments = [
    { id: 3, name: 'Engineering' },
    { id: 6, name: 'Human Resources' },
];

const mockEmployees = [
    { id: 5, name: 'Ram Sharma' },
    { id: 7, name: 'Hari Thapa' },
];

const setup = () => {
    vi.mocked(profileService.getProfile).mockResolvedValue(
        mockProfile as any
    );

    vi.mocked(api.get).mockImplementation((url: string) => {
        if (url === '/designations') {
            return Promise.resolve(mockDesignations) as any;
        }

        if (url === '/departments') {
            return Promise.resolve(mockDepartments) as any;
        }

        if (url === '/employees/names/staff') {
            return Promise.resolve(mockEmployees) as any;
        }

        return Promise.resolve([]) as any;
    });
};

describe('EmployeeEmployment', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        setup();

        vi.mocked(profileService.updateProfile).mockResolvedValue(
            {} as any
        );
    });

    it('fetch profile and dropdown data on component mount', async () => {
        render(<EmployeeEmployment />);

        await waitFor(() => {
            expect(profileService.getProfile).toHaveBeenCalledTimes(1);
            expect(api.get).toHaveBeenCalledWith('/designations');
            expect(api.get).toHaveBeenCalledWith('/departments');
            expect(api.get).toHaveBeenCalledWith('/employees/names/staff');
        });
    });

    it('display employment information after loading', async () => {
        render(<EmployeeEmployment />);

        expect(
            await screen.findByDisplayValue('EMP-001')
        ).toBeInTheDocument();

        expect(screen.getByText('Software Developer'))
            .toBeInTheDocument();

        expect(screen.getByText('Engineering'))
            .toBeInTheDocument();

        expect(screen.getByText('2024-01-15'))
            .toBeInTheDocument();

        expect(screen.getByDisplayValue('40 hours'))
            .toBeInTheDocument();
    });

    it('display organization information after loading', async () => {
        render(<EmployeeEmployment />);

        expect(
            await screen.findByText('Ram Sharma')
        ).toBeInTheDocument();

        expect(screen.getByText('onsite'))
            .toBeInTheDocument();
    });

    // Employment Details
    it('disable employment fields initially', async () => {
        render(<EmployeeEmployment />);

        const employmentId = await screen.findByLabelText('Employment ID');

        expect(employmentId).toBeDisabled();
        expect(screen.getByDisplayValue('40 hours')).toBeDisabled();
    });

    it('enable employment fields when Edit is clicked', async () => {
        render(<EmployeeEmployment />);

        const employmentId = await screen.findByLabelText('Employment ID');

        fireEvent.click(screen.getAllByText('Edit')[0]);

        expect(employmentId).toBeEnabled();

        const dropdowns = screen.getAllByRole('combobox');

        expect(dropdowns[0]).toBeEnabled();
        expect(dropdowns[1]).toBeEnabled();
    });

    it('update employment information', async () => {
        render(<EmployeeEmployment />);

        const employmentId = await screen.findByLabelText('Employment ID');

        fireEvent.click(screen.getAllByText('Edit')[0]);

        fireEvent.change(employmentId, {
            target: { value: 'EMP-002' },
        });

        const dropdowns = screen.getAllByRole('combobox');

        expect(dropdowns).toHaveLength(2);

        // Job Title
        fireEvent.change(dropdowns[0], {
            target: { value: '4' },
        });

        // Department
        fireEvent.change(dropdowns[1], {
            target: { value: '6' },
        });

        fireEvent.change(screen.getByDisplayValue('40 hours'), {
            target: { value: '45 hours' },
        });

        fireEvent.click(
            screen.getAllByRole('button', { name: 'Save Changes' })[0]
        );

        await waitFor(() => {
            expect(profileService.updateProfile).toHaveBeenCalledWith(
                expect.objectContaining({
                    employee_id: 'EMP-002',
                    designation_id: 4,
                    department_id: 6,
                    work_hours: '45 hours',
                })
            );
        });

        expect(showToast).toHaveBeenCalledWith(
            'success',
            'Saved Successfully',
            { description: 'Employment details updated successfully' }
        );
    });

    // Organization & Reporting

    it('disable organization fields initially', async () => {
        render(<EmployeeEmployment />);

        await screen.findByText('Ram Sharma');

        expect(
            screen.getByText('Ram Sharma')
        ).toBeInTheDocument();

        expect(
            screen.queryByRole('combobox', { name: 'Select a manager' })
        ).not.toBeInTheDocument();
    });

    it('enable organization fields when Edit is clicked', async () => {
        render(<EmployeeEmployment />);

        await screen.findByText('Ram Sharma');

        fireEvent.click(screen.getAllByText('Edit')[1]);

        expect(
            screen.getByRole('combobox', { name: 'Select a manager' })
        ).toBeEnabled();

        expect(
            screen.getByRole('combobox', {
                name: 'Select a work location',
            })
        ).toBeEnabled();
    });

    it('update organization information', async () => {
        render(<EmployeeEmployment />);

        await screen.findByText('Ram Sharma');

        fireEvent.click(screen.getAllByText('Edit')[1]);

        fireEvent.change(
            screen.getByRole('combobox', { name: 'Select a manager' }),
            { target: { value: '7' } }
        );

        fireEvent.change(
            screen.getByRole('combobox', {
                name: 'Select a work location',
            }),
            { target: { value: 'remote' } }
        );

        fireEvent.click(
            screen.getByRole('button', { name: 'Save Changes' })
        );

        await waitFor(() => {
            expect(profileService.updateProfile).toHaveBeenCalledWith(
                expect.objectContaining({
                    manager_id: 7,
                    work_location: 'remote',
                })
            );
        });

        expect(showToast).toHaveBeenCalledWith(
            'success',
            'Saved Successfully',
            { description: 'Organization details updated successfully' }
        );
    });


});
