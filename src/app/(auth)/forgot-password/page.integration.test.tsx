import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ForgotPasswordPage from './page';
import { api } from '@/lib/api';

// Mock API
vi.mock('@/lib/api', () => ({
    api: {
        public: {
            post: vi.fn(),
        },
    },
    errorMessage: vi.fn((error, fallback) => fallback),
}));

// Mock Next.js router
const mockPush = vi.fn();

vi.mock('next/navigation', () => ({
    useRouter: () => ({
        push: mockPush,
    }),
}));

// Mock Next.js Link
vi.mock('next/link', () => ({
    default: ({ children, href }: any) => (
        <a href={href}>{children}</a>
    ),
}));

// Mock ConfettiAnimation
vi.mock('@/components/ui/ConfettiAnimation', () => ({
    default: () => <div data-testid="confetti-animation" />,
}));

// Mock MaskIcon
vi.mock('@/components/ui/MaskIcon', () => ({
    default: () => <span data-testid="mask-icon" />,
}));

describe('ForgotPasswordPage Integration Tests', () => {
    const mockedPost = vi.mocked(api.public.post);

    beforeEach(() => {
        vi.clearAllMocks();
    });

    // 1. Render forgot password page
    it('renders forgot password form', () => {
        render(<ForgotPasswordPage />);

        expect(
            screen.getByRole('heading', { name: 'Forgot Password?' })
        ).toBeInTheDocument();

        expect(
            screen.getByPlaceholderText('johndoe@gitgi.com')
        ).toBeInTheDocument();

        expect(
            screen.getByRole('button', { name: 'Send Reset Link' })
        ).toBeInTheDocument();
    });

    // 2. Successfully submit forgot password request
    it('successfully sends password reset request', async () => {
        mockedPost.mockResolvedValueOnce({} as any);

        const user = userEvent.setup();

        render(<ForgotPasswordPage />);

        await user.type(
            screen.getByPlaceholderText('johndoe@gitgi.com'),
            'john@example.com'
        );

        await user.click(
            screen.getByRole('button', { name: 'Send Reset Link' })
        );

        await waitFor(() => {
            expect(mockedPost).toHaveBeenCalledWith(
                '/auth/forgot-password',
                { email: 'john@example.com' }
            );
        });

        expect(
            await screen.findByRole('heading', {
                name: 'Email on the way!',
            })
        ).toBeInTheDocument();
    });

    it('displays error message when API request fails', async () => {
        mockedPost.mockRejectedValueOnce(
            new Error('Network error')
        );

        const user = userEvent.setup();

        render(<ForgotPasswordPage />);

        await user.type(
            screen.getByPlaceholderText('johndoe@gitgi.com'),
            'john@example.com'
        );

        await user.click(
            screen.getByRole('button', { name: 'Send Reset Link' })
        );

        expect(
            await screen.findByText('Something went wrong')
        ).toBeInTheDocument();
    });

    it('navigates to login when Back to Sign In is clicked after success', async () => {
        mockedPost.mockResolvedValueOnce({} as any);

        const user = userEvent.setup();

        render(<ForgotPasswordPage />);

        await user.type(
            screen.getByPlaceholderText('johndoe@gitgi.com'),
            'john@example.com'
        );

        await user.click(
            screen.getByRole('button', { name: 'Send Reset Link' })
        );

        await screen.findByRole('heading', {
            name: 'Email on the way!',
        });

        await user.click(
            screen.getByRole('button', { name: 'Back to Sign In' })
        );

        expect(mockPush).toHaveBeenCalledWith('/login');
    });

});
