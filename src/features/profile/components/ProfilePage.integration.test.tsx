import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import ProfilePage from './ProfilePage';
import { api } from '@/lib/api';
import { employeesApi } from '@/lib/queries/employees';
import { getQueryClient } from '@/providers/getQueryClient';
import type { Profile } from '@/types';

// Mock the HTTP boundary.
vi.mock('@/lib/api', () => ({
    api: {
        get: vi.fn(),
        put: vi.fn(),
        postForm: vi.fn(),
        delete: vi.fn(),
        patchForm: vi.fn(),
    },
    errorMessage: vi.fn(),
}));

vi.mock('@/lib/queries/employees', () => ({
    employeesApi: {
        invalidate: vi.fn(),
    },
}));

// Force the page to render its Admin layout.
vi.mock('@/lib/permissions', () => ({
    isAdmin: vi.fn(() => true),
}));

vi.mock('@/components/layout/PageHeader', () => ({
    default: ({ title }: { title: string }) => (
        <div>{title}</div>
    ),
}));

// Mock unrelated hooks for this first workflow.
vi.mock('../hooks/usePasswordChange', () => ({
    usePasswordChange: () => ({
        pwForm: {
            current_password: '',
            new_password: '',
            confirm: '',
        },
        pwSaving: false,
        pwError: '',
        changePassword: vi.fn(),
        updatePw: vi.fn(),
    }),
}));

vi.mock('../hooks/useTwoFactor', () => ({
    useTwoFactor: () => ({}),
}));

vi.mock('../hooks/useCompanyInfo', () => ({
    useCompanyInfo: () => ({
        savingCompanyInfo: false,
        saveCompanyInfo: vi.fn(),
        isCompanyDirty: false,
    }),
}));

vi.mock('../hooks/useNotificationPreferences', () => ({
    useNotificationPreferences: () => ({}),
}));

vi.mock('../hooks/useTeamAccess', () => ({
    useTeamAccess: () => ({}),
}));

vi.mock('../hooks/useLoginHistory', () => ({
    useLoginHistory: () => ({
        showLoginHistory: false,
        setShowLoginHistory: vi.fn(),
        loginHistory: [],
        loginHistoryLoading: false,
        loginHistoryView: 'all',
        fetchLoginHistory: vi.fn(),
    }),
}));

vi.mock('../hooks/useTrustedDevices', () => ({
    useTrustedDevices: () => ({
        showTrustedDevices: false,
        setShowTrustedDevices: vi.fn(),
        trustedDevices: [],
        trustedDevicesLoading: false,
        revokingDeviceId: null,
        revokeTrustedDevice: vi.fn(),
        revokeAllTrustedDevices: vi.fn(),
    }),
}));

// Mock sections that are not part of this test.
vi.mock('./ProfileHeaderCard', () => ({
    default: () => <div>Profile Header</div>,
}));

vi.mock('./OrganizationSection', () => ({
    default: () => <div>Organization Section</div>,
}));

vi.mock('./LoginSecuritySection', () => ({
    default: () => <div>Login Security Section</div>,
}));

vi.mock('./SecurityNotificationsSection', () => ({
    default: () => <div>Security Notifications Section</div>,
}));

vi.mock('./EmailNotificationsSection', () => ({
    default: () => <div>Email Notifications Section</div>,
}));

vi.mock('./GoogleCalendarSection', () => ({
    default: () => <div>Google Calendar Section</div>,
}));

vi.mock('./EditRoleModal', () => ({
    default: () => null,
}));

vi.mock('./TwoFactorFlow', () => ({
    default: () => null,
}));

vi.mock('./ProfileTipsSidebar', () => ({
    default: () => null,
}));

vi.mock('./security/LoginHistoryModal', () => ({
    default: () => null,
}));

vi.mock('./security/TrustedDevicesModal', () => ({
    default: () => null,
}));

const initialProfile = {
    id: 1,
    name: 'Prem Kathayat',
    email: 'prem@example.com',
    phone: '9801234567',
    role: 'admin',
    profile_picture: null,
} as Profile;

const updatedProfile = {
    ...initialProfile,
    name: 'Prem Updated',
};

describe('ProfilePage Integration', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        // Clear cached profile data before each test.
        getQueryClient().clear();

        vi.mocked(api.get)
            .mockResolvedValueOnce(initialProfile)
            .mockResolvedValueOnce(updatedProfile);

        vi.mocked(api.put).mockResolvedValue(updatedProfile);
        vi.mocked(employeesApi.invalidate).mockResolvedValue(undefined);
    });

    it('loads profile, edits name, saves changes, and displays updated profile', async () => {
        render(<ProfilePage />);

        // 1. Verify that the profile loads.
        expect(
            await screen.findByLabelText('Full Name'),
        ).toHaveValue('Prem Kathayat');

        expect(screen.getByLabelText('Email')).toHaveValue(
            'prem@example.com',
        );

        // 2. Click Edit beside Full Name.
        const editButtons = screen.getAllByRole('button', {
            name: 'Edit',
        });

        fireEvent.click(editButtons[0]);

        // 3. Change the name.
        fireEvent.change(screen.getByLabelText('Full Name'), {
            target: { value: 'Prem Updated' },
        });

        expect(screen.getByLabelText('Full Name')).toHaveValue(
            'Prem Updated',
        );

        // 4. Click Save Changes.
        const saveButtons = screen.getAllByRole('button', {
            name: 'Save Changes',
        });

        fireEvent.click(saveButtons[0]);

        // 5. Verify the PUT request.
        await waitFor(() => {
            expect(api.put).toHaveBeenCalledWith('/profile', {
                name: 'Prem Updated',
                email: 'prem@example.com',
                phone: '9801234567',
            });
        });

        // 6. Verify profile refresh and employee cache invalidation.
        await waitFor(() => {
            expect(api.get).toHaveBeenCalledTimes(2);
            expect(employeesApi.invalidate).toHaveBeenCalled();
        });

        // 7. Verify updated profile information.
        await waitFor(() => {
            expect(screen.getByLabelText('Full Name')).toHaveValue(
                'Prem Updated',
            );
        });
    });
});