'use client';

import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { VoiceRoom } from '@/app/(app)/inbox/_components/VoiceRoom';
import { api } from '@/lib/api';
import type { MeetingEvent } from '@/features/calendar/meetingsApi';

interface LobbyParticipant {
  identity: string;
  name: string;
  email: string;
}

interface MeetingRoomProps {
  meeting: MeetingEvent;
  token: string;
  serverUrl: string;
  onLeave: () => void;
  onMeetingEnded?: () => void;
  isOrganizer: boolean;
  inLobby?: boolean;
}

export function MeetingRoom({
  meeting,
  token,
  serverUrl,
  onLeave,
  onMeetingEnded,
  isOrganizer,
  inLobby: initialInLobby = false,
}: MeetingRoomProps) {
  const [mounted, setMounted] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [participantCount, setParticipantCount] = useState(0);
  const [ending, setEnding] = useState(false);
  const [showEndConfirm, setShowEndConfirm] = useState(false);

  // Lobby state: starts at whatever the join response said; cleared on admission
  const [inLobby, setInLobby] = useState(initialInLobby);

  // Organizer: list of participants waiting to be admitted
  const [lobbyParticipants, setLobbyParticipants] = useState<LobbyParticipant[]>([]);
  const [showLobbyPanel, setShowLobbyPanel] = useState(false);
  const [admitting, setAdmitting] = useState<string | null>(null);
  const lobbyPollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => { setMounted(true); }, []);

  // Organizer: poll for lobby participants every 4 seconds
  useEffect(() => {
    if (!isOrganizer) return;

    const fetchLobby = async () => {
      try {
        const data = await api.get<LobbyParticipant[]>(`/google/meetings/${meeting.id}/lobby`);
        setLobbyParticipants(data);
      } catch {
        // non-critical — keep last known state
      }
    };

    fetchLobby();
    lobbyPollRef.current = setInterval(fetchLobby, 4000);
    return () => {
      if (lobbyPollRef.current) clearInterval(lobbyPollRef.current);
    };
  }, [isOrganizer, meeting.id]);

  const handleAdmit = async (identity: string) => {
    setAdmitting(identity);
    try {
      await api.post(`/google/meetings/${meeting.id}/admit/${encodeURIComponent(identity)}`, {});
      setLobbyParticipants((prev) => prev.filter((p) => p.identity !== identity));
    } catch (err: any) {
      console.error('[MeetingRoom] Admit failed:', err.message);
    } finally {
      setAdmitting(null);
    }
  };

  const handleEndMeeting = async () => {
    setEnding(true);
    try {
      await api.post(`/google/meetings/${meeting.id}/end`, {});
      onMeetingEnded?.();
      onLeave();
    } catch (err: any) {
      console.error('[MeetingRoom] End meeting failed:', err.message);
      setEnding(false);
      setShowEndConfirm(false);
    }
  };

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[200] bg-[#0d1117] flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-3 bg-[#161b22] border-b border-[#30363d]">
        <div className="flex items-center gap-3">
          <div className="w-2.5 h-2.5 rounded-full bg-green-400 animate-pulse" />
          <div>
            <p className="text-white text-[15px] font-semibold leading-tight">{meeting.title}</p>
            <p className="text-[#8b949e] text-[11px]">
              {inLobby ? 'Waiting in lobby' : `${participantCount} participant${participantCount !== 1 ? 's' : ''}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Lobby badge — organizer only */}
          {isOrganizer && lobbyParticipants.length > 0 && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowLobbyPanel((v) => !v)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium rounded-md bg-amber-600 hover:bg-amber-700 text-white transition-colors"
              >
                Waiting
                <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-white text-amber-700 text-[10px] font-bold">
                  {lobbyParticipants.length}
                </span>
              </button>

              {showLobbyPanel && (
                <div className="absolute right-0 top-full mt-1 w-64 bg-[#1c2128] border border-[#30363d] rounded-lg shadow-xl z-10">
                  <p className="px-3 py-2 text-[11px] font-semibold text-[#8b949e] uppercase tracking-wider border-b border-[#30363d]">
                    Waiting in lobby
                  </p>
                  <ul className="max-h-48 overflow-y-auto">
                    {lobbyParticipants.map((p) => (
                      <li key={p.identity} className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-[#30363d]">
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-white truncate">{p.name}</p>
                          {p.email && (
                            <p className="text-[11px] text-[#8b949e] truncate">{p.email}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAdmit(p.identity)}
                          disabled={admitting === p.identity}
                          className="shrink-0 px-2 py-1 text-[11px] font-medium rounded bg-green-700 hover:bg-green-600 text-white disabled:opacity-50 transition-colors"
                        >
                          {admitting === p.identity ? '…' : 'Admit'}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {isOrganizer && !showEndConfirm && (
            <button
              type="button"
              onClick={() => setShowEndConfirm(true)}
              className="px-3 py-1.5 text-[12px] font-medium rounded-md bg-red-600 hover:bg-red-700 text-white transition-colors"
            >
              End for all
            </button>
          )}

          {showEndConfirm && (
            <div className="flex items-center gap-2">
              <span className="text-[12px] text-[#f0883e]">End meeting for everyone?</span>
              <button
                type="button"
                onClick={handleEndMeeting}
                disabled={ending}
                className="px-3 py-1.5 text-[12px] font-medium rounded-md bg-red-600 hover:bg-red-700 text-white disabled:opacity-60"
              >
                {ending ? 'Ending…' : 'Yes, end'}
              </button>
              <button
                type="button"
                onClick={() => setShowEndConfirm(false)}
                className="px-3 py-1.5 text-[12px] font-medium rounded-md bg-[#30363d] hover:bg-[#3d444d] text-white"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onLeave}
            className="px-3 py-1.5 text-[12px] font-medium rounded-md bg-[#30363d] hover:bg-[#3d444d] text-white transition-colors"
          >
            Leave
          </button>
        </div>
      </div>

      {/* VoiceRoom fills the rest */}
      <div className="relative flex-1 overflow-hidden">
        <VoiceRoom
          token={token}
          serverUrl={serverUrl}
          channelName={meeting.title}
          micMuted={micMuted}
          deafened={deafened}
          onLeave={onLeave}
          onMicMutedChange={setMicMuted}
          onDeafenedChange={setDeafened}
          onParticipantsChange={(p) => setParticipantCount(p.length)}
          inLobby={inLobby}
          onAdmitted={() => setInLobby(false)}
        />

        {/* Lobby waiting overlay — shown until the organiser admits the user */}
        {inLobby && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#0d1117]/95 gap-4">
            <div className="flex flex-col items-center gap-3">
              {/* Animated waiting indicator */}
              <div className="flex gap-1.5">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="w-2.5 h-2.5 rounded-full bg-amber-400"
                    style={{ animation: `pulse 1.4s ease-in-out ${i * 0.2}s infinite` }}
                  />
                ))}
              </div>
              <p className="text-white text-lg font-semibold">Waiting to be admitted</p>
              <p className="text-[#8b949e] text-sm text-center max-w-xs">
                The meeting organiser will let you in shortly.
              </p>
            </div>
            <button
              type="button"
              onClick={onLeave}
              className="mt-4 px-4 py-2 text-sm font-medium rounded-md bg-[#30363d] hover:bg-[#3d444d] text-white transition-colors"
            >
              Leave
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
