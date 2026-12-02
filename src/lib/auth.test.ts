import { describe, expect, it } from 'vitest';
import { forgetReturnPath, isTokenExpired, rememberReturnPath, takeReturnPath } from './auth';

function tokenWith(payload: object): string {
  const body = btoa(JSON.stringify(payload)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `header.${body}.signature`;
}

describe('isTokenExpired', () => {
  const now = 1_700_000_000_000;

  it('is false before exp', () => {
    expect(isTokenExpired(tokenWith({ exp: now / 1000 + 60 }), now)).toBe(false);
  });

  it('is true at or after exp', () => {
    expect(isTokenExpired(tokenWith({ exp: now / 1000 }), now)).toBe(true);
    expect(isTokenExpired(tokenWith({ exp: now / 1000 - 60 }), now)).toBe(true);
  });

  it('is false when the token has no exp', () => {
    expect(isTokenExpired(tokenWith({ id: 1 }), now)).toBe(false);
  });

  it('is true for a token it cannot read', () => {
    expect(isTokenExpired('not-a-jwt', now)).toBe(true);
    expect(isTokenExpired('a.%%%.c', now)).toBe(true);
  });
});

describe('return path', () => {
  it('remembers a page and hands it back once', () => {
    rememberReturnPath('/projects/12?tab=issues');
    expect(takeReturnPath()).toBe('/projects/12?tab=issues');
    expect(takeReturnPath()).toBeNull();
  });

  it('refuses paths outside the app and sign-in pages', () => {
    for (const bad of ['https://evil.com', '//evil.com', '/\\evil.com', 'projects', '/login', '/login?expired=1', '/two-factor/setup', '/welcome']) {
      rememberReturnPath(bad);
      expect(takeReturnPath()).toBeNull();
    }
  });

  it('forgets on request', () => {
    rememberReturnPath('/leaves');
    forgetReturnPath();
    expect(takeReturnPath()).toBeNull();
  });
});
