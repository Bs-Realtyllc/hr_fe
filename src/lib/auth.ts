import type { AuthUser } from '@/types';

export function getUser(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('hr_user');
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('hr_token');
}

/**
 * True when the JWT's `exp` has passed, or the token can't be read at all.
 * Only checks the clock, not the signature: the backend still decides
 * whether a token is valid. A token without `exp` counts as not expired.
 */
export function isTokenExpired(token: string, now: number = Date.now()): boolean {
  try {
    const part = token.split('.')[1];
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64)) as { exp?: unknown };
    if (typeof payload.exp !== 'number') return false;
    return payload.exp * 1000 <= now;
  } catch {
    return true;
  }
}

/** Where to send someone whose session has just expired. */
export const SESSION_EXPIRED_LOGIN_ROUTE = '/login?expired=1';

const RETURN_PATH_KEY = 'hr_return_to';

/**
 * Only same-app paths: must start with a single "/" (so "//evil.com" and
 * "https://…" are refused) and must not be a sign-in page itself.
 */
function isSafeReturnPath(path: string): boolean {
  if (!path.startsWith('/') || path.startsWith('//') || path.startsWith('/\\')) return false;
  const pathname = path.split(/[?#]/)[0];
  const authPages = ['/login', '/logout', '/two-factor', '/welcome', '/forgot-password', '/reset-password', '/request-access'];
  return !authPages.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/**
 * Remember the page someone was on when their session ended, so signing in
 * again brings them back to it. Kept in sessionStorage (this tab only), so it
 * survives the /two-factor and /welcome steps without being passed along.
 */
export function rememberReturnPath(path: string): void {
  if (typeof window === 'undefined' || !isSafeReturnPath(path)) return;
  try {
    sessionStorage.setItem(RETURN_PATH_KEY, path);
  } catch {
    /* storage unavailable: they land on the default page instead */
  }
}

/** Read and forget the remembered page. Null when there is none, or it isn't safe. */
export function takeReturnPath(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const path = sessionStorage.getItem(RETURN_PATH_KEY);
    sessionStorage.removeItem(RETURN_PATH_KEY);
    return path && isSafeReturnPath(path) ? path : null;
  } catch {
    return null;
  }
}

export function forgetReturnPath(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(RETURN_PATH_KEY);
  } catch {
    /* nothing to forget */
  }
}

let endingSession = false;

/**
 * The session is over (a request or the live connection was refused): keep
 * the current page for after re-login, clear the stored login, and reload
 * into the "session expired" sign-in page. Several failures at once only
 * redirect once.
 */
export function endExpiredSession(): void {
  if (typeof window === 'undefined' || endingSession) return;
  endingSession = true;
  rememberReturnPath(window.location.pathname + window.location.search);
  clearAuth();
  window.location.href = SESSION_EXPIRED_LOGIN_ROUTE;
}

export function setAuth(token: string, user: AuthUser): void {
  localStorage.setItem('hr_token', token);
  localStorage.setItem('hr_user', JSON.stringify(user));
}

export function updateUser(user: AuthUser): void {
  localStorage.setItem('hr_user', JSON.stringify(user));
}

export function clearAuth(): void {
  localStorage.removeItem('hr_token');
  localStorage.removeItem('hr_user');
}
