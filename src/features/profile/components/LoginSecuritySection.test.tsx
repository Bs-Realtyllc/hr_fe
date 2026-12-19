
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { ComponentProps } from 'react';
import LoginSecuritySection from './LoginSecuritySection';

vi.mock('@bsrealtyllc/design-system', () => ({
    BSRealtyToggle: ({ checked, onChange, disabled }: any) => (
        <input
            type="checkbox"
            aria-label="Two-Factor Authentication"
            checked={checked}
            onChange={onChange}
            disabled={disabled}
        />
    ),
}));

vi.mock('@/components/ui/Button/Button', () => ({
    default: ({ children, onClick }: any) => (
        <button onClick={onClick}>{children}</button>
    ),
}));

type LoginSecurityProps = ComponentProps<typeof LoginSecuritySection>;

const createProps = (
    overrides: {
        twoFactor?: Partial<LoginSecurityProps['twoFactor']>;
        loginHistory?: Partial<LoginSecurityProps['loginHistory']>;
        trustedDevices?: Partial<LoginSecurityProps['trustedDevices']>;
    } = {}
): LoginSecurityProps => {
    const defaultProps: LoginSecurityProps = {
        twoFactor: {
            twoFactorEnabled: false,
            twoFactorStatusLoaded: true,
            showTwoFactorSetup: false,
            twoFactorStep: 'intro',
            twoFactorLoading: false,
            twoFactorError: '',
            setTwoFactorError: vi.fn(),
            setupData: null,
            otp: '',
            setOtp: vi.fn(),
            disablePassword: '',
            setDisablePassword: vi.fn(),
            backupCodes: [],
            handleTwoFactorToggle: vi.fn(),
            startTwoFactorSetup: vi.fn(),
            confirmTwoFactorSetup: vi.fn(),
            confirmDisableTwoFactor: vi.fn(),
            closeTwoFactorModal: vi.fn(),
        },
        loginHistory: {
            showLoginHistory: false,
            setShowLoginHistory: vi.fn(),
            loginHistory: [],
            loginHistoryLoading: false,
            loginHistoryView: 'own',
            fetchLoginHistory: vi.fn().mockResolvedValue(undefined),
            openLoginHistory: vi.fn(),
        },
        trustedDevices: {
            showTrustedDevices: false,
            setShowTrustedDevices: vi.fn(),
            trustedDevices: [],
            trustedDevicesLoading: false,
            revokingDeviceId: null,
            openTrustedDevices: vi.fn(),
            revokeTrustedDevice: vi.fn().mockResolvedValue(undefined),
            revokeAllTrustedDevices: vi.fn().mockResolvedValue(undefined),
        },
    };

    return {
        twoFactor: {
            ...defaultProps.twoFactor,
            ...overrides.twoFactor,
        },
        loginHistory: {
            ...defaultProps.loginHistory,
            ...overrides.loginHistory,
        },
        trustedDevices: {
            ...defaultProps.trustedDevices,
            ...overrides.trustedDevices,
        },
    };
};

describe('LoginSecuritySection', () => {
    it('should render login and authentication section', () => {
        render(<LoginSecuritySection {...createProps()} />);

        expect(screen.getByText('Login & Authentication')).toBeInTheDocument();
        expect(screen.getByText('Two-Factor Authentication')).toBeInTheDocument();
        expect(screen.getByText('Login Sessions')).toBeInTheDocument();
    });

    it('should show disabled 2FA description when 2FA is off', () => {
        render(<LoginSecuritySection {...createProps()} />);

        expect(
            screen.getByText(
                'Add an extra layer of security with an authenticator app.'
            )
        ).toBeInTheDocument();
    });

    it('should show enabled 2FA description when 2FA is on', () => {
        const props = createProps({
            twoFactor: {
                twoFactorEnabled: true,
            },
        });

        render(<LoginSecuritySection {...props} />);

        expect(
            screen.getByText(/Enabled\. You will be asked for a code/)
        ).toBeInTheDocument();
    });

    it('should disable 2FA toggle when status is not loaded', () => {
        const props = createProps({
            twoFactor: {
                twoFactorStatusLoaded: false,
            },
        });

        render(<LoginSecuritySection {...props} />);

        expect(
            screen.getByRole('checkbox', {
                name: 'Two-Factor Authentication',
            })
        ).toBeDisabled();
    });

    it('should call handleTwoFactorToggle when toggle is clicked', () => {
        const props = createProps();

        render(<LoginSecuritySection {...props} />);

        fireEvent.click(
            screen.getByRole('checkbox', {
                name: 'Two-Factor Authentication',
            })
        );

        expect(
            props.twoFactor.handleTwoFactorToggle
        ).toHaveBeenCalledTimes(1);
    });

    it('should call openLoginHistory when Manage is clicked', () => {
        const props = createProps();

        render(<LoginSecuritySection {...props} />);

        fireEvent.click(
            screen.getByRole('button', { name: 'Manage' })
        );

        expect(
            props.loginHistory.openLoginHistory
        ).toHaveBeenCalledTimes(1);
    });

    it('should show trusted devices only when 2FA is enabled', () => {
        const props = createProps({
            twoFactor: {
                twoFactorEnabled: true,
            },
        });

        render(<LoginSecuritySection {...props} />);

        expect(screen.getByText('Trusted Devices')).toBeInTheDocument();

        fireEvent.click(
            screen.getAllByRole('button', { name: 'Manage' })[1]
        );

        expect(
            props.trustedDevices.openTrustedDevices
        ).toHaveBeenCalledTimes(1);
    });
});
