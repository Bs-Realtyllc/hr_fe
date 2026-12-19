'use client';
import { VscScreenFull, VscScreenNormal } from "react-icons/vsc";
import { createPortal } from 'react-dom';
import { useEffect, useRef, useState, useCallback } from 'react';
import { Icon } from './ui';
import {
  Room,
  RoomEvent,
  Track,
  ConnectionState,
  ConnectionQuality,
  VideoPresets,
  ScreenSharePresets,
  createAudioAnalyser,
  type RemoteTrackPublication,
  type RemoteParticipant,
  type VideoTrack,
} from 'livekit-client';

/* ── Types ─────────────────────────────────────────────────── */

export interface VoiceParticipant {
  identity: string;
  name: string;
  isMicMuted: boolean;
  isSpeaking: boolean;
  isLocal: boolean;
  isScreenSharing?: boolean;
  audioLevel?: number; // 0-1 RMS level
  isCameraOn?: boolean;
  videoTrack?: VideoTrack; // camera track (not screen share)
  handRaisedAt?: number;   // ms timestamp the hand went up; undefined = lowered
  role?: string;           // from the server-signed LiveKit token metadata
  connectionQuality?: ConnectionQuality;
}

/* Raise hand lives in a LiveKit participant attribute, so everyone — including
   people who join later — sees the same state without any backend storage. */
const HAND_ATTR = 'handRaised';
const HAND_TOPIC = 'hand';
const MODERATOR_ROLES = ['admin', 'lead'];

function handOf(p: { attributes?: Readonly<Record<string, string>> }) {
  const v = Number(p.attributes?.[HAND_ATTR] ?? '');
  return v > 0 ? v : undefined;
}
function roleOf(p: { metadata?: string }) {
  try { return p.metadata ? (JSON.parse(p.metadata).role as string | undefined) : undefined; } catch { return undefined; }
}

/* ── Connection strength (Discord-style ping) ──────────────── */

interface PingResult {
  ms: number;
  /** 'media': WebRTC round-trip time to the LiveKit server. 'signal': the
   *  signalling websocket's ping/pong RTT, used only when no media RTT is
   *  available. It is timed in JavaScript, so a busy tab inflates it; callers
   *  label it differently rather than present it as call quality. */
  source: 'media' | 'signal';
  /** True when media goes through a TURN relay, and `protocol` says whether
   *  over UDP or TCP. TCP/relay paths add real latency, so the tooltip shows them. */
  relayed?: boolean;
  protocol?: string;
}

interface RttSample { ms: number; relayed?: boolean; protocol?: string }

/** RTT of the candidate pair the transport is actually using, from one peer connection's stats. */
function rttFromReport(report: RTCStatsReport): RttSample | undefined {
  const stats = new Map<string, any>();
  report.forEach((s: any) => stats.set(s.id, s));

  // The transport names its selected pair. Older browsers that don't report
  // selectedCandidatePairId fall back to a nominated, succeeded pair, taking
  // the one that sent data most recently, not just the last one listed.
  let pair: any;
  stats.forEach(s => {
    if (s.type === 'transport' && s.selectedCandidatePairId) pair = stats.get(s.selectedCandidatePairId);
  });
  if (!pair) {
    stats.forEach(s => {
      if (s.type === 'candidate-pair' && s.nominated && s.state === 'succeeded'
        && (!pair || (s.lastPacketSentTimestamp ?? 0) > (pair.lastPacketSentTimestamp ?? 0))) pair = s;
    });
  }

  // Prefer the STUN check RTT on the selected pair; if the browser hasn't
  // measured one yet, use the RTCP RTT the server reports for our outgoing stream.
  let seconds: number | undefined = typeof pair?.currentRoundTripTime === 'number' ? pair.currentRoundTripTime : undefined;
  if (seconds === undefined) {
    stats.forEach(s => {
      if (s.type === 'remote-inbound-rtp' && typeof s.roundTripTime === 'number') seconds = s.roundTripTime;
    });
  }
  if (seconds === undefined) return undefined;

  const local = pair ? stats.get(pair.localCandidateId) : undefined;
  return {
    ms: seconds * 1000,
    relayed: local?.candidateType === 'relay',
    protocol: local?.relayProtocol ?? local?.protocol,
  };
}

/** Round-trip time in ms: WebRTC media path first, signalling socket as fallback.
 *  Reads one track from each peer connection (publisher = our upload,
 *  subscriber = our download) and reports the lower of the two. A one-off
 *  slow STUN check shouldn't paint the whole connection as bad. */
async function measurePing(room: Room): Promise<PingResult | undefined> {
  const firstTrack = (pubs: Iterable<{ track?: Track }>) => {
    for (const pub of pubs) if (pub.track) return pub.track;
    return undefined;
  };
  const candidates = [
    firstTrack(room.localParticipant.trackPublications.values()),
    firstTrack([...room.remoteParticipants.values()].flatMap(p => [...p.trackPublications.values()])),
  ].filter(Boolean) as Track[];

  let best: RttSample | undefined;
  for (const track of candidates) {
    try {
      const report = await track.getRTCStatsReport();
      const sample = report ? rttFromReport(report) : undefined;
      if (sample && (!best || sample.ms < best.ms)) best = sample;
    } catch { /* try the next one */ }
  }
  if (best) return { ms: best.ms, source: 'media', relayed: best.relayed, protocol: best.protocol };

  // No media flowing (e.g. alone + muted): use the signal client's ping/pong RTT.
  const signalRtt = (room as any).engine?.client?.rtt;
  return typeof signalRtt === 'number' && signalRtt > 0 ? { ms: signalRtt, source: 'signal' } : undefined;
}

/** Median of the last few readings, so one slow sample doesn't flip the bars to red. */
const PING_WINDOW = 5;
function smoothPing(history: number[], next: number): number {
  history.push(next);
  if (history.length > PING_WINDOW) history.shift();
  const sorted = [...history].sort((a, b) => a - b);
  return Math.round(sorted[Math.floor(sorted.length / 2)]);
}

