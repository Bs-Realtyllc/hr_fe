import { BACKEND_URL } from '@/config/env';

/** URL for an employee's profile photo (absolute URLs pass through). */
export function profilePhotoUrl(profilePicture?: string | null): string | undefined {
    if (!profilePicture) return undefined;
    if (profilePicture.startsWith('http')) return profilePicture;
    return `${BACKEND_URL}/uploads/profile/photo/${profilePicture}`;
}
