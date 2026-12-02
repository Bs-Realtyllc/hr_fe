'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError, errorMessage } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import type { AuthUser } from '@/types';
import Button from '@/components/ui/Button/Button'
import InputField from '@/components/ui/InputField/InputField';
import { validateEmail } from '@/lib/validation';
import { saveTwoFactorChallenge } from '@/lib/twoFactor';
import { routeAfterLogin } from '@/lib/welcome';

interface LoginResponse {
  token?: string;
  user?: AuthUser;
  tempToken?: string;
  requiresOtp?: boolean;
  requires2FA?: boolean;
  requiresTwoFactor?: boolean;
  twoFactorRequired?: boolean;
}

// get /auth/2fa/status — should_prompt is true only when 2FA is off and
// "Setup later" wasn't clicked in the last 30 days.
async function shouldPromptTwoFactor(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  try {
    // Explicit token: the user isn't stored as logged in yet at this point.
    const status = await api.get<{ should_prompt?: boolean }>('/auth/2fa/status', { token });
    return status?.should_prompt === true;
  } catch {
    return false; // don't block login on a failed check
  }
}

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showLoginForm, setShowLoginForm] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [requiresOtp, setRequiresOtp] = useState(false);
  const [tempToken, setTempToken] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);


  const [errorType, setErrorType] = useState<'default' | 'org'>('default');
  const [loading, setLoading] = useState(false);
  // Set by the redirect when a session runs out (/login?expired=1): skip the
  // welcome screen and say why they're here. Read from window rather than
  // useSearchParams so the page doesn't need a Suspense boundary.
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('expired') === '1') {
      setSessionExpired(true);
      setShowLoginForm(true);
    }
  }, []);

  async function finishLogin(token: string, user: AuthUser) {
    login(token, user);
    router.replace(await shouldPromptTwoFactor(token) ? '/two-factor/setup' : await routeAfterLogin(token));
  }

  // Validation
  const handleEmailChange = (value: string) => {
    setEmail(value);

    if (emailTouched) {
      setEmailError(validateEmail(value));
    }
  };

  const passwordError =
    passwordTouched && !password.trim()
      ? 'Password is required'
      : '';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (requiresOtp) {
        let data: LoginResponse;
        try {
          data = await api.public.post<LoginResponse>('/auth/verify-otp', { code: otp, tempToken });
        } catch (err) {
          if (!(err instanceof ApiError) || err.isNetworkError) throw err;
          setError(errorMessage(err, 'Verification failed'));
          return;
        }
        await finishLogin(data.token as string, data.user as AuthUser);
      } else {
        let data: LoginResponse;
        try {
          data = await api.public.post<LoginResponse>(
            '/auth/login',
            { email, password },
            { credentials: 'include' },
          );
        } catch (err) {
          if (!(err instanceof ApiError) || err.isNetworkError) throw err;
          setErrorType(err.status === 403 ? 'org' : 'default');
          setError(errorMessage(err, 'Login failed'));
          return;
        }
        const needsTwoFactor =
          data.requiresOtp || data.requires2FA || data.requiresTwoFactor || data.twoFactorRequired;
        if (needsTwoFactor && data.tempToken) {
          saveTwoFactorChallenge({ tempToken: data.tempToken, email });
          router.push('/two-factor');
          return;
        }
        // if (await isTwoFactorEnabled(data.token)) {
        //   saveTwoFactorChallenge({ tempToken: data.tempToken ?? data.token, email });
        //   router.push('/two-factor-auth');
        //   return;
        // }

        if (data.requiresOtp) {
          setRequiresOtp(true);
          setTempToken(data.tempToken ?? '');
          setOtp('');
          return;
        }
        await finishLogin(data.token as string, data.user as AuthUser);
      }
    } catch (err) {
      console.error('[AUTH] fetch error', err);
      setError('Unable to connect to server');
    } finally {
      setLoading(false);
    }
  }

  if (requiresOtp) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-header">
            <div className="auth-logo">
              <img src="/logos/hr-platform.svg" alt="HR Platform" width={28} height={28} />
            </div>
            <h1>Security Verification</h1>
            <p>Enter the 6-digit OTP code sent to your email.</p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="otp-input">Verification Code</label>
              <input
                id="otp-input"
                className="form-input"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                value={otp}
                onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                autoComplete="one-time-code"
                required
                autoFocus
                style={{
                  letterSpacing: '0.4em',
                  textAlign: 'center',
                  fontSize: '22px',
                  fontWeight: 'bold',
                }}
              />
            </div>

            {error && (
              <div className="auth-error">
                {error}
              </div>
            )}


            <Button
              type="submit"
              variant='primary'
              size='small'
              disabled={loading}>
              {loading ? 'Verifying…' : 'Verify & Sign In'}
            </Button>

            <div style={{ textAlign: 'center', marginTop: 16 }}>

              <Button className='underline'
                type="button"
                onClick={() => {
                  setRequiresOtp(false);
                  setTempToken('');
                  setError('');
                }}
                variant='text'
                size='small'
                disabled={loading}>
                Back to Sign In
              </Button>
            </div>
          </form>
        </div>
      </div>
    );
  }


  return (
    <>
      {
        // Login page
        showLoginForm ? (
          <div className=' w-full flex   min-h-screen'>
            <div className=' relative w-full lg:w-[812px] shrink-0 min-h-screen bg-(--soft-white-light) flex justify-center items-center'>
              <div className=' absolute top-7.5 left-4 lg:left-20  '>
                <img className='h-4 w-22 lg:h-5 lg:w-28' src="/logos/gitgi-hr-logo.svg" alt="" /></div >
              <div className='flex flex-col gap-9 justify-center items-center '>

                <div className='flex flex-col m-4 px-6 py-7 gap-6 text-center'>
                  <div className='flex flex-col items-center gap-3 '>
                    <h1 className='text-[22px] lg:text-[24px] font-semibold lg:font-medium text-(--neutral-normal) '>Sign In</h1>
                    <p className='text-(--gray-dark-active) font-medium lg:font-normal text-[14px] lg:text-[16px]'>Sign in with your authorized company email to access the hiring portal.</p>
                  </div>
                  {sessionExpired && !error && (
                    <div
                      role="status"
                      className="rounded-[8px] border border-(--blue-sky-light-active) bg-(--blue-sky-light) px-[16px] py-[12px] text-left text-[14px] text-(--neutral-normal)"
                    >
                      Your session expired. Please sign in again to continue where you left off.
                    </div>
                  )}
                  <form className=" flex flex-col gap-6 justify-center items-center" onSubmit={handleSubmit}>

                    <div className="w-full flex flex-col gap-3">
                      <InputField className='w-full' type="email"
                        value={email}
                        onChange={e => handleEmailChange(e.target.value)}
                        onBlur={() => {
                          setEmailTouched(true);
                          setEmailError(validateEmail(email));
                        }}
                        placeholder="you@company.com"
                        autoComplete="email"
                        variant={
                          emailTouched
                            ? emailError
                              ? 'error'
                              : 'success'
                            : 'default'
                        }
                        errorMessage={emailError ?? undefined}
                      // successMessage="Valid email address"

                      />


                      <InputField className='w-full' showPasswordToggle={true}
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        onBlur={() => setPasswordTouched(true)}
                        placeholder="••••••••"
                        autoComplete="current-password"
                        variant={passwordError ? 'error' : 'default'}
                        errorMessage={passwordError || undefined}
                      />

                      {error && (
                        <div className={errorType === 'org' ? 'auth-error auth-error-org' : 'auth-error'}>
                          {errorType === 'org' && <span style={{ fontSize: 16, marginRight: 8 }}>🔒</span>}
                          {error}
                        </div>
                      )}

                      <div className=' w-full flex justify-end' >
                        <a className='right-0 text-[14px] lg:text-[16px] font-semibold text-(--gray-dark-active)' href="/forgot-password"
                        >
                          Forgot password?
                        </a>
                      </div>
                    </div>

                    <Button
                      className='w-full'
                      type="submit"
                      variant='primary'
                      size='medium'
                      disabled={loading}>
                      {loading ? 'Signing in…' : 'Sign In'}
                    </Button>


                  </form>
                  <p className='text-[14px] lg:text-[16px] text-(--gray-dark-hover) font-medium text-center'>Don’t have access ? Contact your HR  administrator.</p>
                </div>
              </div >
            </div >

            <div className='hidden lg:flex flex-1 min-h-screen items-center justify-center bg-(--blue-dark-normal)'>
              <img
                className='w-full max-w-[499px] h-auto object-contain'
                src="/images/onboarding-login-page.png"
                alt="Login illustration"
              />
            </div>
          </div >
        ) : (
          // Onboarding screen
          <div className='w-full flex   min-h-screen'>
            <div className='relative w-full lg:w-[812px] lg:shrink-0 min-h-screen bg-(--soft-white-light) flex justify-center items-center'>
              <div className='absolute  top-7.5 left-4 lg:left-20 '>
                <img className='h-4 w-22 lg:h-5 lg:w-28' src="/logos/gitgi-hr-logo.svg" alt="" /></div >

              <div className=' mx-4 flex flex-col gap-9 justify-center items-center text-center '>

                <div className=' flex flex-col p-5 lg:px-6 lg:py-7 gap-4 lg:gap-6'>
                  <div className=' flex flex-col items-center gap-3'>
                    <h1 className='text-[22px] lg:text-[28px] font-medium lg:font-semibold text-(--neutral-normal)'>Welcome</h1>
                    <p className='text-(--gray-dark-active) font-medium text-[14px] lg:text-[16px]'>This portal is intended for authorized GITGI members only.</p>
                  </div>
                  <div className='flex flex-col items-center gap-6'>
                    <div className='flex flex-col gap-3 w-[302px]'>
                      <Button onClick={() => setShowLoginForm(true)}>Sign In</Button>

                      <a className='border-2 border-(--blue-dark-normal) text-(--blue-dark-normal) text-[16px] font-medium px-5 py-3 rounded-xl flex justify-center' href='/request-access' >Request Access</a>

                    </div>
                    <p className='text-(--gray-darker) text-[14px] lg:text-[16px] font-medium '>Don’t have access ? Contact your HR administrator.</p>
                  </div>
                </div>
              </div>
            </div >

            <div className='hidden lg:flex flex-1 min-h-screen items-center justify-center bg-(--blue-dark-normal)'>
              <img
                className='w-full max-w-[499px] h-auto object-contain'
                src="/images/onboarding-login-page.png"
                alt="Login illustration"
              />
            </div>
          </div >
        )
      }
    </>
  );
}
