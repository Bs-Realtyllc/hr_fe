import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const handlers: Record<string, (arg: unknown) => void> = {};
const fakeSocket = {
  on: vi.fn((event: string, fn: (arg: unknown) => void) => {
    handlers[event] = fn;
    return fakeSocket;
  }),
  disconnect: vi.fn(),
};
vi.mock('socket.io-client', () => ({ io: vi.fn(() => fakeSocket) }));

describe('connectSocket', () => {
  let location: { href: string; pathname: string; search: string };

  beforeEach(() => {
    vi.resetModules(); // fresh endExpiredSession guard per test
    location = { href: '/inbox', pathname: '/inbox', search: '' };
    vi.stubGlobal('location', location);
    localStorage.setItem('hr_token', 'test-token');
    localStorage.setItem('hr_user', JSON.stringify({ id: 1 }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('returns null when nobody is signed in', async () => {
    localStorage.clear();
    const { connectSocket } = await import('./socket');
    expect(connectSocket()).toBeNull();
  });

  it('ends the session when the server rejects the token', async () => {
    const { connectSocket } = await import('./socket');
    connectSocket();
    handlers.connect_error(new Error('Invalid token'));
    expect(fakeSocket.disconnect).toHaveBeenCalled();
    expect(localStorage.getItem('hr_token')).toBeNull();
    expect(location.href).toBe('/login?expired=1');
    expect(sessionStorage.getItem('hr_return_to')).toBe('/inbox');
  });

  it('leaves other connection errors to socket.io reconnect', async () => {
    const { connectSocket } = await import('./socket');
    connectSocket();
    handlers.connect_error(new Error('websocket error'));
    expect(fakeSocket.disconnect).not.toHaveBeenCalled();
    expect(localStorage.getItem('hr_token')).toBe('test-token');
    expect(location.href).toBe('/inbox');
  });
});