/** Tooltip text for the local connection. */
function pingLabel(ping: PingResult): string {
  if (ping.source === 'signal') return `${ping.ms} ms (signalling estimate, not media)`;
  const route = ping.relayed ? ` · relayed over ${ping.protocol?.toUpperCase() ?? 'TURN'}` : ping.protocol === 'tcp' ? ' · over TCP' : '';
  return `${ping.ms} ms${route}`;
}

/** 0-3 bars, like Discord's connection icon. */
function barsFor(ping?: number, quality?: ConnectionQuality): number {
  if (quality === ConnectionQuality.Lost) return 0;
  if (ping !== undefined) return ping < 100 ? 3 : ping < 250 ? 2 : 1;
  if (quality === ConnectionQuality.Excellent) return 3;
  if (quality === ConnectionQuality.Good) return 2;
  if (quality === ConnectionQuality.Poor) return 1;
  return 0;
}
const BAR_COLORS = ['#f23f43', '#f23f43', '#f0b232', '#23a55a'];

function SignalBars({ bars, title, size = 14 }: { bars: number; title: string; size?: number }) {
  return (
    <span className="inline-flex items-end gap-[2px]" style={{ height: size }} title={title} aria-label={title}>
      {[1, 2, 3].map(i => (
        <span
          key={i}
          className="w-[3px] rounded-sm"
          style={{ height: `${i * 33}%`, background: i <= bars ? BAR_COLORS[bars] : 'rgba(255,255,255,0.2)' }}
        />
      ))}
    </span>
  );
}

const QUALITY_LABEL: Record<string, string> = {
  [ConnectionQuality.Excellent]: 'Excellent connection',
  [ConnectionQuality.Good]: 'Good connection',
  [ConnectionQuality.Poor]: 'Poor connection',
  [ConnectionQuality.Lost]: 'Connection lost',
};

/* Short two-tone chime when someone raises their hand. */
function playHandChime() {
  try {
    const ctx = new AudioContext();
    [660, 880].forEach((f, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
      const t = ctx.currentTime + i * 0.12;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.start(t); o.stop(t + 0.2);
    });
    setTimeout(() => ctx.close().catch(() => {}), 600);
  } catch { /* audio not available */ }
}

interface VoiceRoomProps {
  token: string;
  serverUrl: string;
  channelName: string;
  micMuted: boolean;
  deafened: boolean;
  onLeave: () => void;
  onMicMutedChange: (muted: boolean) => void;
  onDeafenedChange: (deafened: boolean) => void;
  onParticipantsChange?: (participants: VoiceParticipant[]) => void;
  /** Someone else raised their hand (also fires while the call view is hidden). */
  onHandRaised?: (name: string) => void;
  /** Shown when the local user's hand is lowered by a moderator. */
  onHandLoweredByOther?: (byName: string) => void;
  /** Whether this panel is currently visible (not CSS display:none). Used to
   *  resume video playback after being hidden by tab-switching within the app. */
  isVisible?: boolean;
  /** When true the user is in the lobby (canPublish/canSubscribe are false).
   *  Skips mic/camera setup on connect. */
  inLobby?: boolean;
  /** Called when the organiser admits the lobby user (permissions upgraded). */
  onAdmitted?: () => void;
}

/** Set to false if you want people to join with camera off. */
const START_WITH_CAMERA = false;

/* ── Web Audio VAD ─────────────────────────────────────────── */

/** Returns a cleanup fn. Calls onLevel(0-1) about 10 times a second.
 *  Reads the microphone track LiveKit already publishes. It never opens a
 *  second getUserMedia capture, which could fight the browser's echo
 *  cancellation and push Bluetooth headsets into low-quality call mode. It
 *  only reports a change, so the call view doesn't re-render on every frame. */
function startLocalVAD(
  room: Room,
  onLevel: (level: number) => void,
): () => void {
  const track = room.localParticipant.getTrackPublication(Track.Source.Microphone)?.audioTrack;
  if (!track) return () => {};

  const { calculateVolume, cleanup } = createAudioAnalyser(track, { smoothingTimeConstant: 0.6 });
  let last = -1;
  const id = setInterval(() => {
    const level = Math.min(calculateVolume() * 4, 1); // amplify for visual sensitivity
    if (Math.abs(level - last) < 0.03) return;
    last = level;
    onLevel(level);
  }, 100);

  return () => {
    clearInterval(id);
    cleanup().catch(() => {}); // closes the analyser only; the mic track keeps publishing
  };
}

/* ── Camera video element ──────────────────────────────────── */

/** Attaches a LiveKit video track to a <video> and detaches on change/unmount. */
function ParticipantVideo({ track, mirror = false }: { track: VideoTrack; mirror?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    track.attach(el);
    return () => {
      track.detach(el);
    };
  }, [track]);

  // muted: audio is played separately through the <audio> elements
  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted
      className={`h-full w-full object-cover ${mirror ? '-scale-x-100' : ''}`}
    />
  );
}

/* ── Component ─────────────────────────────────────────────── */

