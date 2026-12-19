
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ResetPasswordPage from './page';
import { api } from '@/lib/api';

const mockPush = vi.fn();
let mockToken = 'valid-reset-token';

vi.mock('next/navigation', () => ({
    useRouter: () => ({
        push: mockPush,
    }),
    useSearchParams: () => ({
        get: () => mockToken,
    }),
}));

vi.mock('@/lib/api', () => ({
    api: {
        public: {
            post: vi.fn(),
        },
    },
    errorMessage: vi.fn((_err, fallback) => fallback),
}));

vi.mock('@/components/ui/ConfettiAnimation', () => ({
    default: () => <div data-testid="confetti">Confetti</div>,
}));

vi.mock('@/components/ui/Button/Button', () => ({
    default: ({ children, ...props }: any) => (
        <button {...props}>{children}</button>
    ),
}));

vi.mock('@/components/ui/InputField/InputField', () => ({
    default: ({ value, onChange, ...props }: any) => (
        <input
            {...props}
            value={value}
            onChange={onChange}
        />
    ),
}));

// Component renders separate mobile and desktop buttons.
const getResetPasswordButtons = () =>
    screen.getAllByRole('button', { name: 'Reset Password' });

const getReturnToLoginButtons = () =>
    screen.getAllByRole('button', { name: 'Return to login' });

describe('ResetPasswordPage Integration Tests', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockToken = 'valid-reset-token';
    });

    it('renders reset password form', () => {
        render(<ResetPasswordPage />);

        expect(
            screen.getByRole('heading', { name: /reset your password/i })
        ).toBeInTheDocument();

        expect(screen.getByPlaceholderText('New password')).toBeInTheDocument();
        expect(screen.getByPlaceholderText('Confirm password')).toBeInTheDocument();

        expect(getResetPasswordButtons()).toHaveLength(2);
    });

    it('displays all password requirements', () => {
        render(<ResetPasswordPage />);

        expect(screen.getByText('Lowercase characters')).toBeInTheDocument();
        expect(screen.getByText('Uppercase characters')).toBeInTheDocument();
        expect(screen.getByText('Numbers')).toBeInTheDocument();
        expect(screen.getByText('14 characters')).toBeInTheDocument();
    });

    it('shows error when reset token is missing', async () => {
        mockToken = '';

        render(<ResetPasswordPage />);

        expect(
            await screen.findByText(
                'Invalid or missing reset token. Please request a new link.'
            )
        ).toBeInTheDocument();

        getResetPasswordButtons().forEach((button) => {
            expect(button).toBeDisabled();
        });
    });

    it('shows error when password does not meet requirements', async () => {
        const user = userEvent.setup();
        render(<ResetPasswordPage />);

        await user.type(
            screen.getByPlaceholderText('New password'),
            'weak'
        );

        await user.type(
            screen.getByPlaceholderText('Confirm password'),
            'weak'
        );

        await user.click(getResetPasswordButtons()[0]);

        expect(
            screen.getByText('Please meet all password requirements.')
        ).toBeInTheDocument();

        expect(api.public.post).not.toHaveBeenCalled();
    });

    it('shows error when passwords do not match', async () => {
        const user = userEvent.setup();
        render(<ResetPasswordPage />);

        await user.type(
            screen.getByPlaceholderText('New password'),
            'StrongPassword123'
        );

        await user.type(
            screen.getByPlaceholderText('Confirm password'),
            'DifferentPassword123'
        );

        await user.click(getResetPasswordButtons()[0]);

        expect(
            screen.getByText('Passwords do not match.')
        ).toBeInTheDocument();

        expect(api.public.post).not.toHaveBeenCalled();
    });

    it('successfully resets password', async () => {
        const user = userEvent.setup();

        vi.mocked(api.public.post).mockResolvedValueOnce({} as any);

        render(<ResetPasswordPage />);

        await user.type(
            screen.getByPlaceholderText('New password'),
            'StrongPassword123'
        );

        await user.type(
            screen.getByPlaceholderText('Confirm password'),
            'StrongPassword123'
        );

        await user.click(getResetPasswordButtons()[0]);

        await waitFor(() => {
            expect(api.public.post).toHaveBeenCalledWith(
                '/auth/reset-password',
                {
                    token: 'valid-reset-token',
                    new_password: 'StrongPassword123',
                }
            );
        });

        expect(
            await screen.findByRole('heading', { name: 'Success!' })
        ).toBeInTheDocument();

        expect(screen.getByTestId('confetti')).toBeInTheDocument();

        expect(getReturnToLoginButtons()).toHaveLength(2);
    });

    it('navigates to login after successful password reset', async () => {
        const user = userEvent.setup();

        vi.mocked(api.public.post).mockResolvedValueOnce({} as any);

        render(<ResetPasswordPage />);

        await user.type(
            screen.getByPlaceholderText('New password'),
            'StrongPassword123'
        );

        await user.type(
            screen.getByPlaceholderText('Confirm password'),
            'StrongPassword123'
        );

        await user.click(getResetPasswordButtons()[0]);

        const loginButtons = await screen.findAllByRole('button', {
            name: 'Return to login',
        });

        await user.click(loginButtons[0]);

        expect(mockPush).toHaveBeenCalledWith('/login');
    });

    it('displays API error when password reset fails', async () => {
        const user = userEvent.setup();

        vi.mocked(api.public.post).mockRejectedValueOnce(
            new Error('Reset failed')
        );

        render(<ResetPasswordPage />);

        await user.type(
            screen.getByPlaceholderText('New password'),
            'StrongPassword123'
        );

        await user.type(
            screen.getByPlaceholderText('Confirm password'),
            'StrongPassword123'
        );

        await user.click(getResetPasswordButtons()[0]);

        expect(
            await screen.findByText('Reset failed')
        ).toBeInTheDocument();

        expect(getResetPasswordButtons()).toHaveLength(2);
    });
});
