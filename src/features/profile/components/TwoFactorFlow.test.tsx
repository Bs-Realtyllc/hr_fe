import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import TwoFactorFlow from './TwoFactorFlow';
import type { TwoFactorState } from '../hooks/useTwoFactor';

vi.mock('./security/TwoFactor', () => ({
    TwoFactorModal: ({ children, onClose }: any) => (
        <div data-testid="two-factor-modal">
            <button onClick={onClose}>Close Modal</button>
            {children}
        </div>
    ),
    TwoFactorSetup: ({ onSetup, onLater }: any) => (
        <div>
            <p>Setup Two Factor</p>
            <button onClick={onSetup}>Start Setup</button>
            <button onClick={onLater}>Later</button>
        </div>
    ),
    TwoFactorVerify: ({ onOtpChange, onConfirm, onCancel }: any) => (
        <div>
            <p>Verify OTP</p>
            <button onClick={() => onOtpChange('123456')}>Change OTP</button>
            <button onClick={onConfirm}>Confirm OTP</button>
            <button onClick={onCancel}>Cancel</button>
        </div>
    ),
    TwoFactorBackupCodes: ({ codes, onDone }: any) => (
        <div>
            <p>Backup Codes</p>
            <span>{codes.join(', ')}</span>
            <button onClick={onDone}>Done</button>
        </div>
    ),
    TwoFactorDisable: ({ onPasswordChange, onOtpChange, onConfirm, onCancel }: any) => (
        <div>
            <p>Disable Two Factor</p>
            <button onClick={() => onPasswordChange('password123')}>Change Password</button>
            <button onClick={() => onOtpChange('123456')}>Change Disable OTP</button>
            <button onClick={onConfirm}>Confirm Disable</button>
            <button onClick={onCancel}>Cancel Disable</button>
        </div>
    ),
}));

const createTwoFactorState = (overrides = {}) =>
    ({
        showTwoFactorSetup: true,
        twoFactorStep: 'intro',
        twoFactorLoading: false,
        twoFactorError: '',
        setTwoFactorError: vi.fn(),
        setupData: null,
        otp: '',
        setOtp: vi.fn(),
        disablePassword: '',
        setDisablePassword: vi.fn(),
        backupCodes: ['CODE-123', 'CODE-456'],
        startTwoFactorSetup: vi.fn(),
        confirmTwoFactorSetup: vi.fn(),
        confirmDisableTwoFactor: vi.fn(),
        closeTwoFactorModal: vi.fn(),
        ...overrides,
    }) as unknown as TwoFactorState;

describe('TwoFactorFlow', () => {
    it('should render intro step', () => {
        render(<TwoFactorFlow twoFactor={createTwoFactorState()} />);

        expect(screen.getByText('Setup Two Factor')).toBeInTheDocument();
    });

    it('should call startTwoFactorSetup when setup is clicked', () => {
        const twoFactor = createTwoFactorState();

        render(<TwoFactorFlow twoFactor={twoFactor} />);
        fireEvent.click(screen.getByText('Start Setup'));

        expect(twoFactor.startTwoFactorSetup).toHaveBeenCalled();
    });

    it('should call closeTwoFactorModal when Later is clicked', () => {
        const twoFactor = createTwoFactorState();

        render(<TwoFactorFlow twoFactor={twoFactor} />);
        fireEvent.click(screen.getByText('Later'));

        expect(twoFactor.closeTwoFactorModal).toHaveBeenCalled();
    });

    it('should render scan step when setupData exists', () => {
        const twoFactor = createTwoFactorState({
            twoFactorStep: 'scan',
            setupData: { qrCode: 'test-qr' },
        });

        render(<TwoFactorFlow twoFactor={twoFactor} />);

        expect(screen.getByText('Verify OTP')).toBeInTheDocument();
    });

    it('should update OTP and clear error in scan step', () => {
        const twoFactor = createTwoFactorState({
            twoFactorStep: 'scan',
            setupData: { qrCode: 'test-qr' },
        });

        render(<TwoFactorFlow twoFactor={twoFactor} />);
        fireEvent.click(screen.getByText('Change OTP'));

        expect(twoFactor.setOtp).toHaveBeenCalledWith('123456');
        expect(twoFactor.setTwoFactorError).toHaveBeenCalledWith('');
    });

    it('should render backup codes', () => {
        const twoFactor = createTwoFactorState({
            twoFactorStep: 'backup',
        });

        render(<TwoFactorFlow twoFactor={twoFactor} />);

        expect(screen.getByText('Backup Codes')).toBeInTheDocument();
        expect(screen.getByText('CODE-123, CODE-456')).toBeInTheDocument();
    });

    it('should render disable step and update password and OTP', () => {
        const twoFactor = createTwoFactorState({
            twoFactorStep: 'disable',
        });

        render(<TwoFactorFlow twoFactor={twoFactor} />);

        fireEvent.click(screen.getByText('Change Password'));
        fireEvent.click(screen.getByText('Change Disable OTP'));

        expect(twoFactor.setDisablePassword).toHaveBeenCalledWith('password123');
        expect(twoFactor.setOtp).toHaveBeenCalledWith('123456');
        expect(twoFactor.setTwoFactorError).toHaveBeenCalledWith('');
    });

    it('should call confirmDisableTwoFactor when disable is confirmed', () => {
        const twoFactor = createTwoFactorState({
            twoFactorStep: 'disable',
        });

        render(<TwoFactorFlow twoFactor={twoFactor} />);
        fireEvent.click(screen.getByText('Confirm Disable'));

        expect(twoFactor.confirmDisableTwoFactor).toHaveBeenCalled();
    });
});