export function VoiceRoom({
  token,
  serverUrl,
  channelName,
  micMuted,
  deafened,
  onLeave,
  onMicMutedChange,
  onDeafenedChange,
  onParticipantsChange,
  onHandRaised,
  onHandLoweredByOther,
  isVisible = true,
  inLobby = false,
  onAdmitted,
}: VoiceRoomProps) {
  // Room event handlers are registered once on mount; read callbacks through
  // refs so they always reach the parent's latest closures.
  const cbRef = useRef({ onParticipantsChange, onHandRaised, onHandLoweredByOther, onAdmitted });
  cbRef.current = { onParticipantsChange, onHandRaised, onHandLoweredByOther, onAdmitted };
  const inLobbyRef = useRef(inLobby);
  useEffect(() => { inLobbyRef.current = inLobby; }, [inLobby]);
  const roomRef        = useRef<Room | null>(null);
  const audioRefs      = useRef<Map<string, HTMLAudioElement>>(new Map());
  const screenVideoRef = useRef<Map<string, HTMLVideoElement>>(new Map());
  const permStatusRef  = useRef<PermissionStatus | null>(null);
  const vadCleanupRef  = useRef<(() => void) | null>(null);
  // Ref that always holds the current deafened value so the TrackSubscribed
  // closure (registered once on mount) doesn't use a stale captured value.
  const deafenedRef    = useRef(deafened);
  // Container ref for video-resume nudging.
  const panelRef       = useRef<HTMLDivElement>(null);
  // Always mounted (visibility toggled by CSS, not conditional render) so this
  // node already exists in the DOM the moment a screen-share track arrives —
  // waiting for React to mount it off the `screenSharerName` state update is
  // one tick too late for the very first TrackSubscribed/LocalTrackPublished event.
  const screenshareContainerRef = useRef<HTMLDivElement | null>(null);
  const setScreenshareContainer = useCallback((el: HTMLDivElement | null) => {
    screenshareContainerRef.current = el;
    if (!el) return;
    screenVideoRef.current.forEach(v => {
      if (v.parentElement !== el) el.appendChild(v);
      v.play().catch(() => {});
    });
  }, []);

  const [participants, setParticipants]         = useState<VoiceParticipant[]>([]);
  const [connState, setConnState]               = useState<ConnectionState>(ConnectionState.Disconnected);
  const [error, setError]                       = useState<string | null>(null);
  const [screenSharing, setScreenSharing]       = useState(false);
  const [screenSharerName, setScreenSharerName] = useState<string | null>(null);
  const [audioBlocked, setAudioBlocked]         = useState(false);
  const [micDenied, setMicDenied]               = useState(false);
  const [cameraDenied, setCameraDenied]         = useState(false);
  const [localLevel, setLocalLevel]             = useState(0);  // 0-1 RMS
  const [screenShareFullScreen, setScreenShareFullScreen] = useState<boolean>(false)
  const [ping, setPing]                         = useState<PingResult | undefined>(undefined);
  /** Spotlighted participant (click a tile to pin/unpin), Discord/Zoom-style. */
  const [pinnedIdentity, setPinnedIdentity]     = useState<string | null>(null);

  const localCameraOn = participants.find(p => p.isLocal)?.isCameraOn ?? false;

  /* ── Sync participants ──────────────────────────────────── */
  const syncParticipants = useCallback((room: Room, overrideLocalLevel?: number) => {
    const list: VoiceParticipant[] = [];
    const level = overrideLocalLevel ?? localLevel;

    const local = room.localParticipant;
    const localSpeaking = local.isSpeaking || (!local.isMicrophoneEnabled ? false : level > 0.08);
    list.push({
      identity: local.identity,
      name: local.name ?? local.identity,
      isMicMuted: !local.isMicrophoneEnabled,
      isSpeaking: localSpeaking,
      isLocal: true,
      isScreenSharing: local.isScreenShareEnabled,
      audioLevel: level,
      isCameraOn: local.isCameraEnabled,
      videoTrack: local.getTrackPublication(Track.Source.Camera)?.videoTrack,
      handRaisedAt: handOf(local),
      role: roleOf(local),
      connectionQuality: local.connectionQuality,
    });

    let sharerName: string | null = null;
    room.remoteParticipants.forEach((p: RemoteParticipant) => {
      if (p.isScreenShareEnabled) sharerName = p.name ?? p.identity;
      list.push({
        identity: p.identity,
        name: p.name ?? p.identity,
        isMicMuted: !p.isMicrophoneEnabled,
        isSpeaking: p.isSpeaking,
        isLocal: false,
        isScreenSharing: p.isScreenShareEnabled,
        audioLevel: p.isSpeaking ? 0.6 : 0,
        isCameraOn: p.isCameraEnabled,
        videoTrack: p.getTrackPublication(Track.Source.Camera)?.videoTrack,
        handRaisedAt: handOf(p),
        role: roleOf(p),
        connectionQuality: p.connectionQuality,
      });
    });
    if (local.isScreenShareEnabled) sharerName = local.name ?? local.identity;
    setScreenSharerName(sharerName);

    setParticipants(list);
    cbRef.current.onParticipantsChange?.(list);
  }, [localLevel]);

  // Always points to the latest syncParticipants so room event handlers
  // registered once on mount ([] dep) always call the current version.
  const syncRef = useRef(syncParticipants);
  syncRef.current = syncParticipants;

  /* ── Screen share video attach/detach (local + remote) ──── */
  function attachScreenShareVideo(track: Track, key: string) {
    const video = document.createElement('video');
    video.autoplay = true;
    video.playsInline = true;
    video.muted = true; // screen-share video carries no audio track of its own
    video.style.width = '100%';
    video.style.borderRadius = '8px';
    track.attach(video);
    video.play().catch(() => {});
    screenVideoRef.current.set(key, video);
    screenshareContainerRef.current?.appendChild(video);
  }

  function detachScreenShareVideo(key: string, track?: Track) {
    const video = screenVideoRef.current.get(key);
    if (!video) return;
    track?.detach(video);
    video.remove();
    screenVideoRef.current.delete(key);
  }

  /* ── Connect on mount ───────────────────────────────────── */
  useEffect(() => {
    let room: Room | undefined;
    // React StrictMode mounts → unmounts → mounts in dev. Without this flag the
    // first (discarded) mount would still finish connecting in the background
    // and leave a ghost participant in the LiveKit room.
    let cancelled = false;
    const audios  = audioRefs.current;
    const screens = screenVideoRef.current;

    async function connect() {
      /* ── Pre-flight: check mic permission ── */
      if (typeof navigator !== 'undefined' && navigator.permissions) {
        try {
          const status = await navigator.permissions.query({ name: 'microphone' as PermissionName });
          permStatusRef.current = status;

          if (status.state === 'denied') {
            setMicDenied(true);
          }

          status.addEventListener('change', () => {
            if (status.state === 'denied') {
              setMicDenied(true);
              onMicMutedChange(true);
              roomRef.current?.localParticipant.setMicrophoneEnabled(false).catch(() => {});
              vadCleanupRef.current?.();
              vadCleanupRef.current = null;
            } else {
              setMicDenied(false);
            }
          });
        } catch {
          /* Browser doesn't support permissions API — proceed anyway */
        }
      }

      if (cancelled) return;
      try {
        const r = new Room({
          adaptiveStream: true,
          dynacast: true,
          audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          videoCaptureDefaults: { resolution: VideoPresets.h720.resolution },
          publishDefaults: {
            videoCodec: 'vp9',   // sharper picture at the same bandwidth
            backupCodec: true,   // also sends VP8 for browsers that can't decode VP9
            simulcast: true,
            dtx: true,           // send almost nothing during silence
            red: true,           // redundant audio packets survive packet loss
            screenShareEncoding: ScreenSharePresets.h1080fps15.encoding,
          },
        });
        room = r;
        roomRef.current = r;

        r.on(RoomEvent.ConnectionStateChanged, (state: ConnectionState) => {
          setConnState(state);
        });

        // All handlers use syncRef.current so they always call the latest
        // syncParticipants even though these handlers are registered only once.
        r.on(RoomEvent.ParticipantConnected,    () => syncRef.current(r));
        r.on(RoomEvent.ParticipantDisconnected, () => syncRef.current(r));
        r.on(RoomEvent.ActiveSpeakersChanged,   () => syncRef.current(r));
        r.on(RoomEvent.LocalTrackPublished,     (pub) => {
          if (pub.source === Track.Source.ScreenShare && pub.track) {
            attachScreenShareVideo(pub.track, 'local');
          }
          syncRef.current(r); // also picks up the local camera track
        });
        r.on(RoomEvent.LocalTrackUnpublished,   (pub) => {
          if (pub.source === Track.Source.ScreenShare) {
            detachScreenShareVideo('local');
          }
          syncRef.current(r);
        });
        r.on(RoomEvent.ParticipantAttributesChanged, (changed, participant) => {
          if (HAND_ATTR in changed && participant.identity !== r.localParticipant.identity && handOf(participant)) {
            playHandChime();
            cbRef.current.onHandRaised?.(participant.name ?? participant.identity);
          }
          syncRef.current(r);
        });
        r.on(RoomEvent.DataReceived, (payload, sender, _kind, topic) => {
          if (topic !== HAND_TOPIC || !sender) return;
          try {
            const msg = JSON.parse(new TextDecoder().decode(payload));
            // Only honour "lower hand" from moderators (role is server-signed).
            if (msg?.type === 'lower' && MODERATOR_ROLES.includes(roleOf(sender) ?? '') && handOf(r.localParticipant)) {
              r.localParticipant.setAttributes({ [HAND_ATTR]: '' }).then(() => syncRef.current(r)).catch(() => {});
              cbRef.current.onHandLoweredByOther?.(sender.name ?? sender.identity);
            }
          } catch { /* ignore malformed */ }
        });
        r.on(RoomEvent.ConnectionQualityChanged, () => syncRef.current(r));
        r.on(RoomEvent.TrackMuted,              () => syncRef.current(r));
        r.on(RoomEvent.TrackUnmuted,            () => syncRef.current(r));
        // Lobby → admitted: permissions are upgraded by the organiser via the server SDK.
        r.on(RoomEvent.ParticipantPermissionsChanged, (prevPermissions, participant) => {
          if (participant.identity !== r.localParticipant.identity) return;
          const wasLobby   = prevPermissions?.canPublish === false;
          const isAdmitted = participant.permissions?.canPublish === true;
          if (wasLobby && isAdmitted) {
            // Enable mic automatically on admission (camera stays off per START_WITH_CAMERA)
            r.localParticipant.setMicrophoneEnabled(true).catch(() => {});
            cbRef.current.onAdmitted?.();
          }
          syncRef.current(r);
        });
        r.on(RoomEvent.AudioPlaybackStatusChanged, () => {
          setAudioBlocked(!r.canPlaybackAudio);
        });

        r.on(RoomEvent.TrackSubscribed, (track, _pub: RemoteTrackPublication, participant: RemoteParticipant) => {
          if (track.kind === Track.Kind.Audio) {
            const audio = new Audio();
            audio.autoplay = true;
            // Use ref so we read the live deafened value, not the stale mount-time closure.
            audio.muted = deafenedRef.current;
            track.attach(audio);
            audio.play().catch(() => setAudioBlocked(true));
            audioRefs.current.set(participant.identity, audio);
          } else if (track.kind === Track.Kind.Video && track.source === Track.Source.ScreenShare) {
            attachScreenShareVideo(track, participant.identity);
          }
          // Camera video is rendered by <ParticipantVideo> from syncRef.current()
          syncRef.current(r);
        });

        r.on(RoomEvent.TrackUnsubscribed, (track, _pub: RemoteTrackPublication, participant: RemoteParticipant) => {
          if (track.kind === Track.Kind.Audio) {
            const audio = audioRefs.current.get(participant.identity);
            if (audio) { track.detach(audio); audio.pause(); audioRefs.current.delete(participant.identity); }
          } else if (track.kind === Track.Kind.Video && track.source === Track.Source.ScreenShare) {
            detachScreenShareVideo(participant.identity, track);
          }
          syncRef.current(r);
        });

        await r.connect(serverUrl, token, { autoSubscribe: true });
        if (cancelled) { r.disconnect(); return; }

        /* Enable mic only if not in lobby and permission not denied */
        if (!inLobbyRef.current && !micMuted && permStatusRef.current?.state !== 'denied') {
          try {
            await r.localParticipant.setMicrophoneEnabled(true);
          } catch (err: any) {
            const name = err?.name ?? '';
            if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
              setMicDenied(true);
              onMicMutedChange(true);
            } else if (name === 'NotFoundError') {
              setError('No microphone found. Connect a mic and rejoin.');
            }
          }
        }

        /* Camera is independent of the mic: a missing/denied camera must not break voice */
        if (START_WITH_CAMERA && !inLobbyRef.current) {
          try {
            await r.localParticipant.setCameraEnabled(true);
          } catch (err: any) {
            const name = err?.name ?? '';
            if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
              setCameraDenied(true);
            }
            // NotFoundError etc.: just continue as audio-only
          }
        }

        syncParticipants(r);
        setAudioBlocked(!r.canPlaybackAudio);

        /* ── Start Web Audio API VAD for local participant ── */
        if (permStatusRef.current?.state !== 'denied') {
          vadCleanupRef.current = startLocalVAD(r, level => {
            setLocalLevel(level);
            // Also directly update the local participant entry for live ring
            if (roomRef.current) {
              setParticipants(prev => prev.map(p =>
                p.isLocal
                  ? { ...p, audioLevel: level, isSpeaking: p.isMicMuted ? false : level > 0.08 }
                  : p,
              ));
            }
          });
        }
      } catch (err: any) {
        if (cancelled) return;
        const name = err?.name ?? '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setMicDenied(true);
        } else if (name === 'NotFoundError') {
          setError('No microphone device found. Connect a mic and try again.');
        } else {
          setError(err?.message ?? 'Failed to connect to voice channel');
        }
      }
    }

    connect();

    const onPageHide = () => { room?.disconnect(); };
    window.addEventListener('pagehide', onPageHide);

    return () => {
      // Leaving the channel, switching channels or navigating away from /inbox
      // all unmount this component — always hang up so nobody stays "in call".
      cancelled = true;
      window.removeEventListener('pagehide', onPageHide);
      permStatusRef.current = null;
      vadCleanupRef.current?.();
      vadCleanupRef.current = null;
      audios.forEach(audio => { audio.pause(); audio.srcObject = null; });
      audios.clear();
      screens.forEach(v => v.remove());
      screens.clear();
      room?.disconnect();
      roomRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── Poll ping every 3s while connected (median of last 5) ── */
  useEffect(() => {
    if (connState !== ConnectionState.Connected) { setPing(undefined); return; }
    let alive = true;
    const history: number[] = [];
    const tick = async () => {
      const room = roomRef.current;
      if (!room) return;
      const result = await measurePing(room);
      if (!alive) return;
      if (!result) { setPing(undefined); return; }
      // Don't mix media and signalling readings in one median
      if (result.source === 'signal') history.length = 0;
      setPing({ ...result, ms: smoothPing(history, result.ms) });
    };
    tick();
    const id = setInterval(tick, 3000);
    return () => { alive = false; clearInterval(id); };
  }, [connState]);

  /* ── Screen share toggle ────────────────────────────────── */
  async function toggleScreenShare() {
    const room = roomRef.current;
    if (!room) return;
    try {
      // 'detail': keep text sharp and drop frames rather than resolution when bandwidth is short
      await room.localParticipant.setScreenShareEnabled(!screenSharing, { contentHint: 'detail' });
      setScreenSharing(p => !p);
      syncParticipants(room);
    } catch {
      /* User cancelled the picker or permission denied */
    }
  }

  /* ── Raise hand ─────────────────────────────────────────── */
  const localP      = participants.find(p => p.isLocal);
  const handRaised  = Boolean(localP?.handRaisedAt);
  const isModerator = MODERATOR_ROLES.includes(localP?.role ?? '');
  const raisedQueue = participants.filter(p => p.handRaisedAt).sort((a, b) => a.handRaisedAt! - b.handRaisedAt!);
  const [handsOpen, setHandsOpen] = useState(false);

  const toggleHand = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;
    const up = !handOf(room.localParticipant);
    try {
      await room.localParticipant.setAttributes({ [HAND_ATTR]: up ? String(Date.now()) : '' });
      syncRef.current(room);
    } catch { /* token without canUpdateOwnMetadata */ }
  }, []);

  async function lowerHandOf(identity: string) {
    const room = roomRef.current;
    if (!room) return;
    if (identity === room.localParticipant.identity) { await toggleHand(); return; }
    await room.localParticipant.publishData(
      new TextEncoder().encode(JSON.stringify({ type: 'lower' })),
      { reliable: true, topic: HAND_TOPIC, destinationIdentities: [identity] },
    ).catch(() => {});
  }

  /* Ctrl+Alt+H toggles your hand, like Google Meet */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.altKey && e.key.toLowerCase() === 'h') { e.preventDefault(); toggleHand(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [toggleHand]);

  useEffect(() => { if (raisedQueue.length === 0) setHandsOpen(false); }, [raisedQueue.length]);

  /* ── Pin/spotlight ───────────────────────────────────────── */
  useEffect(() => {
    if (pinnedIdentity && !participants.some(p => p.identity === pinnedIdentity)) {
      setPinnedIdentity(null); // the pinned participant left
    }
  }, [participants, pinnedIdentity]);
  const togglePin = (identity: string) => setPinnedIdentity(prev => (prev === identity ? null : identity));

  /* ── Camera toggle ──────────────────────────────────────── */
  async function toggleCamera() {
    const room = roomRef.current;
    if (!room || cameraDenied) return;
    try {
      await room.localParticipant.setCameraEnabled(!localCameraOn);
      syncParticipants(room);
    } catch (err: any) {
      const name = err?.name ?? '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraDenied(true);
      }
    }
  }

  /* ── Sync mic state ─────────────────────────────────────── */
  useEffect(() => {
    const room = roomRef.current;
    if (!room) return;
    /* Stop VAD right away on mute */
    if (micMuted) {
      vadCleanupRef.current?.();
      vadCleanupRef.current = null;
      setLocalLevel(0);
    }
    room.localParticipant.setMicrophoneEnabled(!micMuted)
      .then(() => {
        /* Start VAD once the mic track exists (it reads that track) */
        if (micMuted || micDenied || vadCleanupRef.current || roomRef.current !== room) return;
        vadCleanupRef.current = startLocalVAD(room, level => {
          setLocalLevel(level);
          setParticipants(prev => prev.map(p =>
            p.isLocal ? { ...p, audioLevel: level, isSpeaking: level > 0.08 } : p,
          ));
        });
      })
      .catch((err: any) => {
        const name = err?.name ?? '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setMicDenied(true);
          onMicMutedChange(true);
        }
      });
  }, [micMuted, onMicMutedChange, micDenied]);

  /* ── Full-screen share: Esc exits; exits automatically when sharing stops ── */
  useEffect(() => {
    if (!screenSharerName) setScreenShareFullScreen(false);
  }, [screenSharerName]);
  useEffect(() => {
    if (!screenShareFullScreen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setScreenShareFullScreen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [screenShareFullScreen]);

  /* ── Sync deafen state ──────────────────────────────────── */
  useEffect(() => {
    deafenedRef.current = deafened;
    audioRefs.current.forEach(audio => { audio.muted = deafened; });
  }, [deafened]);

  /* ── Resume video when tab regains visibility or panel is revealed ── */
  useEffect(() => {
    const resumeVideos = () => {
      panelRef.current?.querySelectorAll<HTMLVideoElement>('video').forEach(v => {
        if (v.paused) v.play().catch(() => {});
      });
      screenVideoRef.current.forEach(v => { if (v.paused) v.play().catch(() => {}); });
    };
    const onVisChange = () => { if (document.visibilityState === 'visible') resumeVideos(); };
    document.addEventListener('visibilitychange', onVisChange);
    return () => document.removeEventListener('visibilitychange', onVisChange);
  }, []);

  useEffect(() => {
    if (!isVisible) return;
    // Give the browser one frame to un-hide the elements before nudging play.
    const id = requestAnimationFrame(() => {
      panelRef.current?.querySelectorAll<HTMLVideoElement>('video').forEach(v => {
        if (v.paused) v.play().catch(() => {});
      });
      screenVideoRef.current.forEach(v => { if (v.paused) v.play().catch(() => {}); });
    });
    return () => cancelAnimationFrame(id);
  }, [isVisible]);

  /* ── Helpers ────────────────────────────────────────────── */
  function initials(name: string) {
    return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  }

  /* ── Render ─────────────────────────────────────────────── */
  const ctrlBtn = 'flex size-12 items-center justify-center rounded-full transition-colors';
  const ctrlIdle = 'bg-[#2b2d31] text-[#dbdee1] hover:bg-[#404249]';
  const ctrlOff = 'bg-white text-[#f23f43] hover:bg-[#dbdee1]';
  const banner = 'mx-auto w-full max-w-[900px] rounded-md bg-[#f0b232]/15 px-4 py-2 text-center text-sm text-[#f0b232]';

  if (error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center bg-[#111214] p-8 text-center text-[#dbdee1]">
        <div className="mb-3 text-4xl">⚠️</div>
        <div className="mb-2 text-lg font-semibold text-[#f2f3f5]">Could not connect to voice</div>
        <div className="mb-5 text-sm text-[#949ba4]">{error}</div>
        <button className="rounded-[3px] bg-[#da373c] px-5 py-2 text-sm font-medium text-white hover:bg-[#a12828]" onClick={onLeave}>Leave</button>
      </div>
    );
  }

  const isConnecting = connState === ConnectionState.Connecting || connState === ConnectionState.Reconnecting;
  const shareHeader = (fullScreen: boolean) => (
    <div className="flex shrink-0 items-center gap-2 bg-black/60 px-3.5 py-2 text-xs text-white/70">
      🖥️ {screenSharerName} is sharing their screen
      <button
        type="button"
        className="ml-auto flex h-7 items-center gap-1.5 rounded px-2 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
        title={fullScreen ? 'Exit full screen (Esc)' : 'Full screen'}
        onClick={() => setScreenShareFullScreen(!fullScreen)}
      >
        {fullScreen ? <VscScreenNormal /> : <VscScreenFull />}
        <span>{fullScreen ? 'Exit full screen' : 'Full screen'}</span>
      </button>
    </div>
  );

  return (
    <div ref={panelRef} className="relative flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto bg-[#111214] p-6 text-[#dbdee1]">
      <div className="text-center">
        <div className="text-xl font-bold text-[#f2f3f5]">
          🔊 {channelName}
          {isConnecting && <span className="ml-2.5 text-xs font-normal text-[#949ba4]">Connecting…</span>}
        </div>
        <div className="mt-1 text-sm text-[#949ba4]">
          {participants.length === 0 ? 'No one else here yet' : `${participants.length} in channel`}
        </div>
      </div>

      {/* Insecure context (HTTP) banner */}
      {!window.isSecureContext && (
        <div className={banner}>
          ⚠️ Microphone and camera require a secure connection (HTTPS). Open the app over HTTPS or on localhost to use voice features.
        </div>
      )}

      {/* Mic permission denied banner */}
      {micDenied && (
        <div className={banner}>
          🎙️ Microphone access denied — you are in listen-only mode.{' '}
          <span
            className="cursor-pointer underline"
            onClick={() => {
              // Show browser permission instructions
              alert(
                'To allow microphone:\n• Chrome: click the 🔒 lock icon in the address bar → Microphone → Allow\n• Firefox: click the camera icon in the address bar → Allow\nThen leave and rejoin the channel.',
              );
            }}
          >
            How to allow mic
          </span>
        </div>
      )}

      {/* Camera permission denied banner */}
      {cameraDenied && (
        <div className={banner}>
          📷 Camera access denied — others can&apos;t see you. Allow it in your browser&apos;s
          address bar, then rejoin.
        </div>
      )}

      {/* Audio playback blocked by browser autoplay policy */}
      {audioBlocked && (
        <button
          className={`${banner} cursor-pointer hover:bg-[#f0b232]/25`}
          onClick={async () => {
            await roomRef.current?.startAudio();
            audioRefs.current.forEach((a) => a.play().catch(() => {}));
            setAudioBlocked(false);
          }}
        >
          🔇 Audio blocked by browser — click here to enable
        </button>
      )}

      {/* Screen share view — stays mounted (just hidden) so the container ref
          already exists in the DOM before any screen-share track arrives */}
      {/* The inline container is always mounted (hidden when unused) so it exists
          before the first screen-share track arrives. In full screen the videos
          move into a <body> portal that covers the whole page, app sidebar included. */}
      <div
        className="relative mx-auto flex w-full max-w-[900px] shrink-0 flex-col overflow-hidden rounded-lg bg-black"
        style={screenSharerName && !screenShareFullScreen ? undefined : { display: 'none' }}
      >
        {shareHeader(false)}
        <div
          ref={screenShareFullScreen ? undefined : setScreenshareContainer}
          className="flex aspect-video items-center justify-center [&_video]:size-full [&_video]:object-contain"
        />
      </div>
      {screenShareFullScreen && screenSharerName && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[100000] flex flex-col bg-black">
          {shareHeader(true)}
          <div
            ref={setScreenshareContainer}
            className="flex min-h-0 flex-1 items-center justify-center [&_video]:size-full [&_video]:rounded-none! [&_video]:object-contain"
          />
        </div>,
        document.body,
      )}

      {/* Participants grid — pinned participant (if any) sorts first and renders larger */}
      {participants.length > 0 && (
        <div className="flex flex-wrap justify-center gap-3">
          {[...participants].sort((a, b) =>
            a.identity === pinnedIdentity ? -1 : b.identity === pinnedIdentity ? 1 : 0
          ).map((p) => {
            const speaking = p.isSpeaking && !p.isMicMuted;
            const lvl = p.audioLevel ?? 0;
            const scalePct = Math.round(lvl * 100);
            const showVideo = !!p.isCameraOn && !!p.videoTrack;
            const isPinned = p.identity === pinnedIdentity;
            return (
              <div
                key={p.identity}
                role="button"
                tabIndex={0}
                aria-pressed={isPinned}
                onClick={() => togglePin(p.identity)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); togglePin(p.identity); } }}
                title={isPinned ? 'Click to unpin' : 'Click to pin'}
                className={`relative flex aspect-video max-w-full cursor-pointer items-center justify-center overflow-hidden rounded-lg bg-[#2b2d31] ring-[3px] transition-shadow hover:ring-white/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white max-sm:w-full ${
                  isPinned ? 'w-full sm:w-[560px]' : 'w-60'
                } ${
                  speaking ? 'ring-[#23a55a]' : p.handRaisedAt ? 'ring-[#f0b232]' : isPinned ? 'ring-white/60' : 'ring-transparent'
                }`}
              >
                {showVideo ? (
                  /* Camera tile */
                  <div className="absolute inset-0 bg-black">
                    <ParticipantVideo track={p.videoTrack!} mirror={p.isLocal} />
                  </div>
                ) : (
                  /* Avatar fallback (camera off) with speaking glow */
                  <div
                    className="relative flex size-20 items-center justify-center rounded-full text-2xl font-semibold text-white transition-shadow"
                    style={{
                      background: `hsl(${(p.name.charCodeAt(0) * 37) % 360}, 45%, 42%)`,
                      /* Live border glow driven by audio level */
                      ...(speaking && p.isLocal
                        ? {
                            boxShadow: `0 0 0 ${2 + scalePct / 25}px rgba(35,165,90,${0.4 + lvl * 0.5}), 0 0 0 ${6 + scalePct / 12}px rgba(35,165,90,${0.1 + lvl * 0.15})`,
                          }
                        : speaking
                          ? { boxShadow: '0 0 0 3px #23a55a' }
                          : {}),
                    }}
                  >
                    {initials(p.name)}
                  </div>
                )}

                {/* Raised hand + queue position, top-left */}
                {p.handRaisedAt && (
                  <span className="absolute left-2 top-2 flex h-7 items-center gap-1 rounded-full bg-[#f0b232] px-2 text-sm font-bold text-[#111214] shadow" title="Hand raised">
                    <span className="animate-bounce [animation-iteration-count:2]">✋</span>
                    {raisedQueue.findIndex(q => q.identity === p.identity) + 1}
                  </span>
                )}

                {/* Status icons, top-right */}
                <div className="absolute right-2 top-2 flex gap-1">
                  {isPinned && (
                    <span className="flex h-6 items-center rounded bg-black/60 px-1.5 text-[10px] font-bold uppercase text-white" title="Pinned">📌</span>
                  )}
                  {p.isScreenSharing && (
                    <span className="flex h-6 items-center rounded bg-[#f23f43] px-1.5 text-[10px] font-bold uppercase text-white" title="Sharing screen">Live</span>
                  )}
                  {p.isMicMuted && (
                    <span className="flex size-6 items-center justify-center rounded-full bg-black/60 text-[#f23f43]" title="Muted">
                      <span className="size-3.5 bg-current mask-no-repeat mask-center mask-contain" style={{ WebkitMaskImage: 'url(/icons/mic-off.svg)', maskImage: 'url(/icons/mic-off.svg)' }} />
                    </span>
                  )}
                </div>

                {/* Name pill + level, bottom-left */}
                <div className="absolute bottom-2 left-2 flex max-w-[calc(100%-16px)] items-center gap-1.5 rounded bg-black/60 px-2 py-0.5 text-xs font-medium text-white">
                  <SignalBars
                    size={10}
                    bars={barsFor(p.isLocal ? ping?.ms : undefined, p.connectionQuality)}
                    title={p.isLocal && ping ? `Ping: ${pingLabel(ping)}` : QUALITY_LABEL[p.connectionQuality ?? ''] ?? 'Connection quality unknown'}
                  />
                  <span className="truncate">{p.name}{p.isLocal ? ' (you)' : ''}</span>
                  {speaking && (
                    <span className="inline-flex h-3 items-end gap-0.5" aria-hidden>
                      <span className="h-[40%] w-[3px] animate-pulse rounded-sm bg-[#23a55a]" />
                      <span className="h-full w-[3px] animate-pulse rounded-sm bg-[#23a55a] [animation-delay:180ms]" />
                      <span className="h-[60%] w-[3px] animate-pulse rounded-sm bg-[#23a55a] [animation-delay:360ms]" />
                    </span>
                  )}
                </div>

                {/* Audio level meter along the bottom edge */}
                <div className="absolute inset-x-0 bottom-0 h-[3px] bg-transparent">
                  <div
                    className="h-full"
                    style={{
                      width: `${Math.round(lvl * 100)}%`,
                      background: p.isMicMuted ? 'transparent' : speaking ? '#23a55a' : 'rgba(35,165,90,0.35)',
                      transition: 'width 60ms linear, background 200ms',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Raised hands queue (Google Meet style) */}
      {raisedQueue.length > 0 && (
        <div className="absolute right-4 top-4 z-10 w-64 max-w-[calc(100%-32px)] overflow-hidden rounded-lg bg-[#2b2d31] shadow-[0_8px_16px_rgba(0,0,0,0.32)]">
          <button className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-semibold text-[#f2f3f5] hover:bg-[#35373c]" onClick={() => setHandsOpen(o => !o)}>
            <span>✋</span> Raised hands <span className="rounded-full bg-[#f0b232] px-1.5 text-xs font-bold text-[#111214]">{raisedQueue.length}</span>
            <span className={`ml-auto text-xs text-[#949ba4] transition-transform ${handsOpen ? 'rotate-180' : ''}`}>▾</span>
          </button>
          {handsOpen && (
            <div className="max-h-64 overflow-y-auto border-t border-[#1e1f22] p-1.5">
              {raisedQueue.map((p, i) => (
                <div key={p.identity} className="flex items-center gap-2 rounded px-2 py-1.5 text-sm text-[#dbdee1] hover:bg-[#35373c]">
                  <span className="w-4 text-xs font-bold text-[#949ba4]">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate">{p.name}{p.isLocal ? ' (you)' : ''}</span>
                  {(p.isLocal || isModerator) && (
                    <button className="rounded px-2 py-0.5 text-xs font-medium text-[#00a8fc] hover:bg-[#1e1f22]" onClick={() => lowerHandOf(p.identity)}>Lower</button>
                  )}
                </div>
              ))}
              {isModerator && raisedQueue.length > 1 && (
                <button className="mt-1 w-full rounded px-2 py-1.5 text-xs font-medium text-[#f23f43] hover:bg-[#1e1f22]" onClick={() => raisedQueue.forEach(p => lowerHandOf(p.identity))}>Lower all hands</button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Controls */}
      <div className="mt-auto flex flex-wrap items-center justify-center gap-3 pb-2">
        <button
          className={`${ctrlBtn} ${micMuted || micDenied ? ctrlOff : ctrlIdle} ${micDenied ? 'cursor-not-allowed opacity-50' : ''}`}
          title={micDenied ? 'Microphone access denied' : micMuted ? 'Unmute' : 'Mute'}
          onClick={() => !micDenied && onMicMutedChange(!micMuted)}
        >
          <Icon src={micMuted || micDenied ? '/icons/mic-off.svg' : '/icons/mic.svg'} />
        </button>
        <button
          className={`${ctrlBtn} ${deafened ? ctrlOff : ctrlIdle}`}
          title={deafened ? 'Undeafen' : 'Deafen'}
          onClick={() => onDeafenedChange(!deafened)}
        >
          <Icon src="/icons/headphones.svg" />
        </button>
        <button
          className={`${ctrlBtn} ${localCameraOn ? 'bg-white text-[#111214] hover:bg-[#dbdee1]' : ctrlIdle} ${cameraDenied ? 'cursor-not-allowed opacity-50' : ''}`}
          title={
            cameraDenied
              ? 'Camera access denied'
              : localCameraOn
                ? 'Turn camera off'
                : 'Turn camera on'
          }
          onClick={toggleCamera}
        >
          <Icon src={localCameraOn ? '/icons/video.svg' : '/icons/video-off.svg'} />
        </button>
        <button
          className={`${ctrlBtn} ${screenSharing ? 'bg-[#23a55a] text-white hover:bg-[#1a8747]' : ctrlIdle}`}
          title={screenSharing ? 'Stop sharing' : 'Share screen'}
          onClick={toggleScreenShare}
        >
          <Icon src="/icons/monitor.svg" />
        </button>
        <button
          className={`${ctrlBtn} text-xl leading-none ${handRaised ? 'bg-[#f0b232] hover:bg-[#d99a1a]' : ctrlIdle}`}
          title={handRaised ? 'Lower hand (Ctrl+Alt+H)' : 'Raise hand (Ctrl+Alt+H)'}
          aria-pressed={handRaised}
          onClick={toggleHand}
        >
          ✋
        </button>
        <button
          className={`${ctrlBtn} bg-[#da373c] text-white hover:bg-[#a12828]`}
          title="Leave voice channel"
          onClick={onLeave}
        >
          <Icon src="/icons/phone-off.svg" />
        </button>

        {/* Your connection strength + ping, Discord-style */}
        {connState === ConnectionState.Connected && (
          <div
            className="ml-1 flex h-8 items-center gap-1.5 rounded-full bg-[#2b2d31] px-3 text-xs font-medium"
            style={{ color: BAR_COLORS[barsFor(ping?.ms, localP?.connectionQuality)] }}
            title={`Voice connected${ping ? ` · ${pingLabel(ping)}` : ''}${localP?.connectionQuality ? ` · ${QUALITY_LABEL[localP.connectionQuality] ?? ''}` : ''}`}
          >
            <SignalBars bars={barsFor(ping?.ms, localP?.connectionQuality)} title="" />
            {ping ? `${ping.ms} ms${ping.source === 'signal' ? '*' : ''}` : '— ms'}
          </div>
        )}

        {/* Live local mic level indicator in controls bar */}
        {!micMuted && !micDenied && (
          <div className="ml-1 flex h-6 items-end gap-[3px]" title="Your mic level">
            {[0.15, 0.35, 0.55, 0.75, 0.9].map((thresh, i) => (
              <span
                key={i}
                className="w-1 rounded-sm"
                style={{
                  height: `${30 + i * 17}%`,
                  background:
                    localLevel >= thresh
                      ? localLevel > 0.7
                        ? '#f0b232'
                        : '#23a55a'
                      : 'rgba(255,255,255,0.15)',
                  transition: 'background 60ms',
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
