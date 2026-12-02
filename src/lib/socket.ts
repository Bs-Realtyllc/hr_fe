import { io, type Socket } from 'socket.io-client';
import { BACKEND_URL } from '@/config/env';
import { endExpiredSession, getToken } from '@/lib/auth';

/**
 * The messages hr_be's socket auth middleware (src/ws/inboxSocket.ts) rejects
 * a handshake with. Anything else (server down, network blip) is left to
 * socket.io's own reconnect.
 */
const AUTH_ERRORS = new Set(['Authentication required', 'Invalid token']);

/**
 * Open the live connection (/ws/inbox) with the stored token. Returns null
 * when nobody is signed in. If the server refuses the token, the session is
 * ended the same way an HTTP 401 ends it, instead of live updates silently
 * stopping.
 */
export function connectSocket(): Socket | null {
  const token = getToken();
  if (!token) return null;
  const socket = io(BACKEND_URL, { path: '/ws/inbox', auth: { token }, transports: ['websocket'] });
  socket.on('connect_error', (err) => {
    if (AUTH_ERRORS.has(err.message)) {
      socket.disconnect();
      endExpiredSession();
    }
  });
  return socket;
}
