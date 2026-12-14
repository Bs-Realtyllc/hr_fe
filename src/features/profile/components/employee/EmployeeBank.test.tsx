
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import EmployeeBank from './EmployeeBank';
import { profileService } from '@/features/profile/api/profileService';
import { showToast } from '@/lib/toast';

vi.mock('@/features/profile/api/profileService', () => ({
    profileService: {
        getProfile: vi.fn(),
        updateProfile: vi.fn(),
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
    BSRealtyDropdown: ({ value, onChange, options }: any) => (
        <select
            aria-label="Account Type"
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

const mockBankProfile = {
    account_holder_name: 'Prem Kathayat',
    account_number: '123456789012',
    bank_branch_name: 'Kathmandu Branch',
    account_type: 'saving',
    bank_name: 'Nabil Bank',
};

const setup = () => {
    vi.mocked(profileService.getProfile).mockResolvedValue(
        mockBankProfile as any
    );

    vi.mocked(profileService.updateProfile).mockResolvedValue({} as any);
};

describe('EmployeeBank', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        setup();
    });

    it('fetch bank details when component mounts', async () => {
        render(<EmployeeBank />);

        await waitFor(() => {
            expect(profileService.getProfile).toHaveBeenCalledTimes(1);
        });
    });

    it('display bank information after loading', async () => {
        render(<EmployeeBank />);

        expect(
            await screen.findByDisplayValue('Prem Kathayat')
        ).toBeInTheDocument();

        expect(screen.getByDisplayValue('Nabil Bank')).toBeInTheDocument();
        expect(screen.getByDisplayValue('Kathmandu Branch')).toBeInTheDocument();
        expect(screen.getByText('saving')).toBeInTheDocument();
    });

    it('display masked account number initially', async () => {
        render(<EmployeeBank />);

        expect(
            await screen.findByDisplayValue('123*******12')
        ).toBeInTheDocument();
    });

    it('disable bank fields initially', async () => {
        render(<EmployeeBank />);

        const accountHolder = await screen.findByLabelText(
            'Account Holder Name'
        );

        expect(accountHolder).toBeDisabled();
        expect(screen.getByLabelText('Account Number')).toBeDisabled();
        expect(screen.getByLabelText('Branch Name')).toBeDisabled();
        expect(screen.getByLabelText('Bank Name')).toBeDisabled();

        expect(
            screen.queryByRole('combobox', { name: 'Account Type' })
        ).not.toBeInTheDocument();
    });

    it('enable bank fields when Edit is clicked', async () => {
        render(<EmployeeBank />);

        const accountHolder = await screen.findByLabelText(
            'Account Holder Name'
        );

        fireEvent.click(screen.getByRole('button', { name: /edit/i }));

        expect(accountHolder).toBeEnabled();
        expect(screen.getByLabelText('Account Number')).toBeEnabled();
        expect(screen.getByLabelText('Branch Name')).toBeEnabled();
        expect(screen.getByLabelText('Bank Name')).toBeEnabled();

        expect(
            screen.getByRole('combobox', { name: 'Account Type' })
        ).toBeEnabled();

        expect(
            screen.getByRole('button', { name: 'Save Changes' })
        ).toBeInTheDocument();
    });

    it('focus account holder input when Edit is clicked', async () => {
        render(<EmployeeBank />);

        const accountHolder = await screen.findByLabelText(
            'Account Holder Name'
        );

        fireEvent.click(screen.getByRole('button', { name: /edit/i }));

        await waitFor(() => {
            expect(accountHolder).toHaveFocus();
        });
    });

    it('change bank information fields', async () => {
        render(<EmployeeBank />);

        await screen.findByDisplayValue('Prem Kathayat');

        fireEvent.click(screen.getByRole('button', { name: /edit/i }));

        fireEvent.change(screen.getByLabelText('Account Holder Name'), {
            target: { value: 'New Account Holder' },
        });

        fireEvent.change(screen.getByLabelText('Account Number'), {
            target: { value: '987654321012' },
        });

        fireEvent.change(screen.getByLabelText('Bank Name'), {
            target: { value: 'Global IME Bank' },
        });

        fireEvent.change(screen.getByLabelText('Branch Name'), {
            target: { value: 'Lalitpur Branch' },
        });

        fireEvent.change(
            screen.getByRole('combobox', { name: 'Account Type' }),
            { target: { value: 'current' } }
        );

        expect(screen.getByDisplayValue('New Account Holder')).toBeInTheDocument();
        expect(screen.getByDisplayValue('987654321012')).toBeInTheDocument();
        expect(screen.getByDisplayValue('Global IME Bank')).toBeInTheDocument();
        expect(screen.getByDisplayValue('Lalitpur Branch')).toBeInTheDocument();

        expect(
            screen.getByRole('combobox', { name: 'Account Type' })
        ).toHaveValue('current');
    });

    it('save updated bank information successfully', async () => {
        render(<EmployeeBank />);

        await screen.findByDisplayValue('Prem Kathayat');

        fireEvent.click(screen.getByRole('button', { name: /edit/i }));

        fireEvent.change(screen.getByLabelText('Account Holder Name'), {
            target: { value: 'New Account Holder' },
        });

        fireEvent.change(screen.getByLabelText('Account Number'), {
            target: { value: '987654321012' },
        });

        fireEvent.change(screen.getByLabelText('Bank Name'), {
            target: { value: 'Global IME Bank' },
        });

        fireEvent.change(screen.getByLabelText('Branch Name'), {
            target: { value: 'Lalitpur Branch' },
        });

        fireEvent.change(
            screen.getByRole('combobox', { name: 'Account Type' }),
            { target: { value: 'salary' } }
        );

        fireEvent.click(
            screen.getByRole('button', { name: 'Save Changes' })
        );

        await waitFor(() => {
            expect(profileService.updateProfile).toHaveBeenCalledWith({
                account_holder_name: 'New Account Holder',
                account_number: '987654321012',
                branch_name: 'Lalitpur Branch',
                bank_branch_name: 'Lalitpur Branch',
                account_type: 'salary',
                bank_name: 'Global IME Bank',
            });
        });

        expect(showToast).toHaveBeenCalledWith(
            'success',
            'Saved Successfully',
            {
                description: 'Bank details updated successfully',
            }
        );

        expect(
            screen.queryByRole('button', { name: 'Save Changes' })
        ).not.toBeInTheDocument();
    });

    it('show error toast when bank details update fails', async () => {
        vi.mocked(profileService.updateProfile).mockRejectedValue(
            new Error('Update failed')
        );

        render(<EmployeeBank />);

        await screen.findByDisplayValue('Prem Kathayat');

        fireEvent.click(screen.getByRole('button', { name: /edit/i }));

        fireEvent.click(
            screen.getByRole('button', { name: 'Save Changes' })
        );

        await waitFor(() => {
            expect(showToast).toHaveBeenCalledWith(
                'error',
                'Update failed'
            );
        });

        expect(
            screen.getByRole('button', { name: 'Save Changes' })
        ).toBeInTheDocument();
    });

    it('show loading state while fetching bank details', () => {
        vi.mocked(profileService.getProfile).mockReturnValue(
            new Promise(() => { })
        );

        render(<EmployeeBank />);

        expect(screen.getByText('Loading bank details...')).toBeInTheDocument();
    });

    it('show error when fetching bank details fails', async () => {
        vi.mocked(profileService.getProfile).mockRejectedValue(
            new Error('Failed to fetch profile')
        );

        render(<EmployeeBank />);

        expect(
            await screen.findByText('Error: Failed to fetch profile')
        ).toBeInTheDocument();
    });
});
