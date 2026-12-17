import { beforeEach, describe, expect, it, vi } from "vitest";
import EmployeePersonalInformation from "./EmployeePersonalInformation";
import { profileService } from "../../api/profileService";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { showToast } from "@/lib/toast";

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
            aria-label="Gender"
            value={value}
            onChange={(e) => onChange(e.target.value)}
        >
            {options.map((option: any) => (
                <option key={option.value} value={option.value}>
                    {option.label}
                </option>
            ))}
        </select>
    ),
}));

const mockProfile = {
    name: 'Prem Kathayat',
    dob: '2002-05-15',
    gender: 'male',
    nationality: 'Nepali',
    discord_username: 'prem123',
    email: 'prem@company.com',
    secondary_email: 'prem@gmail.com',
    phone: '9801234567',
    current_address: 'Kathmandu',
    permanent_address: 'Lalitpur',
    emergency_contact_name: 'Ram Kathayat',
    emergency_contact_relation: 'Father',
    emergency_contact_email: 'ram@gmail.com',
    emergency_contact_phone: '9812345678',
    emergency_contact_address: 'Lalitpur',
};

describe("EmployeePersonalInformation", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(profileService.getProfile).mockResolvedValue(
            mockProfile as any
        );
        vi.mocked(profileService.updateProfile).mockResolvedValue(
            {} as any
        );
    });

    it('display profile information after loading', async () => {
        render(<EmployeePersonalInformation />);

        expect(await screen.findByDisplayValue('Prem Kathayat')).toBeInTheDocument();

        expect(screen.getByDisplayValue('Nepali')).toBeInTheDocument();
        expect(screen.getByDisplayValue('prem123')).toBeInTheDocument();
        expect(screen.getByDisplayValue('prem@company.com'))
            .toBeInTheDocument();
    });

    it('disable personal information fields initially', async () => {
        render(<EmployeePersonalInformation />);

        const nameInput = await screen.findByLabelText('Full Name', {
            selector: '#name',
        });

        expect(nameInput).toBeDisabled();
    });

    it('enable personal information fields when Edit is clicked', async () => {
        render(<EmployeePersonalInformation />);

        const nameInput = await screen.findByLabelText('Full Name', {
            selector: '#name',
        });

        fireEvent.click(screen.getAllByText('Edit')[0]);

        expect(nameInput).toBeEnabled();
    });

    it('update personal information when Save Changes is clicked', async () => {
        render(<EmployeePersonalInformation />);

        const nameInput = await screen.findByLabelText('Full Name', {
            selector: '#name',
        });

        fireEvent.click(screen.getAllByText('Edit')[0]);

        fireEvent.change(nameInput, {
            target: { value: 'New Name' },
        });

        fireEvent.click(screen.getAllByText('Save Changes')[0]);

        await waitFor(() => {
            expect(profileService.updateProfile).toHaveBeenCalledWith(
                expect.objectContaining({
                    name: 'New Name',
                })
            );
        });

        expect(showToast).toHaveBeenCalledWith(
            'success',
            'Saved Successfully',
            { description: 'Personal information updated successfully' }
        );
    });

    it('enable contact information fields when Edit is clicked', async () => {
        render(<EmployeePersonalInformation />);

        const emailInput = await screen.findByLabelText('Company email');

        fireEvent.click(screen.getAllByText('Edit')[1]);

        expect(emailInput).toBeEnabled();
    });

    it('save contact information', async () => {
        render(<EmployeePersonalInformation />);

        const emailInput = await screen.findByLabelText('Company email');

        fireEvent.click(screen.getAllByText('Edit')[1]);

        expect(emailInput).toBeEnabled();

        fireEvent.change(emailInput, {
            target: { value: 'new@company.com' },
        });

        fireEvent.click(screen.getAllByText('Save Changes')[0]);

        await waitFor(() => {
            expect(profileService.updateProfile).toHaveBeenCalledWith(
                expect.objectContaining({
                    email: 'new@company.com',
                })
            );
        });

        expect(showToast).toHaveBeenCalledWith(
            'success',
            'Saved Successfully',
            { description: 'Contact information updated successfully' }
        );
    });

    it('enable emergency contact fields when Edit is clicked', async () => {
        render(<EmployeePersonalInformation />);

        const emergencyName = await screen.findByLabelText('Full Name', {
            selector: '#rel-name',
        });

        fireEvent.click(screen.getAllByText('Edit')[2]);

        expect(emergencyName).toBeEnabled();
    });

    it('save emergency contact information', async () => {
        render(<EmployeePersonalInformation />);

        const emergencyName = await screen.findByLabelText('Full Name', {
            selector: '#rel-name',
        });

        fireEvent.click(screen.getAllByText('Edit')[2]);

        expect(emergencyName).toBeEnabled();

        fireEvent.change(emergencyName, {
            target: { value: 'New Emergency Name' },
        });

        fireEvent.click(screen.getAllByText('Save Changes')[0]);

        await waitFor(() => {
            expect(profileService.updateProfile).toHaveBeenCalledWith(
                expect.objectContaining({
                    emergency_contact_name: 'New Emergency Name',
                })
            );
        });

        expect(showToast).toHaveBeenCalledWith(
            'success',
            'Saved Successfully',
            { description: 'Emergency Contact updated successfully' }
        );
    });
})