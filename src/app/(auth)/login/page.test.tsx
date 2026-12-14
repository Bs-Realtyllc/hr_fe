
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import LoginPage from './page';
import { routeAfterLogin } from '@/lib/welcome';

const {
    mockPush,
    mockReplace,
    mockLogin,
    mockPost,
    mockGet,
} = vi.hoisted(() => ({
    mockPush: vi.fn(),
    mockReplace: vi.fn(),
    mockLogin: vi.fn(),
    mockPost: vi.fn(),
    mockGet: vi.fn(),
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({
        push: mockPush,
        replace: mockReplace,
    }),
}));

vi.mock('@/contexts/AuthContext', () => ({
    useAuth: () => ({
        login: mockLogin,
    }),
}));

vi.mock('@/lib/api', () => ({
    api: {
        get: mockGet,
        public: {
            post: mockPost,
        },
    },
    ApiError: class ApiError extends Error {
        isNetworkError = false;
        status = 401;
    },
    errorMessage: vi.fn((_err, fallback) => fallback),
}));

// Mock helpers
vi.mock('@/lib/validation', () => ({
    validateEmail: (email: string) =>
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
            ? null
            : 'Please enter a valid email',
}));

vi.mock('@/lib/twoFactor', () => ({
    saveTwoFactorChallenge: vi.fn(),
}));

vi.mock('@/lib/welcome', () => ({
    routeAfterLogin: vi.fn().mockResolvedValue('/dashboard'),
}));

// Mock Button component
vi.mock('@/components/ui/Button/Button', () => ({
    default: ({ children, ...props }: any) => (
        <button {...props}>{children}</button>
    ),
}));

// Mock InputField component
vi.mock('@/components/ui/InputField/InputField', () => ({
    default: ({ errorMessage, showPasswordToggle, ...props }: any) => (
        <>
            <input {...props} />
            {errorMessage && <span>{errorMessage}</span>}
        </>
    ),
}));

vi.mock('@/lib/welcome', () => ({
    routeAfterLogin: vi.fn(),
}));

describe('LoginPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        mockGet.mockResolvedValue({
            should_prompt: false,
        });

        vi.mocked(routeAfterLogin).mockResolvedValue('/dashboard');
    });

    // 1. Initial rendering
    it('renders the welcome screen', () => {
        render(<LoginPage />);

        expect(
            screen.getByRole('heading', { name: 'Welcome' })
        ).toBeInTheDocument();

        expect(
            screen.getByText(/authorized GITGI members only/i)
        ).toBeInTheDocument();
    });

    // 2. Open login form
    it('opens login form when Sign In button is clicked', () => {
        render(<LoginPage />);

        fireEvent.click(
            screen.getByRole('button', { name: 'Sign In' })
        );

        expect(
            screen.getByRole('heading', { name: 'Sign In' })
        ).toBeInTheDocument();

        expect(
            screen.getByPlaceholderText('you@company.com')
        ).toBeInTheDocument();

        expect(
            screen.getByPlaceholderText('••••••••')
        ).toBeInTheDocument();
    });

    // 3. Request access link
    it('renders Request Access link with correct URL', () => {
        render(<LoginPage />);

        expect(
            screen.getByRole('link', { name: /request access/i })
        ).toHaveAttribute('href', '/request-access');
    });

    // 4. Forgot password link
    it('renders Forgot Password link', () => {
        render(<LoginPage />);

        fireEvent.click(
            screen.getByRole('button', { name: 'Sign In' })
        );

        expect(
            screen.getByRole('link', { name: /forgot password/i })
        ).toHaveAttribute('href', '/forgot-password');
    });

    // 5. Email validation
    it('shows email validation error for invalid email', () => {
        render(<LoginPage />);

        fireEvent.click(
            screen.getByRole('button', { name: 'Sign In' })
        );

        const emailInput = screen.getByPlaceholderText('you@company.com');

        fireEvent.change(emailInput, {
            target: { value: 'invalid-email' },
        });

        fireEvent.blur(emailInput);

        expect(
            screen.getByText('Please enter a valid email')
        ).toBeInTheDocument();
    });

    // 6. Password validation
    it('shows password required error when password is empty', () => {
        render(<LoginPage />);

        fireEvent.click(
            screen.getByRole('button', { name: 'Sign In' })
        );

        const passwordInput = screen.getByPlaceholderText('••••••••');

        fireEvent.blur(passwordInput);

        expect(
            screen.getByText('Password is required')
        ).toBeInTheDocument();
    });

    // 7. Successful login
    it('logs in successfully and redirects to dashboard', async () => {
        mockPost.mockResolvedValue({
            token: 'test-token',
            user: {
                id: 1,
                name: 'Test User',
                email: 'test@example.com',
            },
        });

        render(<LoginPage />);

        fireEvent.click(
            screen.getByRole('button', { name: 'Sign In' })
        );

        fireEvent.change(
            screen.getByPlaceholderText('you@company.com'),
            { target: { value: 'test@example.com' } }
        );

        fireEvent.change(
            screen.getByPlaceholderText('••••••••'),
            { target: { value: 'password123' } }
        );

        fireEvent.click(
            screen.getByRole('button', { name: 'Sign In' })
        );

        await waitFor(() => {
            expect(mockPost).toHaveBeenCalledWith(
                '/auth/login',
                {
                    email: 'test@example.com',
                    password: 'password123',
                },
                { credentials: 'include' }
            );

            expect(mockLogin).toHaveBeenCalledWith(
                'test-token',
                expect.objectContaining({
                    email: 'test@example.com',
                })
            );

            expect(mockReplace).toHaveBeenCalledWith('/dashboard');
        });
    });

    // 8. OTP required
    it('redirects to two-factor page when OTP is required', async () => {
        mockPost.mockResolvedValue({
            requiresOtp: true,
            tempToken: 'temporary-token',
        });

        render(<LoginPage />);

        fireEvent.click(
            screen.getByRole('button', { name: 'Sign In' })
        );

        fireEvent.change(
            screen.getByPlaceholderText('you@company.com'),
            { target: { value: 'test@example.com' } }
        );

        fireEvent.change(
            screen.getByPlaceholderText('••••••••'),
            { target: { value: 'password123' } }
        );

        fireEvent.click(
            screen.getByRole('button', { name: 'Sign In' })
        );

        await waitFor(() => {
            expect(mockPush).toHaveBeenCalledWith('/two-factor');
        });

        expect(mockLogin).not.toHaveBeenCalled();
    });

});
