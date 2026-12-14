
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import EmployeeDocuments from './EmployeeDocuments';
import { profileService } from '@/features/profile/api/profileService';

vi.mock('@/features/profile/api/profileService', () => ({
    profileService: {
        getDocuments: vi.fn(),
        uploadDocuments: vi.fn(),
    },
}));

vi.mock('@/components/ui/Button/Button', () => ({
    default: ({ children, ...props }: any) => (
        <button {...props}>{children}</button>
    ),
}));

vi.mock('@/components/ui/MaskIcon', () => ({
    default: () => <span data-testid="mask-icon" />,
}));

vi.mock('@/components/ui/FileUpload/FileUpload', () => ({
    default: ({ label, name }: any) => (
        <div data-testid={`file-upload-${name}`}>
            {label}
        </div>
    ),
}));

const mockDocuments = [
    {
        name: 'idFront',
        filename: 'citizenship-front.jpg',
        url: 'https://example.com/id-front.jpg',
    },
    {
        name: 'idBack',
        filename: 'citizenship-back.jpg',
        url: 'https://example.com/id-back.jpg',
    },
    {
        name: 'panFront',
        filename: 'pan-front.jpg',
        url: 'https://example.com/pan-front.jpg',
    },
];

describe('EmployeeDocuments', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        vi.mocked(profileService.getDocuments).mockResolvedValue({
            files: [],
        } as any);
    });

    it('fetch documents when component mounts', async () => {
        render(<EmployeeDocuments />);

        await waitFor(() => {
            expect(profileService.getDocuments).toHaveBeenCalledTimes(1);
        });
    });

    it('display all document sections', () => {
        render(<EmployeeDocuments />);

        expect(screen.getByRole('heading', { name: 'Personal Documents' }))
            .toBeInTheDocument();

        expect(screen.getByRole('heading', { name: 'Tax Documents' }))
            .toBeInTheDocument();

        expect(screen.getByRole('heading', { name: 'Educational Documents' }))
            .toBeInTheDocument();

        expect(screen.getByRole('heading', { name: 'Previous Experience' }))
            .toBeInTheDocument();

        expect(screen.getByRole('heading', { name: 'Employment Documents' }))
            .toBeInTheDocument();

        expect(screen.getByRole('heading', { name: 'Other Documents' }))
            .toBeInTheDocument();
    });

    it('display document upload fields', async () => {
        render(<EmployeeDocuments />);

        expect(
            screen.getByTestId('file-upload-idFront')
        ).toBeInTheDocument();

        expect(screen.getByTestId('file-upload-idBack'))
            .toBeInTheDocument();

        expect(screen.getByTestId('file-upload-panFront'))
            .toBeInTheDocument();

        expect(screen.getByTestId('file-upload-panBack'))
            .toBeInTheDocument();

        expect(screen.getByTestId('file-upload-educationCertificate'))
            .toBeInTheDocument();

        expect(screen.getByTestId('file-upload-experienceLetter'))
            .toBeInTheDocument();

        expect(screen.getByTestId('file-upload-contract'))
            .toBeInTheDocument();

        expect(screen.getByTestId('file-upload-otherDocument'))
            .toBeInTheDocument();
    });

    it('display existing document previews when files load successfully', async () => {
        vi.mocked(profileService.getDocuments).mockResolvedValue({
            files: mockDocuments,
        } as any);

        const mockBlob = new Blob(['test file'], {
            type: 'image/jpeg',
        });

        vi.stubGlobal(
            'fetch',
            vi.fn().mockResolvedValue({
                ok: true,
                blob: vi.fn().mockResolvedValue(mockBlob),
            })
        );

        render(<EmployeeDocuments />);

        await waitFor(() => {
            expect(fetch).toHaveBeenCalledTimes(3);
        });

        expect(
            screen.getByTestId('file-upload-idFront')
        ).toBeInTheDocument();
    });

    it('show error when document loading fails', async () => {
        vi.mocked(profileService.getDocuments).mockRejectedValue(
            new Error('Failed to fetch documents')
        );

        render(<EmployeeDocuments />);

        expect(
            await screen.findByText(
                'Error: Failed to fetch documents'
            )
        ).toBeInTheDocument();
    });

    it('ignore documents with unknown field names', async () => {
        vi.mocked(profileService.getDocuments).mockResolvedValue({
            files: [
                {
                    name: 'unknownDocument',
                    filename: 'unknown.jpg',
                    url: 'https://example.com/unknown.jpg',
                },
            ],
        } as any);

        render(<EmployeeDocuments />);

        await waitFor(() => {
            expect(profileService.getDocuments).toHaveBeenCalled();
        });

        expect(
            screen.getByText('Personal Documents')
        ).toBeInTheDocument();

        expect(
            screen.queryByText('unknown.jpg')
        ).not.toBeInTheDocument();
    });
});
