'use client';
import { useEffect, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import type { Flash } from '@/features/profile/hooks/useFlash';

export interface SignInDomain {
  domain: string;
  /** Current employees with an email on it. */
  employees: number;
}

/** "Ram@Gitgi.com" / "@gitgi.com" / " gitgi.com " → "gitgi.com" (the server checks it's a real domain). */
export function cleanDomain(input: string): string {
  const s = input.trim().toLowerCase();
  return s.slice(s.lastIndexOf('@') + 1);
}

/** Settings → Sign-in: email domains whose accounts can sign in (admin only). */
export function useSignInDomains(flash: Flash) {
  const [domains, setDomains] = useState<SignInDomain[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [draft, setDraft] = useState('');
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        setDomains(await api.get<SignInDomain[]>('/sign-in-domains'));
      } catch (err) {
        flash(errorMessage(err, 'Unable to load sign-in domains.'), 'err');
      } finally {
        setLoaded(true);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on mount
  }, []);

  const add = async () => {
    const domain = cleanDomain(draft);
    if (!domain) return;
    setAdding(true);
    try {
      setDomains(await api.post<SignInDomain[]>('/sign-in-domains', { domain }));
      setDraft('');
      flash(`People with an @${domain} email can now sign in.`);
    } catch (err) {
      flash(errorMessage(err, 'Unable to add the domain.'), 'err');
    } finally {
      setAdding(false);
    }
  };

  const remove = async (d: SignInDomain) => {
    const who = d.employees
      ? `${d.employees} current ${d.employees === 1 ? 'employee uses' : 'employees use'} it and won't be able to sign in.`
      : 'No current employee uses it.';
    if (!confirm(`Stop allowing @${d.domain}? ${who}`)) return;
    setRemoving(d.domain);
    try {
      setDomains(await api.delete<SignInDomain[]>(`/sign-in-domains/${encodeURIComponent(d.domain)}`));
      flash(`@${d.domain} removed.`);
    } catch (err) {
      flash(errorMessage(err, 'Unable to remove the domain.'), 'err');
    } finally {
      setRemoving(null);
    }
  };

  return { domains, loaded, draft, setDraft, adding, removing, add, remove };
}

export type SignInDomainsState = ReturnType<typeof useSignInDomains>;
