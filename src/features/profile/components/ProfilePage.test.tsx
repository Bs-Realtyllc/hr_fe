
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

import ProfilePage from './ProfilePage';
import { isAdmin as isAdminUser } from '@/lib/permissions';
import { useMyProfile } from '../hooks/useMyProfile';

// Mock permissions
vi.mock('@/lib/permissions', () => ({
    isAdmin: vi.fn(),
}));

// Mock hooks
vi.mock('../hooks/useFlash', () => ({
    useFlash: vi.fn(() => ({
        msg: '',
        msgType: '',
        flash: vi.fn(),
        clearFlash: vi.fn(),
    })),
}));

vi.mock('../hooks/useMyProfile', () => ({
    useMyProfile: vi.fn(),
}));

vi.mock('../hooks/usePasswordChange', () => ({
    usePasswordChange: vi.fn(() => ({})),
}));

vi.mock('../hooks/useTwoFactor', () => ({
    useTwoFactor: vi.fn(() => ({})),
}));

vi.mock('../hooks/useCompanyInfo', () => ({
    useCompanyInfo: vi.fn(() => ({
        savingCompanyInfo: false,
        saveCompanyInfo: vi.fn(),
        isCompanyDirty: false,
    })),
}));

vi.mock('../hooks/useNotificationPreferences', () => ({
    useNotificationPreferences: vi.fn(() => ({})),
}));

vi.mock('../hooks/useTeamAccess', () => ({
    useTeamAccess: vi.fn(() => ({})),
}));

vi.mock('../hooks/useLoginHistory', () => ({
    useLoginHistory: vi.fn(() => ({
        showLoginHistory: false,
        setShowLoginHistory: vi.fn(),
        loginHistory: [],
        loginHistoryLoading: false,
        loginHistoryView: 'all',
        fetchLoginHistory: vi.fn(),
    })),
}));

vi.mock('../hooks/useTrustedDevices', () => ({
    useTrustedDevices: vi.fn(() => ({
        showTrustedDevices: false,
        setShowTrustedDevices: vi.fn(),
        trustedDevices: [],
        trustedDevicesLoading: false,
        revokingDeviceId: null,
        revokeTrustedDevice: vi.fn(),
        revokeAllTrustedDevices: vi.fn(),
    })),
}));

// Mock common components
vi.mock('@/components/ui/Button/Button', () => ({
    default: ({ children, ...props }: any) => (
        <button {...props}>{children}</button>
    ),
}));

vi.mock('@/components/layout/PageHeader', () => ({
    default: ({ title }: any) => <h1>{title}</h1>,
}));

vi.mock('@/components/ui/ErrorPage', () => ({
    default: () => <div>Error Page</div>,
}));

// Mock Tabs with clickable buttons
vi.mock('@/components/profile/Tabs', () => ({
    default: ({ tabs, onChange, activeTab }: any) => (
        <div>
            {tabs.map((tab: any) => (
                <button
                    key={tab.value}
                    type="button"
                    aria-pressed={activeTab === tab.value}
                    onClick={() => onChange(tab.value)}
                >
                    {tab.label}
                </button>
            ))}
        </div>
    ),
}));

// Mock profile sections
vi.mock('./FlashMessage', () => ({
    default: () => <div data-testid="flash-message" />,
}));

vi.mock('./ProfileHeaderCard', () => ({
    default: () => <div data-testid="profile-header" />,
}));

vi.mock('./PersonalInfoForm', () => ({
    default: () => <div data-testid="personal-info-form" />,
}));

vi.mock('./OrganizationSection', () => ({
    default: () => <div data-testid="organization-section" />,
}));

vi.mock('./LoginSecuritySection', () => ({
    default: () => <div data-testid="login-security-section" />,
}));

vi.mock('./SecurityNotificationsSection', () => ({
    default: () => <div data-testid="security-notifications-section" />,
}));

vi.mock('./EmailNotificationsSection', () => ({
    default: () => <div data-testid="email-notifications-section" />,
}));

vi.mock('./GoogleCalendarSection', () => ({
    default: () => <div data-testid="google-calendar-section" />,
}));

vi.mock('./EditRoleModal', () => ({
    default: () => <div data-testid="edit-role-modal" />,
}));

vi.mock('./TwoFactorFlow', () => ({
    default: () => <div data-testid="two-factor-flow" />,
}));

vi.mock('./ProfileTipsSidebar', () => ({
    default: () => <div data-testid="profile-tips-sidebar" />,
}));

vi.mock('./security/LoginHistoryModal', () => ({
    default: () => <div data-testid="login-history-modal" />,
}));

vi.mock('./security/TrustedDevicesModal', () => ({
    default: () => <div data-testid="trusted-devices-modal" />,
}));

// Mock employee sections
vi.mock('./employee/EmployeePersonalInformation', () => ({
    default: () => <div data-testid="employee-personal-information" />,
}));

vi.mock('./employee/EmployeeEmployment', () => ({
    default: () => <div data-testid="employee-employment" />,
}));

vi.mock('./employee/EmployeeBank', () => ({
    default: () => <div data-testid="employee-bank" />,
}));

vi.mock('./employee/EmployeeDocuments', () => ({
    default: () => <div data-testid="employee-documents" />,
}));

