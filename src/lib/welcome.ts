// The post-login /welcome page is shown once per user (backend: employees.welcome_seen_at).
import { api } from '@/lib/api';
import { takeReturnPath } from '@/lib/auth';

/**
 * Where to land after a finished login: /welcome until it has been seen,
 * then the page they were on when their session expired, else the dashboard.
 */
export async function routeAfterLogin(token?: string): Promise<string> {
  // The page they were on when their session expired, if any (always read,
  // so a first-time user's welcome visit doesn't leave a stale one behind).
  const returnTo = takeReturnPath();
  try {
    // Explicit token: right after login the user may not be stored as logged in yet.
    const status = await api.get<{ seen?: boolean }>('/auth/welcome', token ? { token } : undefined);
    return status?.seen ? (returnTo ?? '/') : '/welcome';
  } catch {
    return returnTo ?? '/'; // don't trap people on the welcome page if the check fails
  }
}

export async function markWelcomeSeen(): Promise<void> {
  try {
    await api.post('/auth/welcome/seen');
  } catch {
    /* worst case they see the page once more */
  }
}
