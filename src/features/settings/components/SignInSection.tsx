'use client';
import Button from '@/components/ui/Button/Button';
import { useAuth } from '@/contexts/AuthContext';
import { cleanDomain, type SignInDomainsState } from '../hooks/useSignInDomains';

/** Settings → Sign-in: which email domains can sign in. */
export default function SignInSection({ state }: { state: SignInDomainsState }) {
  const { domains, loaded, draft, setDraft, adding, removing, add, remove } = state;
  const { user } = useAuth();
  const myDomain = user ? cleanDomain(user.email) : '';
  const last = domains.length <= 1;

  if (!loaded) return <p className='text-[14px] text-(--soft-white-dark-active)'>Loading…</p>;

  return (
    <div className='flex flex-col gap-7 w-full max-w-[720px]'>
      <div>
        <h1 className='text-(--neutral-normal) text-[16px] font-semibold'>Allowed Email Domains</h1>
        <p className='text-(--soft-white-dark-active) text-[14px] font-medium'>
          Only people whose email ends in one of these can sign in. Removing a domain stops its accounts from signing in again
          (anyone already signed in stays signed in until they sign out).
        </p>
      </div>

      <form
        className='flex flex-wrap items-center gap-[12px]'
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <label htmlFor='new_domain' className='sr-only'>Domain to allow</label>
        <input
          id='new_domain'
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder='company.com'
          maxLength={253}
          className='min-w-[220px] flex-1 rounded-md border border-(--neutral-light-hover) bg-(--soft-white-light) px-3 py-2 text-[14px] text-(--gray-darker) outline-none focus:border-(--blue-sky-active)'
        />
        <Button variant='primary' size='small' type='submit' disabled={adding || !cleanDomain(draft)}>
          {adding ? 'Adding…' : 'Add Domain'}
        </Button>
      </form>

      <ul className='flex flex-col'>
        {domains.map((d) => {
          const mine = d.domain === myDomain;
          const why = mine ? "This is your own email's domain" : last ? 'At least one domain must stay allowed' : undefined;
          return (
            <li key={d.domain} className='flex items-center justify-between gap-[12px] border-b border-(--neutral-light-hover) py-3 last:border-0'>
              <div className='flex flex-col'>
                <span className='text-[14px] font-medium text-(--gray-darker)'>@{d.domain}</span>
                <span className='text-[13px] text-(--soft-white-dark-active)'>
                  {d.employees} current {d.employees === 1 ? 'employee' : 'employees'}
                  {mine && ' · your domain'}
                </span>
              </div>
              <span title={why}>
                <Button variant='text' size='small' type='button' disabled={!!why || removing === d.domain} onClick={() => remove(d)}>
                  {removing === d.domain ? 'Removing…' : 'Remove'}
                </Button>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
