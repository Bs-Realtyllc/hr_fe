
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import OrganizationSection from './OrganizationSection';
import type { Profile } from '@/types';

vi.mock('@/components/ui/Button/Button', () => ({
    default: ({ children, ...props }: any) => (
        <button {...props}>{children}</button>
    ),
}));

vi.mock('@/components/ui/InputField/InputField', () => ({
    default: (props: any) => <input {...props} />,
}));

vi.mock('./ProfileFieldRow', () => ({
    default: ({ label, htmlFor, children }: any) => (
        <div>
            <label htmlFor={htmlFor}>
                {label}
            </label>
            {children}
        </div>
    ),
}));

vi.mock('./NotificationInfo', () => ({
    default: ({ text }: any) => <span title={text}>Info</span>,
}));

describe('OrganizationSection', () => {
    let profile: any;
    let company: any;
    let team: any;

    beforeEach(() => {
        vi.clearAllMocks();

        profile = {
            id: 1,
            name: 'Prem Kathayat',
        } as Profile;

        company = {
            companyInfo: {
                name: 'GITGI',
                email: 'info@gitgi.com',
                website: 'https://gitgi.com',
                work_start: '09:00',
                work_end: '18:00',
                late_grace_minutes: '15',
            },
            setCompanyInfo: vi.fn(),
            isCompanyDirty: true,
            savingCompanyInfo: false,
            saveCompanyInfo: vi.fn(),

            isCompanyNameEdit: false,
            setIsCompanyNameEdit: vi.fn(),

            isCompanyEmailEdit: false,
            setIsCompanyEmailEdit: vi.fn(),

            isCompanyWebEdit: false,
            setIsCompanyWebEdit: vi.fn(),
        };

        team = {
            teamAccessLoaded: true,
            teamAccessMembers: [],
            openMemberMenuId: null,
            setOpenMemberMenuId: vi.fn(),
            viewMemberProfile: vi.fn(),
            openEditRole: vi.fn(),
        };
    });

    const renderComponent = (isAdmin = true) =>
        render(
            <OrganizationSection
                isAdmin={isAdmin}
                profile={profile}
                company={company}
                team={team}
            />
        );

    describe('Company Information', () => {
        it('should render company information fields', () => {
            renderComponent();

            expect(screen.getByDisplayValue('GITGI')).toBeInTheDocument();
            expect(screen.getByDisplayValue('info@gitgi.com')).toBeInTheDocument();
            expect(screen.getByDisplayValue('https://gitgi.com')).toBeInTheDocument();
        });

        it('should allow admin to edit company name', () => {
            renderComponent(true);

            fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[0]);

            expect(company.setIsCompanyNameEdit).toHaveBeenCalledWith(true);
        });

        it('should allow admin to edit company email', () => {
            renderComponent(true);

            fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[1]);

            expect(company.setIsCompanyEmailEdit).toHaveBeenCalledWith(true);
        });

        it('should allow admin to edit company website', () => {
            renderComponent(true);

            fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[2]);

            expect(company.setIsCompanyWebEdit).toHaveBeenCalledWith(true);
        });

        it('should call setCompanyInfo when company name changes', () => {
            renderComponent(true);

            fireEvent.change(screen.getByLabelText('Company Name'), {
                target: { value: 'New Company' },
            });

            expect(company.setCompanyInfo).toHaveBeenCalled();
        });

        it('should save company information when Enter is pressed in an input', () => {
            renderComponent(true);

            fireEvent.keyDown(screen.getByLabelText('Company Name'), {
                key: 'Enter',
            });

            expect(company.saveCompanyInfo).toHaveBeenCalledOnce();
        });
    });

    describe('Working Hours', () => {
        it('should display working hours information', () => {
            renderComponent();

            expect(screen.getByDisplayValue('09:00')).toBeInTheDocument();
            expect(screen.getByDisplayValue('18:00')).toBeInTheDocument();
            expect(screen.getByDisplayValue('15')).toBeInTheDocument();
        });
    });

    describe('Team Access', () => {
        it('should display Team Access for admin', () => {
            renderComponent(true);

            expect(screen.getByText('Team Access')).toBeInTheDocument();
        });

        it('should display empty message when no team members exist', () => {
            renderComponent(true);

            expect(screen.getByText('No team members found.')).toBeInTheDocument();
        });
    });
});
