'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { VoiceRoom } from '@/app/(app)/inbox/_components/VoiceRoom';
import { api } from '@/lib/api';
import type { MeetingEvent } from '@/features/calendar/meetingsApi';

interface MeetingRoomProps {
  meeting: MeetingEvent;
  token: string;
  serverUrl: string;
  onLeave: () => void;
  onMeetingEnded?: () => void;
  isOrganizer: boolean;
}

export function MeetingRoom({
  meeting,
  token,
  serverUrl,
  onLeave,
  onMeetingEnded,
  isOrganizer,
}: MeetingRoomProps) {
  const [mounted, setMounted] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [participantCount, setParticipantCount] = useState(0);
  const [ending, setEnding] = useState(false);
  const [showEndConfirm, setShowEndConfirm] = useState(false);

  useEffect(() => { setMounted(true); }, []);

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
              {participantCount} participant{participantCount !== 1 ? 's' : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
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
      <div className="flex-1 overflow-hidden">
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
        />
      </div>
    </div>,
    document.body,
  );
}
