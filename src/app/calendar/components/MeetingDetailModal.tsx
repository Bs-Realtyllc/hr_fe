'use client';

import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { format } from 'date-fns';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import Button from '@/components/Button/Button';
import MaskIcon from '@/components/ui/MaskIcon';
import type { MeetingEvent } from '@/data/meetingStorage';
import { MeetingRoom } from './MeetingRoom';

interface MeetingDetailModalProps {
  meeting: MeetingEvent;
  onClose: () => void;
  onDeleted: (id: number) => void;
  onStatusChange: (id: number, status: MeetingEvent['livekit_room_status']) => void;
}

type RoomStatus = MeetingEvent['livekit_room_status'];

const STATUS_CONFIG: Record<string, { label: string; dot: string; text: string }> = {
  pending:  { label: 'Starting soon', dot: 'bg-yellow-400', text: 'text-yellow-600' },
  active:   { label: 'Live',          dot: 'bg-green-400 animate-pulse', text: 'text-green-600' },
  closed:   { label: 'Ended',         dot: 'bg-gray-400',  text: 'text-gray-500'  },
};

export function MeetingDetailModal({
  meeting: initialMeeting,
  onClose,
  onDeleted,
  onStatusChange,
}: MeetingDetailModalProps) {
  const { user } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [meeting, setMeeting] = useState<MeetingEvent>(initialMeeting);
  const [joining, setJoining] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  // Active meeting room state
  const [roomToken, setRoomToken] = useState<string | null>(null);
  const [roomUrl, setRoomUrl] = useState<string | null>(null);

  useEffect(() => { setMounted(true); }, []);

  const isOrganizer =
    user?.role === 'admin' ||
    (meeting.created_by != null && meeting.created_by === user?.id);

  const status: RoomStatus = meeting.livekit_room_status ?? 'pending';
  const statusCfg = STATUS_CONFIG[status ?? 'pending'];

  // Poll status while the meeting is pending or active
  const refreshStatus = useCallback(async () => {
    try {
      const data = await api.get<{ livekit_room_status: RoomStatus }>(`/google/meetings/${meeting.id}/status`);
      if (data.livekit_room_status !== meeting.livekit_room_status) {
        setMeeting(prev => ({ ...prev, livekit_room_status: data.livekit_room_status }));
        onStatusChange(meeting.id, data.livekit_room_status);
      }
    } catch { /* non-critical */ }
  }, [meeting.id, meeting.livekit_room_status, onStatusChange]);

  useEffect(() => {
    if (status === 'closed') return;
    refreshStatus();
    const id = setInterval(refreshStatus, 15_000);
    return () => clearInterval(id);
  }, [status, refreshStatus]);

  const handleJoin = async () => {
    setJoining(true);
    setError('');
    try {
      const data = await api.get<{ token: string; url: string; room: string }>(
        `/google/meetings/${meeting.id}/join`,
      );
      setRoomToken(data.token);
      setRoomUrl(data.url);
    } catch (err: any) {
      setError(err.message ?? 'Failed to join meeting');
    } finally {
      setJoining(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setError('');
    try {
      await api.delete(`/google/meetings/${meeting.id}`);
      onDeleted(meeting.id);
      onClose();
    } catch (err: any) {
      setError(err.message ?? 'Failed to cancel meeting');
      setDeleting(false);
    }
  };

  if (!mounted) return null;

  // Render the full-screen room when join succeeds
  if (roomToken && roomUrl) {
    return (
      <MeetingRoom
        meeting={meeting}
        token={roomToken}
        serverUrl={roomUrl}
        isOrganizer={isOrganizer}
        onLeave={() => { setRoomToken(null); setRoomUrl(null); }}
        onMeetingEnded={() => {
          setMeeting(prev => ({ ...prev, livekit_room_status: 'closed' }));
          onStatusChange(meeting.id, 'closed');
        }}
      />
    );
  }

  const isCancelled = meeting.livekit_room_status === 'closed' && meeting.attendees !== null;
  const canJoin = status === 'active';
  const isUpcoming = status === 'pending';

  return createPortal(
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="w-full md:w-[520px] bg-(--soft-white-light) rounded-lg p-6 flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1 flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full flex-shrink-0 ${statusCfg.dot}`} />
              <span className={`text-[11px] font-medium ${statusCfg.text}`}>{statusCfg.label}</span>
            </div>
            <h2 className="text-[18px] font-semibold text-[#17212B] leading-tight truncate">
              {meeting.title}
            </h2>
          </div>
          <MaskIcon src="/icons/cross.svg" size={20} onClick={onClose} className="flex-shrink-0 cursor-pointer" />
        </div>

        {/* Time */}
        <div className="flex items-center gap-2 text-[13px] text-[#475569]">
          <MaskIcon src="/icons/clock.svg" size={14} color="#64748b" />
          <span>
            {format(new Date(meeting.start_datetime), 'EEEE, MMM d yyyy')}
            {' · '}
            {format(new Date(meeting.start_datetime), 'hh:mm a')}
            {' – '}
            {format(new Date(meeting.end_datetime), 'hh:mm a')}
          </span>
        </div>

        {/* Creator */}
        {meeting.creator_name && (
          <div className="flex items-center gap-2 text-[12px] text-[#64748b]">
            <MaskIcon src="/icons/user-02.svg" size={14} color="#64748b" />
            <span>Organized by <span className="font-medium text-[#17212B]">{meeting.creator_name}</span></span>
          </div>
        )}

        {/* Description */}
        {meeting.description && (
          <p className="text-[13px] text-[#334155] bg-[#F8FAFC] rounded-md px-3 py-2 leading-relaxed">
            {meeting.description}
          </p>
        )}

        {/* Attendees */}
        {meeting.attendees && meeting.attendees.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium uppercase text-[#64748b] tracking-wide">
              Attendees ({meeting.attendees.length})
            </span>
            <div className="flex flex-wrap gap-1.5">
              {meeting.attendees.map(email => (
                <span
                  key={email}
                  className="inline-flex items-center rounded-full bg-[#EAF3F9] px-2.5 py-0.5 text-[11px] text-[#235E94]"
                >
                  {email}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Pending notice */}
        {isUpcoming && (
          <div className="flex items-start gap-2 rounded-md bg-yellow-50 border border-yellow-200 px-3 py-2 text-[12px] text-yellow-700">
            <span className="mt-0.5">⏳</span>
            <span>The meeting room will open automatically at the scheduled start time. Refresh to check.</span>
          </div>
        )}

        {/* Error */}
        {error && (
          <p className="text-[12px] text-red-600 bg-red-50 rounded-md px-3 py-2">{error}</p>
        )}

        {/* Actions */}
        <div className="flex items-center justify-between pt-1 border-t border-[#E2E8F0]">
          <div>
            {isOrganizer && status !== 'closed' && (
              <Button
                type="button"
                variant="text"
                size="small"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? 'Cancelling…' : 'Cancel meeting'}
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button type="button" variant="text" size="small" onClick={onClose}>
              Close
            </Button>

            {canJoin && (
              <Button
                type="button"
                variant="primary"
                size="small"
                onClick={handleJoin}
                disabled={joining}
              >
                {joining ? 'Joining…' : 'Join meeting'}
              </Button>
            )}

            {isUpcoming && (
              <Button
                type="button"
                variant="primary"
                size="small"
                onClick={refreshStatus}
              >
                Refresh status
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
