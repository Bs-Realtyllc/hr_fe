import { beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '@/lib/api';
import { employeesApi } from '@/lib/queries/employees';
import { getQueryClient } from '@/providers/getQueryClient';
import { profileKeys } from './keys';
import { profileService } from './profileService';

// Mock API methods
vi.mock('@/lib/api', () => ({
  api: {
    get: vi.fn(),
    put: vi.fn(),
    patchForm: vi.fn(),
  },
}));

// Mock employee API
vi.mock('@/lib/queries/employees', () => ({
  employeesApi: {
    invalidate: vi.fn(),
  },
}));

// Mock Query Client
vi.mock('@/providers/getQueryClient', () => ({
  getQueryClient: vi.fn(),
}));

const mockProfile = {
  id: 1,
  name: 'Prem Kathayat',
  email: 'prem@example.com',
};

const mockDocuments = {
  status: 'success',
  files: [
    {
      id: 1,
      empId: 10,
      name: 'idFront',
      filename: 'citizenship.jpg',
      url: 'https://example.com/citizenship.jpg',
    },
  ],
};

const mockQueryClient = {
  fetchQuery: vi.fn(),
  invalidateQueries: vi.fn(),
};

describe('profileService', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(getQueryClient).mockReturnValue(mockQueryClient as any);

    mockQueryClient.fetchQuery.mockImplementation(async ({ queryFn }: any) => queryFn());

    mockQueryClient.invalidateQueries.mockResolvedValue(undefined);

    vi.mocked(api.get).mockResolvedValue(mockProfile as any);
    vi.mocked(api.put).mockResolvedValue(mockProfile as any);
    vi.mocked(api.patchForm).mockResolvedValue({
      documents: [
        {
          name: 'idFront',
          filename: 'citizenship.jpg',
        },
      ],
    } as any);

    vi.mocked(employeesApi.invalidate).mockResolvedValue(undefined);
  });

  // GET PROFILE
  it('fetches profile using the query cache', async () => {
    const result = await profileService.getProfile();

    expect(getQueryClient).toHaveBeenCalled();

    expect(mockQueryClient.fetchQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: profileKeys.me,
        queryFn: expect.any(Function),
      }),
    );

    expect(api.get).toHaveBeenCalledWith('/profile');

    expect(result).toEqual(mockProfile);
  });

  // INVALIDATE PROFILE
  it('invalidates the profile query cache', async () => {
    await profileService.invalidateProfile();

    expect(mockQueryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: profileKeys.me,
    });
  });

  // UPDATE PROFILE
  it('updates profile and invalidates related caches', async () => {
    const updateData = {
      name: 'Updated Name',
      email: 'updated@example.com',
    };

    const result = await profileService.updateProfile(updateData as any);

    expect(api.put).toHaveBeenCalledWith('/profile', updateData);

    expect(mockQueryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: profileKeys.me,
    });

    expect(employeesApi.invalidate).toHaveBeenCalled();

    expect(result).toEqual(mockProfile);
  });

  // GET DOCUMENTS
  it('fetches employee documents', async () => {
    vi.mocked(api.get).mockResolvedValue(mockDocuments as any);

    const result = await profileService.getDocuments();

    expect(api.get).toHaveBeenCalledWith('/profile/employee-docs');

    expect(result).toEqual(mockDocuments);
  });

  // UPLOAD DOCUMENTS
  it('uploads documents and invalidates profile cache', async () => {
    const formData = new FormData();

    formData.append(
      'idFront',
      new Blob(['test document'], { type: 'image/jpeg' }),
      'citizenship.jpg',
    );

    const result = await profileService.uploadDocuments('/profile/docs/id', formData);

    expect(api.patchForm).toHaveBeenCalledWith('/profile/docs/id', formData);

    expect(mockQueryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: profileKeys.me,
    });

    expect(result).toEqual({
      documents: [
        {
          name: 'idFront',
          filename: 'citizenship.jpg',
        },
      ],
    });
  });
});
