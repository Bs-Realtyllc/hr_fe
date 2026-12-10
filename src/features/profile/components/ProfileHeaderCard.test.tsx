import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import ProfileHeaderCard from './ProfileHeaderCard';
import { useAuth } from '@/contexts/AuthContext';
import { ACCESS_ROLE_LABELS } from '../utils';
import type { Profile } from '@/types';
import type { MyProfileState } from '../hooks/useMyProfile';

vi.mock('@/contexts/AuthContext', () => ({
    useAuth: vi.fn(),
}));

vi.mock('@bsrealtyllc/design-system', () => ({
    BSRealtyAvatar: ({ name, src }: { name: string; src?: string }) => (
        <div data-testid="profile-avatar" data-name={name} data-src={src ?? ''} />
    ),
}));

const profile = {
    name: 'Prem Kathayat',
    email: 'prem@example.com',
    role: 'employee',
    designation: 'Frontend Developer',
    department: 'Engineering',
    start_date: '2024-03-15',
} as Profile;

const me = {
    photoRef: { current: null },
    photoPreview: 'https://example.com/profile.jpg',
    uploading: { photo: false },
    handlePhotoChange: vi.fn(() => vi.fn()),
} as unknown as MyProfileState;

describe('ProfileHeaderCard', () => {
    it('display employee name', () => {
        vi.mocked(useAuth).mockReturnValue({ user: { role: 'employee' } } as any);

        render(<ProfileHeaderCard profile={profile} me={me} />);

        expect(screen.getByText('Prem Kathayat')).toBeInTheDocument();
    });

    it('display employee email', () => {
        vi.mocked(useAuth).mockReturnValue({ user: { role: 'employee' } } as any);

        render(<ProfileHeaderCard profile={profile} me={me} />);

        expect(screen.getByText('prem@example.com')).toBeInTheDocument();
    });

    it('display get employee role', () => {
        vi.mocked(useAuth).mockReturnValue({ user: { role: 'employee' } } as any);

        render(<ProfileHeaderCard profile={profile} me={me} />);

        expect(screen.getByText(ACCESS_ROLE_LABELS.employee)).toBeInTheDocument();
    });

    it('display employee designation', () => {
        vi.mocked(useAuth).mockReturnValue({ user: { role: 'employee' } } as any);

        render(<ProfileHeaderCard profile={profile} me={me} />);

        expect(screen.getByText('Frontend Developer')).toBeInTheDocument();
    });

    it('display employee joining date', () => {
        vi.mocked(useAuth).mockReturnValue({ user: { role: 'employee' } } as any);

        render(<ProfileHeaderCard profile={profile} me={me} />);

        expect(screen.getByText('Member since')).toBeInTheDocument();
        expect(screen.getByText('Mar 2024')).toBeInTheDocument();
    });

    it('display employee profile picture', () => {
        vi.mocked(useAuth).mockReturnValue({ user: { role: 'employee' } } as any);

        render(<ProfileHeaderCard profile={profile} me={me} />);

        const avatar = screen.getByTestId('profile-avatar');

        expect(avatar).toHaveAttribute('data-name', 'Prem Kathayat');
        expect(avatar).toHaveAttribute(
            'data-src',
            'https://example.com/profile.jpg',
        );
    });

    it('updates the employee profile picture', () => {
        const updatedMe = {
            ...me,
            photoPreview: 'https://example.com/updated-profile.jpg',
        };

        vi.mocked(useAuth).mockReturnValue({
            user: { role: 'employee' },
        } as any);

        render(<ProfileHeaderCard profile={profile} me={updatedMe} />);

        const avatar = screen.getByTestId('profile-avatar');

        expect(avatar).toHaveAttribute(
            'data-src',
            'https://example.com/updated-profile.jpg',
        );
    });
});
