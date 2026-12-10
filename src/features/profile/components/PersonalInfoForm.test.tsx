import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import PersonalInfoForm from './PersonalInfoForm';
import type { Profile } from '@/types';

// Mock design system components
vi.mock('@bsrealtyllc/design-system', () => ({
    BSRealtyAvatar: ({ name }: { name: string }) => (
        <div data-testid="avatar">{name}</div>
    ),
}));

vi.mock('@/components/ui/Button/Button', () => ({
    default: ({ children, ...props }: any) => (
        <button {...props}>{children}</button>
    ),
}));

vi.mock('@/components/ui/InputField/InputField', () => ({
    default: ({ showPasswordToggle, ...props }: any) => (
        <input {...props} />
    ),
}));

vi.mock('./ProfileFieldRow', () => ({
    default: ({ label, htmlFor, children }: any) => (
        <div>
            <label htmlFor={htmlFor}>{label}</label>
            {children}
        </div>
    ),
}));
describe('PersonalInfoForm', () => {
    let profile: Profile;
    let me: any;
    let password: any;

    beforeEach(() => {
        vi.clearAllMocks();

        profile = {
            name: 'Prem Kathayat',
            email: 'prem@example.com',
            phone: '9800000000',
            role: 'admin',
            profile_picture: '/uploads/profile/prem.png',
        } as Profile;

        me = {
            form: {
                name: 'Prem Kathayat',
                email: 'prem@example.com',
                phone: '9800000000',
                role: 'admin',
            },
            setForm: vi.fn(),

            isNameEdit: false,
            setIsNameEdit: vi.fn(),

            isEmailEdit: false,
            setIsEmailEdit: vi.fn(),

            isPhoneEdit: false,
            setIsPhoneEdit: vi.fn(),

            photoRef: {
                current: {
                    click: vi.fn(),
                },
            },

            photoPreview: null,

            uploading: {
                photo: false,
            },

            deletePhoto: vi.fn(),
            savePersonal: vi.fn((e) => e.preventDefault()),
        };

        password = {
            pwForm: {
                current_password: '',
                new_password: '',
                confirm: '',
            },
            pwSaving: false,
            pwError: '',
            changePassword: vi.fn(),
            updatePw: vi.fn(),
        };
    });

    const renderComponent = () =>
        render(
            <PersonalInfoForm
                profile={profile}
                me={me}
                password={password}
            />
        );

    // Rendering tests
    describe('Rendering', () => {
        it('should render Profile Information heading', () => {
            renderComponent();

            expect(
                screen.getByText('Profile Information')
            ).toBeInTheDocument();
        });

        it('should display profile information', () => {
            renderComponent();

            expect(screen.getByLabelText('Full Name')).toHaveValue(
                'Prem Kathayat'
            );

            expect(screen.getByLabelText('Email')).toHaveValue(
                'prem@example.com'
            );

            expect(screen.getByLabelText('Phone No.')).toHaveValue(
                '9800000000'
            );
        });

        it('should display the user role as read-only', () => {
            renderComponent();

            const roleInput = screen.getByLabelText('Role');

            expect(roleInput).toHaveValue('Admin');
            expect(roleInput).toBeDisabled();
            expect(roleInput).toHaveAttribute('readonly');
        });

        it('should render profile avatar with user name', () => {
            renderComponent();

            expect(screen.getByTestId('avatar')).toHaveTextContent(
                'Prem Kathayat'
            );
        });
    });

    // Profile editing tests
    describe('Profile editing', () => {
        it('should enable name editing when Edit is clicked', () => {
            renderComponent();

            fireEvent.click(
                screen.getAllByRole('button', { name: 'Edit' })[0]
            );

            expect(me.setIsNameEdit).toHaveBeenCalledWith(true);
        });

        it('should enable email editing when Edit is clicked', () => {
            renderComponent();

            fireEvent.click(
                screen.getAllByRole('button', { name: 'Edit' })[1]
            );

            expect(me.setIsEmailEdit).toHaveBeenCalledWith(true);
        });

        it('should enable phone editing when Edit is clicked', () => {
            renderComponent();

            fireEvent.click(
                screen.getAllByRole('button', { name: 'Edit' })[2]
            );

            expect(me.setIsPhoneEdit).toHaveBeenCalledWith(true);
        });

        it('should call setForm when name changes', () => {
            renderComponent();

            fireEvent.change(screen.getByLabelText('Full Name'), {
                target: { value: 'New Name' },
            });

            expect(me.setForm).toHaveBeenCalled();
        });

        it('should call savePersonal when profile form is submitted', () => {
            renderComponent();

            fireEvent.submit(
                document.getElementById('personal-form')!
            );

            expect(me.savePersonal).toHaveBeenCalled();
        });
    });

    // Profile picture tests
    describe('Profile picture', () => {
        it('should trigger file input click when Update is clicked', () => {
            renderComponent();

            fireEvent.click(screen.getByRole('button', { name: 'Update' }));

            expect(me.photoRef.current.click).toHaveBeenCalled();
        });     
    });

    // Password tests
    describe('Login & Access', () => {
        it('should call updatePw when password input changes', () => {
            renderComponent();

            fireEvent.change(screen.getByLabelText('Old Password'), {
                target: { value: 'oldpassword123' },
            });

            expect(password.updatePw).toHaveBeenCalledWith(
                'current_password',
                'oldpassword123'
            );
        });

        it('should call changePassword when password form is submitted', async () => {
            password.pwForm = {
                current_password: 'old123',
                new_password: 'new123',
                confirm: 'new123',
            };

            renderComponent();

            fireEvent.submit(
                document.getElementById('password-form')!
            );

            await waitFor(() => {
                expect(password.changePassword).toHaveBeenCalled();
            });
        });

        it('should display password error message', () => {
            password.pwError = 'Current password is incorrect';

            renderComponent();

            expect(
                screen.getByRole('alert')
            ).toHaveTextContent('Current password is incorrect');
        });

        it('should display Changing while password is saving', () => {
            password.pwSaving = true;

            renderComponent();

            expect(
                screen.getByRole('button', { name: 'Changing…' })
            ).toBeDisabled();
        });
    });
});
