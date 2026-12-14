import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ExternalLink,
  HeadphoneOff,
  Headphones,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  MonitorUp,
  Phone,
  PhoneOff,
  Video as VideoIcon,
  VideoOff,
} from 'lucide-react';
import { useDraggable } from '../hooks/useDraggable';
import { useWhatsApp } from '../context/WhatsAppContext';
import type { WaCallParticipant, WaCallSession } from '../types';

type CallPanelSize = 'minimized' | 'compact' | 'wide';

function formatElapsed(startedIso: string): string {
  const start = new Date(startedIso).getTime();
  if (!Number.isFinite(start)) return '00:00';
  const diffSec = Math.max(0, Math.floor((Date.now() - start) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function useVoiceActivity(stream?: MediaStream | null, audioEnabled?: boolean): boolean {
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    if (!stream || !audioEnabled) {
      setSpeaking(false);
      return;
    }
    const audioTracks = stream.getAudioTracks().filter((t) => t.readyState === 'live' && t.enabled);
    if (audioTracks.length === 0) {
      setSpeaking(false);
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    let rafId = 0;
    let ctx: AudioContext | null = null;
    try {
      ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(new MediaStream([audioTracks[0]]));
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const buffer = new Uint8Array(analyser.frequencyBinCount);

      let lastCheck = 0;
      const tick = (ts: number) => {
        if (ts - lastCheck >= 110) {
          lastCheck = ts;
          analyser.getByteFrequencyData(buffer);
          let sum = 0;
          for (let i = 0; i < buffer.length; i++) sum += buffer[i];
          const avg = sum / buffer.length;
          setSpeaking(avg > 12);
        }
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    } catch {
      setSpeaking(false);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (ctx && ctx.state !== 'closed') {
        void ctx.close().catch(() => {});
      }
    };
  }, [stream, audioEnabled]);

  return speaking;
}

const VideoTile = ({
  participant,
  stream,
  isLocal,
  deafened,
  forceScreenFit = false,
  compactAvatar = false,
}: {
  participant: WaCallParticipant;
  stream?: MediaStream | null;
  isLocal: boolean;
  deafened: boolean;
  forceScreenFit?: boolean;
  compactAvatar?: boolean;
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const isSpeaking = useVoiceActivity(stream, participant.audioEnabled);

  const hasLiveVideoTrack = Boolean(
    stream?.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled),
  );
  const showVideo = Boolean(
    stream && (hasLiveVideoTrack || participant.videoEnabled || participant.screenSharing),
  );
  const isScreen = Boolean(forceScreenFit || participant.screenSharing);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = stream || null;
      if (stream && showVideo) {
        void videoRef.current.play().catch(() => {});
      }
    }
  }, [stream, showVideo]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.srcObject = stream || null;
      audioRef.current.muted = isLocal || deafened;
      if (stream && !isLocal && !deafened) {
        void audioRef.current.play().catch(() => {});
      }
    }
  }, [stream, isLocal, deafened]);

  return (
    <div
      className={`str-video__participant relative flex h-full w-full items-center justify-center overflow-hidden rounded-xl border bg-[#18191f] transition-all duration-150 ${
        isSpeaking
          ? 'border-emerald-400/90 shadow-[0_0_0_2px_rgba(52,211,153,0.45)]'
          : 'border-white/10'
      }`}
    >
      <audio ref={audioRef} autoPlay playsInline muted={isLocal || deafened} className="hidden" />

      {showVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal || deafened}
          className={`h-full w-full ${isScreen ? 'object-contain bg-black' : 'object-cover'}`}
        />
      ) : (
        <div className="flex flex-col items-center gap-2">
          {participant.image ? (
            <img
              src={participant.image}
              alt={participant.name}
              referrerPolicy="no-referrer"
              className={`${
                compactAvatar ? 'h-12 w-12' : 'h-16 w-16'
              } rounded-full object-cover transition-all ${
                isSpeaking
                  ? 'ring-[3px] ring-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.5)]'
                  : 'ring-2 ring-indigo-500/50'
              }`}
            />
          ) : (
            <div
              className={`flex ${
                compactAvatar ? 'h-12 w-12 text-base' : 'h-16 w-16 text-xl'
              } items-center justify-center rounded-full bg-indigo-600 font-bold text-white transition-all ${
                isSpeaking
                  ? 'ring-[3px] ring-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.5)]'
                  : 'ring-2 ring-indigo-500/40'
              }`}
            >
              {(participant.name || 'A').charAt(0).toUpperCase()}
            </div>
          )}
        </div>
      )}

      <div className="str-video__participant_details absolute bottom-2 left-2 flex items-center gap-1.5 rounded-lg bg-black/75 px-2.5 py-1 text-[11px] font-medium backdrop-blur-sm">
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            isSpeaking ? 'bg-emerald-400' : participant.audioEnabled ? 'bg-zinc-400' : 'bg-rose-400'
          }`}
        />
        <span className="max-w-[140px] truncate">
          {isLocal ? `${participant.name} (Anda)` : participant.name}
        </span>
        {!participant.audioEnabled ? <MicOff className="h-3 w-3 text-rose-400" /> : null}
        {participant.screenSharing ? (
          <span className="rounded bg-indigo-500/80 px-1 py-0.5 text-[9px] font-bold uppercase text-white">
            Layar
          </span>
        ) : null}
      </div>
    </div>
  );
};

const CallPanel = ({ call }: { call: WaCallSession }) => {
  const {
    me,
    activeChannelCid,
    channels,
    openChannel,
    localStream,
    remoteStreams,
    audioEnabled,
    videoEnabled,
    screenSharing,
    deafened,
    mediaNotice,
    joinCall,
    leaveCall,
    toggleAudio,
    toggleVideo,
    toggleScreenShare,
    toggleDeafen,
  } = useWhatsApp();

  const [panelElement, setPanelElement] = useState<HTMLDivElement | null>(null);
  const [callSize, setCallSize] = useState<CallPanelSize>('compact');
  const [elapsedText, setElapsedText] = useState(() => formatElapsed(call.createdAt));

  useDraggable(panelElement, callSize !== 'wide');

  useEffect(() => {
    setElapsedText(formatElapsed(call.createdAt));
    const timer = window.setInterval(() => {
      setElapsedText(formatElapsed(call.createdAt));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [call.createdAt]);

  // Reset inline drag coordinate saat pindah ukuran agar tidak nyangkut di luar layar
  useEffect(() => {
    if (!panelElement) return;
    panelElement.style.left = '';
    panelElement.style.top = '';
    panelElement.style.right = '';
    panelElement.style.bottom = '';
  }, [callSize, panelElement]);

  const isInCall = call.participants.some((p) => p.id === me?.id);
  const isJoinedView =
    isInCall && (call.state === 'joined' || (call.state === 'ringing' && call.createdBy === me?.id));

  const openedCallChannel = useRef(false);
  useEffect(() => {
    if (!isJoinedView || openedCallChannel.current) return;
    openedCallChannel.current = true;
    if (call.channelCid && activeChannelCid !== call.channelCid) {
      openChannel(call.channelCid);
    }
  }, [isJoinedView, call.channelCid, activeChannelCid, openChannel]);

  const inIframe = typeof window !== 'undefined' && window.self !== window.top;
  const roomName =
    channels.find((c) => c.cid === call.channelCid)?.name || call.createdByName || 'Ruang Suara';

  // Kartu panggilan masuk (untuk DM 1-on-1 saat state masih ringing dan user belum join)
  if (!isInCall && call.state === 'ringing') {
    return (
      <div
        className="rmc__call-panel-wrapper rmc__call-panel-draggable w-72 rounded-2xl border border-white/15 bg-[#121318] p-4 text-white shadow-2xl"
        ref={setPanelElement}
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="relative">
            {call.createdByImage ? (
              <img
                src={call.createdByImage}
                alt={call.createdByName}
                referrerPolicy="no-referrer"
                className="h-16 w-16 rounded-full object-cover ring-4 ring-emerald-500/40"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-indigo-600 text-xl font-bold ring-4 ring-emerald-500/40">
                {call.createdByName.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="absolute -bottom-0.5 -right-0.5 h-4 w-4 animate-ping rounded-full bg-emerald-400 opacity-75" />
          </div>
          <div>
            <p className="text-sm font-semibold">{call.createdByName}</p>
            <p className="text-xs text-emerald-400">Mengajak panggilan suara / video…</p>
          </div>
          <div className="mt-1 flex items-center gap-4">
            <button
              type="button"
              onClick={() => joinCall(call.callId, { initialVideo: false })}
              aria-label="Terima panggilan"
              title="Gabung ke panggilan"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg transition hover:bg-emerald-500 cursor-pointer"
            >
              <Phone className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => leaveCall(call.callId)}
              aria-label="Tolak panggilan"
              title="Tolak panggilan"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg transition hover:bg-rose-500 cursor-pointer"
            >
              <PhoneOff className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Jika belum bergabung di grup/global VC, tampilkan banner di header & chat saja (bukan jendela melayang mengganggu)
  if (!isJoinedView) {
    return null;
  }

  const sizeClass =
    callSize === 'wide'
      ? 'str-video__call-panel--wide'
      : callSize === 'minimized'
        ? 'str-video__call-panel--minimized'
        : 'str-video__call-panel--compact';

  const gridColsClass =
    callSize === 'wide'
      ? call.participants.length <= 1
        ? 'grid-cols-1'
        : call.participants.length === 2
          ? 'grid-cols-1 sm:grid-cols-2'
          : 'grid-cols-2 lg:grid-cols-3'
      : call.participants.length > 1
        ? 'grid-cols-2'
        : 'grid-cols-1';

  return (
    <>
      {callSize === 'wide' ? (
        <div
          className="wa-call-backdrop"
          onClick={() => setCallSize('compact')}
          aria-hidden="true"
        />
      ) : null}

      <div
        className={`str-video__call-panel rmc__call-panel-wrapper ${sizeClass} ${
          callSize !== 'wide' ? 'rmc__call-panel-draggable' : ''
        }`}
        ref={setPanelElement}
      >
        {/* Header Discord Voice/Video Bar + Kontrol Ukuran Kecil / Normal / Lebar */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#09090c]/90 px-3 py-2 text-xs text-white">
          <div className="flex min-w-0 items-center gap-2">
            <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-400" />
            <div className="min-w-0">
              <p className="truncate font-semibold text-zinc-100">
                {call.state === 'ringing' ? `Memanggil · ${roomName}` : roomName}
              </p>
              <p className="text-[10px] tabular-nums text-emerald-400">
                Terhubung · {call.participants.length} peserta · {elapsedText}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {callSize !== 'minimized' ? (
              <button
                type="button"
                onClick={() => setCallSize('minimized')}
                title="Kecilkan jendela panggilan"
                aria-label="Kecilkan"
                className="inline-flex h-8 sm:h-7 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.06] px-2.5 sm:px-2 text-[11px] font-medium text-zinc-200 transition hover:bg-white/[0.14] cursor-pointer"
              >
                <ChevronDown className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Kecil</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCallSize('compact')}
                title="Tampilkan ukuran normal"
                aria-label="Ukuran normal"
                className="inline-flex h-8 sm:h-7 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.06] px-2.5 sm:px-2 text-[11px] font-medium text-zinc-200 transition hover:bg-white/[0.14] cursor-pointer"
              >
                <Maximize2 className="h-3 w-3" />
                <span>Normal</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setCallSize((prev) => (prev === 'wide' ? 'compact' : 'wide'))}
              title={callSize === 'wide' ? 'Kembalikan ke ukuran sedang' : 'Perlebar jendela panggilan'}
              aria-label={callSize === 'wide' ? 'Perkecil' : 'Perlebar'}
              className={`inline-flex h-8 sm:h-7 items-center gap-1 rounded-lg border px-2.5 sm:px-2 text-[11px] font-medium transition cursor-pointer ${
                callSize === 'wide'
                  ? 'border-indigo-400/50 bg-indigo-500/25 text-indigo-200 hover:bg-indigo-500/35'
                  : 'border-white/10 bg-white/[0.06] text-zinc-200 hover:bg-white/[0.14]'
              }`}
            >
              {callSize === 'wide' ? (
                <>
                  <Minimize2 className="h-3 w-3" />
                  <span>Sedang</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3 w-3" />
                  <span>Lebar</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Grid Video / Avatar Peserta VC (Disembunyikan saat mode Kecil) */}
        {callSize !== 'minimized' ? (
          <div className={`grid flex-1 gap-2 p-2.5 min-h-0 ${gridColsClass}`}>
            {call.participants.slice(0, callSize === 'wide' ? 6 : 4).map((p) => {
              const isLocal = p.id === me?.id;
              const patchedParticipant: WaCallParticipant = isLocal
                ? {
                    ...p,
                    audioEnabled,
                    videoEnabled,
                    screenSharing,
                  }
                : p;
              return (
                <VideoTile
                  key={p.id}
                  participant={patchedParticipant}
                  isLocal={isLocal}
                  deafened={deafened}
                  compactAvatar={callSize !== 'wide'}
                  forceScreenFit={isLocal ? screenSharing : p.screenSharing}
                  stream={isLocal ? localStream : remoteStreams[p.id] || null}
                />
              );
            })}
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 bg-[#14151b] px-3 py-2 text-[11px] text-zinc-300">
            <span className="truncate">
              {call.participants.map((p) => p.name).join(', ')}
            </span>
            <span className="shrink-0 text-[10px] text-zinc-400">
              {deafened ? 'Speaker mati' : audioEnabled ? 'Mikrofon aktif' : 'Dibisukan'}
            </span>
          </div>
        )}

        {callSize !== 'minimized' && mediaNotice ? (
          <div className="str-video__notification mx-3 mb-2 flex flex-col items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-center text-[11px] leading-relaxed text-zinc-200">
            <span>{mediaNotice}</span>
            {inIframe ? (
              <a
                href={window.location.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-indigo-500"
              >
                <ExternalLink className="h-3 w-3" />
                <span>Buka di Tab Baru untuk Izin Mic/Kamera</span>
              </a>
            ) : null}
          </div>
        ) : null}

        {/* Kontrol Discord-Style: Mic, Deafen (Speaker), Kamera, Bagikan Layar, Putuskan */}
        <div className="rmc__active-call-controls">
          <button
            type="button"
            onClick={() => toggleAudio(call.callId)}
            title={audioEnabled ? 'Bisukan mikrofon' : 'Aktifkan mikrofon'}
            aria-label={audioEnabled ? 'Bisukan mikrofon' : 'Aktifkan mikrofon'}
            className={`flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-full text-white transition cursor-pointer ${
              audioEnabled
                ? 'bg-white/10 hover:bg-white/20'
                : 'bg-rose-600/90 hover:bg-rose-500'
            }`}
          >
            {audioEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => toggleDeafen(call.callId)}
            title={deafened ? 'Nyalakan suara lawan bicara' : 'Matikan suara (Deafen)'}
            aria-label={deafened ? 'Nyalakan suara' : 'Matikan suara'}
            className={`flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-full text-white transition cursor-pointer ${
              deafened
                ? 'bg-rose-600/90 hover:bg-rose-500'
                : 'bg-white/10 hover:bg-white/20'
            }`}
          >
            {deafened ? <HeadphoneOff className="h-4 w-4" /> : <Headphones className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => toggleVideo(call.callId)}
            title={videoEnabled ? 'Matikan kamera' : 'Nyalakan kamera'}
            aria-label={videoEnabled ? 'Matikan kamera' : 'Nyalakan kamera'}
            className={`flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-full text-white transition cursor-pointer ${
              videoEnabled
                ? 'bg-emerald-600 hover:bg-emerald-500'
                : 'bg-white/10 hover:bg-white/20'
            }`}
          >
            {videoEnabled ? <VideoIcon className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => toggleScreenShare(call.callId)}
            title={screenSharing ? 'Hentikan berbagi layar' : 'Bagikan layar'}
            aria-label={screenSharing ? 'Hentikan berbagi layar' : 'Bagikan layar'}
            className={`flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-full text-white transition cursor-pointer ${
              screenSharing
                ? 'bg-indigo-600 hover:bg-indigo-500'
                : 'bg-white/10 hover:bg-white/20'
            }`}
          >
            <MonitorUp className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => leaveCall(call.callId)}
            title="Keluar dari panggilan"
            aria-label="Keluar dari panggilan"
            className="flex h-10 sm:h-9 px-3.5 items-center justify-center gap-1.5 rounded-full bg-rose-600 text-xs font-semibold text-white transition hover:bg-rose-500 cursor-pointer"
          >
            <PhoneOff className="h-4 w-4" />
            {callSize !== 'minimized' ? <span>Keluar</span> : null}
          </button>
        </div>
      </div>
    </>
  );
};

export const Video = () => {
  const { calls } = useWhatsApp();
  return (
    <>
      {calls.map((call) => (
        <CallPanel call={call} key={call.cid} />
      ))}
    </>
  );
};