const mockProfile = {
    id: 1,
    name: 'Test Employee',
    email: 'test@example.com',
    role: 'employee',
};

const mockMe = {
    profile: mockProfile,
    loadError: false,
    saving: false,
    isDirty: false,
};

describe('ProfilePage', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        vi.mocked(useMyProfile).mockReturnValue(mockMe as any);

        vi.mocked(isAdminUser).mockReturnValue(false);
    });

    it('display loading state when profile is not available', () => {
        vi.mocked(useMyProfile).mockReturnValue({
            ...mockMe,
            profile: null,
            loadError: false,
        } as any);

        render(<ProfilePage />);

        expect(screen.getByText('Loading profile…'))
            .toBeInTheDocument();
    });

    it('display error page when profile loading fails', () => {
        vi.mocked(useMyProfile).mockReturnValue({
            ...mockMe,
            profile: null,
            loadError: true,
        } as any);

        render(<ProfilePage />);

        expect(screen.getByText('Error Page'))
            .toBeInTheDocument();
    });

    it('display page header and profile header', () => {
        render(<ProfilePage />);

        expect(screen.getByRole('heading', { name: 'My Profile' }))
            .toBeInTheDocument();

        expect(screen.getByTestId('profile-header'))
            .toBeInTheDocument();
    });

    it('display employee tabs for non-admin users', () => {
        render(<ProfilePage />);

        expect(screen.getByRole('button', { name: 'Personal Details' }))
            .toBeInTheDocument();

        expect(screen.getByRole('button', { name: 'Employment Details' }))
            .toBeInTheDocument();

        expect(screen.getByRole('button', { name: 'Bank Details' }))
            .toBeInTheDocument();

        expect(screen.getByRole('button', { name: 'Documents' }))
            .toBeInTheDocument();

        expect(screen.queryByRole('button', { name: 'Organization' }))
            .not.toBeInTheDocument();
    });

    it('display employee personal information by default', () => {
        render(<ProfilePage />);

        expect(screen.getByTestId('employee-personal-information'))
            .toBeInTheDocument();
    });

    it('switch to employment tab', () => {
        render(<ProfilePage />);

        fireEvent.click(
            screen.getByRole('button', { name: 'Employment Details' })
        );

        expect(screen.getByTestId('employee-employment'))
            .toBeInTheDocument();

        expect(screen.queryByTestId('employee-personal-information'))
            .not.toBeInTheDocument();
    });

    it('switch to bank tab', () => {
        render(<ProfilePage />);

        fireEvent.click(
            screen.getByRole('button', { name: 'Bank Details' })
        );

        expect(screen.getByTestId('employee-bank'))
            .toBeInTheDocument();
    });

    it('switch to documents tab', () => {
        render(<ProfilePage />);

        fireEvent.click(
            screen.getByRole('button', { name: 'Documents' })
        );

        expect(screen.getByTestId('employee-documents'))
            .toBeInTheDocument();
    });

    it('display admin tabs for admin users', () => {
        vi.mocked(isAdminUser).mockReturnValue(true);

        render(<ProfilePage />);

        expect(screen.getByRole('button', { name: 'Personal Info' }))
            .toBeInTheDocument();

        expect(screen.getByRole('button', { name: 'Organization' }))
            .toBeInTheDocument();

        expect(screen.getByRole('button', { name: 'Security' }))
            .toBeInTheDocument();

        expect(screen.getByRole('button', { name: 'Notification' }))
            .toBeInTheDocument();

        expect(screen.getByRole('button', { name: 'Integrations' }))
            .toBeInTheDocument();
    });

    it('display personal info form by default for admin', () => {
        vi.mocked(isAdminUser).mockReturnValue(true);

        render(<ProfilePage />);

        expect(screen.getByTestId('personal-info-form'))
            .toBeInTheDocument();
    });

    it('switch to organization tab for admin', () => {
        vi.mocked(isAdminUser).mockReturnValue(true);

        render(<ProfilePage />);

        fireEvent.click(
            screen.getByRole('button', { name: 'Organization' })
        );

        expect(screen.getByTestId('organization-section'))
            .toBeInTheDocument();
    });

    it('switch to security tab for admin', () => {
        vi.mocked(isAdminUser).mockReturnValue(true);

        render(<ProfilePage />);

        fireEvent.click(
            screen.getByRole('button', { name: 'Security' })
        );

        expect(screen.getByTestId('login-security-section'))
            .toBeInTheDocument();

        expect(screen.getByTestId('security-notifications-section'))
            .toBeInTheDocument();
    });

    it('switch to notification tab for admin', () => {
        vi.mocked(isAdminUser).mockReturnValue(true);

        render(<ProfilePage />);

        fireEvent.click(
            screen.getByRole('button', { name: 'Notification' })
        );

        expect(screen.getByTestId('email-notifications-section'))
            .toBeInTheDocument();
    });

    it('switch to integrations tab for admin', () => {
        vi.mocked(isAdminUser).mockReturnValue(true);

        render(<ProfilePage />);

        fireEvent.click(
            screen.getByRole('button', { name: 'Integrations' })
        );

        expect(screen.getByTestId('google-calendar-section'))
            .toBeInTheDocument();
    });
});
