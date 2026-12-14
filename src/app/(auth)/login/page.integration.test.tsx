
import React from 'react';
import {
    describe,
    it,
    expect,
    vi,
    beforeAll,
    afterAll,
    afterEach,
    beforeEach,
} from 'vitest';

import {
    render,
    screen,
    fireEvent,
    waitFor,
} from '@testing-library/react';
import {
    QueryClient,
    QueryClientProvider,
} from '@tanstack/react-query';

import { http, HttpResponse } from 'msw';

import LoginPage from './page';
import { AuthProvider } from '@/contexts/AuthContext';
import { server } from '@/test/server';
import { routeAfterLogin } from '@/lib/welcome';

// Mock only Next.js navigation
const { mockReplace, mockPush } = vi.hoisted(() => ({
    mockReplace: vi.fn(),
    mockPush: vi.fn(),
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({
        replace: mockReplace,
        push: mockPush,
    }),
}));

vi.mock('@/lib/welcome', () => ({
    routeAfterLogin: vi.fn(),
}));

beforeAll(() => {
    server.listen({ onUnhandledRequest: 'error' });
});

afterEach(() => {
    server.resetHandlers();
    vi.clearAllMocks();
});

afterAll(() => {
    server.close();
});

// Render with the real AuthProvider
function renderLoginPage() {
    const queryClient = new QueryClient({
        defaultOptions: {
            queries: {
                retry: false,
            },
            mutations: {
                retry: false,
            },
        },
    });

    return render(
        <QueryClientProvider client={queryClient}>
            <AuthProvider>
                <LoginPage />
            </AuthProvider>
        </QueryClientProvider>
    );
}

describe('LoginPage Integration Tests', () => {

    beforeEach(() => {
        vi.clearAllMocks();

        vi.mocked(routeAfterLogin).mockResolvedValue('/dashboard');
    });

    it('successfully logs in with valid credentials', async () => {

        // Mock backend login response
        server.use(
            http.post('*/auth/login', async ({ request }) => {
                const body = await request.json() as {
                    email: string;
                    password: string;
                };

                expect(body.email).toBe('test@example.com');
                expect(body.password).toBe('password123');

                return HttpResponse.json({
                    token: 'integration-test-token',
                    user: {
                        id: 1,
                        name: 'Test User',
                        email: 'test@example.com',
                        role: 'employee',
                    },
                });
            }),

            // 2FA status response
            http.get('*/auth/2fa/status', () => {
                return HttpResponse.json({
                    should_prompt: false,
                });
            })
        );

        renderLoginPage();

        // Open login form
        fireEvent.click(
            screen.getByRole('button', { name: 'Sign In' })
        );

        // Enter email
        fireEvent.change(
            screen.getByPlaceholderText('you@company.com'),
            {
                target: { value: 'test@example.com' },
            }
        );

        // Enter password
        fireEvent.change(
            screen.getByPlaceholderText('••••••••'),
            {
                target: { value: 'password123' },
            }
        );

        // Submit login form
        fireEvent.click(
            screen.getByRole('button', { name: 'Sign In' })
        );

        // Verify navigation after successful login
        await waitFor(() => {
            expect(mockReplace).toHaveBeenCalledWith('/dashboard');
        });
    });


    it('displays error when login credentials are incorrect', async () => {

        server.use(
            http.post('*/auth/login', () => {
                return HttpResponse.json(
                    {
                        message: 'Invalid email or password',
                    },
                    { status: 401 }
                );
            })
        );

        renderLoginPage();

        fireEvent.click(
            screen.getByRole('button', { name: 'Sign In' })
        );

        fireEvent.change(
            screen.getByPlaceholderText('you@company.com'),
            {
                target: { value: 'wrong@example.com' },
            }
        );

        fireEvent.change(
            screen.getByPlaceholderText('••••••••'),
            {
                target: { value: 'wrongpassword' },
            }
        );

        fireEvent.click(
            screen.getByRole('button', { name: 'Sign In' })
        );

        await waitFor(() => {
            expect(
                screen.getByText(/invalid email or password/i)
            ).toBeInTheDocument();
        });

        expect(mockReplace).not.toHaveBeenCalled();
    });


    it('redirects to two-factor page when backend requires OTP', async () => {

        server.use(
            http.post('*/auth/login', () => {
                return HttpResponse.json({
                    requiresOtp: true,
                    tempToken: 'temporary-token',
                });
            })
        );

        renderLoginPage();

        fireEvent.click(
            screen.getByRole('button', { name: 'Sign In' })
        );

        fireEvent.change(
            screen.getByPlaceholderText('you@company.com'),
            {
                target: { value: 'test@example.com' },
            }
        );

        fireEvent.change(
            screen.getByPlaceholderText('••••••••'),
            {
                target: { value: 'password123' },
            }
        );

        fireEvent.click(
            screen.getByRole('button', { name: 'Sign In' })
        );

        await waitFor(() => {
            expect(mockPush).toHaveBeenCalledWith('/two-factor');
        });
    });

});
