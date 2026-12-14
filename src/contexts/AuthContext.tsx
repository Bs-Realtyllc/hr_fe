'use client';
import { createContext, useContext, useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getUser, getToken, setAuth, clearAuth, isTokenExpired, forgetReturnPath } from '@/lib/auth';
import type { AuthUser } from '@/types';

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  sessionExpired: boolean;
  login: (token: string, user: AuthUser) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  // True when the stored token was found already expired on load, so the
  // login page can say "your session expired" instead of a plain sign-in.
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(() => {
    // A stored session whose token has already expired is dropped here, so
    // AppShell sends the visitor to /login before any page renders or fires
    // requests that would only come back 401.
    const stored = getToken();
    if (!stored || isTokenExpired(stored)) {
      if (stored) setSessionExpired(true);
      clearAuth();
      setUser(null);
      setToken(null);
    } else {
      setUser(getUser());
      setToken(stored);
    }
    setLoading(false);
  }, []);

  const queryClient = useQueryClient();

  // Keep every open tab on the same session. The `storage` event fires only
  // in the *other* tabs when one tab signs in or out, so a sign-out (or an
  // expired session) there signs this tab out too, and AppShell sends it to
  // /login; a sign-in as someone else swaps this tab to that user.
  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key !== 'hr_token' && e.key !== null) return; // null = storage cleared
      const next = getToken();
      queryClient.clear();
      if (!next) {
        setUser(null);
        setToken(null);
      } else {
        setUser(getUser());
        setToken(next);
      }
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [queryClient]);

  // Cached server data belongs to whoever was signed in; drop it whenever the
  // user changes so one person's data is never shown to the next.
  // (An expired session is handled by lib/api's full-page redirect, which
  // discards the cache anyway.)
  function login(tok: string, u: AuthUser) {
    queryClient.clear();
    setAuth(tok, u);
    setSessionExpired(false);
    setToken(tok);
    setUser(u);
  }

  // A deliberate sign-out shouldn't send the next person who signs in on
  // this tab back to the previous user's page.
  function logout() {
    queryClient.clear();
    clearAuth();
    forgetReturnPath();
    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, token, loading, sessionExpired, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
