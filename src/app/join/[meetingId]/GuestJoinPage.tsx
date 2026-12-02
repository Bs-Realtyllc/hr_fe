'use client';

import { useState, useEffect, useRef } from 'react';
import { format } from 'date-fns';
import { VoiceRoom } from '@/app/(app)/inbox/_components/VoiceRoom';
import { api } from '@/lib/api';
import { API_URL } from '@/config/env';

interface MeetingInfo {
  id: number;
  title: string;
  start_datetime: string;
  end_datetime: string;
  creator_name: string | null;
  status: string;
}

type Phase = 'loading' | 'prejoin' | 'joining' | 'lobby' | 'in-meeting' | 'left' | 'error';

function formatRange(start: string, end: string) {
  const s = new Date(start.endsWith('Z') ? start : `${start}Z`);
  const e = new Date(end.endsWith('Z') ? end : `${end}Z`);
  return `${format(s, 'EEE, MMM d')} · ${format(s, 'h:mm a')} – ${format(e, 'h:mm a')}`;
}

export default function GuestJoinPage({ meetingId }: { meetingId: string }) {
  const [phase, setPhase] = useState<Phase>('loading');
  const [info, setInfo] = useState<MeetingInfo | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [nameError, setNameError] = useState('');
  const [joinToken, setJoinToken] = useState('');
  const [joinUrl, setJoinUrl] = useState('');
  const [inLobby, setInLobby] = useState(true);
  const [micMuted, setMicMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Fetch public meeting info on mount
  useEffect(() => {
    api.public.get<MeetingInfo>(`/meeting-guest/${meetingId}/info`)
      .then((data) => {
        setInfo(data);
        setPhase('prejoin');
      })
      .catch((err) => {
        setErrorMsg(err.message ?? 'Meeting not found or has been cancelled.');
        setPhase('error');
      });
  }, [meetingId]);

  // Auto-focus the name input when pre-join screen is shown
  useEffect(() => {
    if (phase === 'prejoin') inputRef.current?.focus();
  }, [phase]);

  const handleAskToJoin = async () => {
    const name = displayName.trim();
    if (!name) { setNameError('Please enter your name.'); return; }
    if (name.length > 100) { setNameError('Name must be 100 characters or fewer.'); return; }
    setNameError('');
    setPhase('joining');

    try {
      const result = await api.public.post<{ token: string; url: string; room: string }>(
        `/meeting-guest/${meetingId}/join`,
        { displayName: name },
      );
      setJoinToken(result.token);
      setJoinUrl(result.url);
      setInLobby(true);
      setPhase('lobby');
    } catch (err: any) {
      setErrorMsg(err.message ?? 'Failed to join. Please try again.');
      setPhase('prejoin');
    }
  };

  /* ── Error / not-found ─────────────────────────────────────── */
  if (phase === 'error') {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center bg-[#0d1117] px-4">
        <div className="flex flex-col items-center gap-4 text-center max-w-sm">
          <div className="w-12 h-12 rounded-full bg-red-900/40 flex items-center justify-center">
            <svg className="w-6 h-6 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <p className="text-white text-lg font-semibold">Meeting not available</p>
          <p className="text-[#8b949e] text-sm">{errorMsg}</p>
        </div>
      </div>
    );
  }

  /* ── Left ──────────────────────────────────────────────────── */
  if (phase === 'left') {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center bg-[#0d1117] px-4">
        <div className="flex flex-col items-center gap-4 text-center max-w-sm">
          <div className="w-12 h-12 rounded-full bg-[#1c2128] flex items-center justify-center">
            <svg className="w-6 h-6 text-[#8b949e]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <p className="text-white text-lg font-semibold">You&apos;ve left the meeting</p>
          <p className="text-[#8b949e] text-sm">
            {info?.title ?? 'Meeting'} has ended for you.
          </p>
          <button
            type="button"
            onClick={() => { setPhase('prejoin'); setInLobby(true); setJoinToken(''); }}
            className="mt-2 px-4 py-2 text-sm font-medium rounded-md bg-[#21262d] hover:bg-[#30363d] text-white border border-[#30363d] transition-colors"
          >
            Rejoin
          </button>
        </div>
      </div>
    );
  }

  /* ── Loading ───────────────────────────────────────────────── */
  if (phase === 'loading') {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[#0d1117]">
        <div className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <span key={i} className="w-2 h-2 rounded-full bg-[#30363d] animate-pulse"
              style={{ animationDelay: `${i * 0.15}s` }} />
          ))}
        </div>
      </div>
    );
  }

  /* ── Pre-join ──────────────────────────────────────────────── */
  if (phase === 'prejoin' || phase === 'joining') {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center bg-[#0d1117] px-4 py-12">
        <div className="w-full max-w-sm flex flex-col gap-6">
          {/* Branding / logo area */}
          <div className="text-center">
            <span className="text-[#8b949e] text-xs font-medium tracking-widest uppercase">HR Platform</span>
          </div>

          {/* Meeting card */}
          <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-6 flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 shrink-0 rounded-lg bg-[#1f6feb]/20 flex items-center justify-center">
                <svg className="w-5 h-5 text-[#58a6ff]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M15 10l4.553-2.069A1 1 0 0121 8.882v6.236a1 1 0 01-1.447.894L15 14M3 8a2 2 0 012-2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8z" />
                </svg>
              </div>
              <div className="min-w-0">
                <p className="text-white font-semibold text-[15px] leading-tight">{info!.title}</p>
                {info!.creator_name && (
                  <p className="text-[#8b949e] text-xs mt-0.5">Hosted by {info!.creator_name}</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 text-[#8b949e] text-xs">
              <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {formatRange(info!.start_datetime, info!.end_datetime)}
            </div>
          </div>

          {/* Name input */}
          <div className="flex flex-col gap-2">
            <label htmlFor="displayName" className="text-[#e6edf3] text-sm font-medium">
              Your name
            </label>
            <input
              ref={inputRef}
              id="displayName"
              type="text"
              value={displayName}
              onChange={(e) => { setDisplayName(e.target.value); setNameError(''); setErrorMsg(''); }}
              onKeyDown={(e) => { if (e.key === 'Enter') handleAskToJoin(); }}
              placeholder="Enter your display name"
              maxLength={100}
              className="w-full px-3 py-2.5 bg-[#0d1117] border border-[#30363d] rounded-lg text-white text-sm placeholder:text-[#484f58] focus:outline-none focus:border-[#58a6ff] focus:ring-1 focus:ring-[#58a6ff] transition-colors"
            />
            {nameError && (
              <p className="text-xs text-red-400">{nameError}</p>
            )}
            {errorMsg && (
              <p className="text-xs text-red-400">{errorMsg}</p>
            )}
          </div>

          {/* CTA */}
          <button
            type="button"
            onClick={handleAskToJoin}
            disabled={phase === 'joining' || !displayName.trim()}
            className="w-full py-2.5 rounded-lg bg-[#238636] hover:bg-[#2ea043] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors"
          >
            {phase === 'joining' ? 'Joining…' : 'Ask to join'}
          </button>

          <p className="text-center text-[#484f58] text-xs">
            You&apos;ll wait in the lobby until the host admits you.
          </p>
        </div>
      </div>
    );
  }

  /* ── Lobby / In-meeting ────────────────────────────────────── */
  return (
    <div className="fixed inset-0 bg-[#0d1117] flex flex-col">
      {/* Minimal header */}
      <div className="flex items-center justify-between px-5 py-3 bg-[#161b22] border-b border-[#30363d] shrink-0">
        <div className="flex items-center gap-2">
          {inLobby ? (
            <div className="flex gap-1">
              {[0, 1, 2].map((i) => (
                <span key={i} className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"
                  style={{ animationDelay: `${i * 0.2}s` }} />
              ))}
            </div>
          ) : (
            <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          )}
          <span className="text-white text-[14px] font-semibold">{info?.title}</span>
          {inLobby && (
            <span className="text-[11px] text-amber-400 font-medium">· Waiting in lobby</span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setPhase('left')}
          className="px-3 py-1.5 text-[12px] font-medium rounded-md bg-[#30363d] hover:bg-[#3d444d] text-white transition-colors"
        >
          Leave
        </button>
      </div>

      {/* VoiceRoom + lobby overlay */}
      <div className="relative flex-1 overflow-hidden">
        <VoiceRoom
          token={joinToken}
          serverUrl={joinUrl}
          channelName={info?.title ?? 'Meeting'}
          micMuted={micMuted}
          deafened={deafened}
          onLeave={() => setPhase('left')}
          onMicMutedChange={setMicMuted}
          onDeafenedChange={setDeafened}
          inLobby={inLobby}
          onAdmitted={() => setInLobby(false)}
        />

        {/* Lobby waiting overlay */}
        {inLobby && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#0d1117]/95 gap-6 px-4">
            {/* Avatar placeholder */}
            <div className="w-20 h-20 rounded-full bg-[#1c2128] border-2 border-[#30363d] flex items-center justify-center text-2xl font-bold text-[#58a6ff] select-none">
              {displayName.trim().charAt(0).toUpperCase()}
            </div>

            <div className="flex flex-col items-center gap-2 text-center">
              <p className="text-white text-xl font-semibold">{displayName.trim()}</p>
              <p className="text-[#8b949e] text-sm">Waiting to be admitted to the meeting</p>
              <p className="text-[#484f58] text-xs max-w-xs">
                The meeting host will let you in shortly. You can also leave and come back.
              </p>
            </div>

            {/* Animated dots */}
            <div className="flex gap-2">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="w-2.5 h-2.5 rounded-full bg-amber-400"
                  style={{ animation: `pulse 1.4s ease-in-out ${i * 0.22}s infinite` }}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => setPhase('left')}
              className="mt-2 px-5 py-2 text-sm font-medium rounded-lg bg-[#21262d] hover:bg-[#30363d] text-[#c9d1d9] border border-[#30363d] transition-colors"
            >
              Leave lobby
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
