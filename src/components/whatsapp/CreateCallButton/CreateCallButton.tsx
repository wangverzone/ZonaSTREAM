import { useState } from 'react';
import { nanoid } from 'nanoid';
import { Headphones, Phone, Video } from 'lucide-react';
import { useWhatsApp } from '../context/WhatsAppContext';

export const meetingId = (length = 12) => {
  return nanoid(length);
};

export const CreateCallButton = () => {
  const { me, activeChannel, calls, startCall, joinCall } = useWhatsApp();
  const [starting, setStarting] = useState(false);

  const activeRoomCall = activeChannel
    ? calls.find((c) => c.channelCid === activeChannel.cid) || null
    : null;
  const alreadyInCall = Boolean(activeRoomCall?.participants.some((p) => p.id === me?.id));

  const handleStartVoiceCall = () => {
    if (!activeChannel || starting) return;
    setStarting(true);
    try {
      const id = meetingId();
      startCall(activeChannel.cid, id, { initialVideo: false });
    } finally {
      window.setTimeout(() => setStarting(false), 500);
    }
  };

  const handleStartVideoCall = () => {
    if (!activeChannel || starting) return;
    setStarting(true);
    try {
      const id = meetingId();
      startCall(activeChannel.cid, id, { initialVideo: true });
    } finally {
      window.setTimeout(() => setStarting(false), 500);
    }
  };

  if (activeRoomCall) {
    if (alreadyInCall) {
      return (
        <div className="inline-flex h-9 items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 text-xs font-semibold text-emerald-300">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
          <span className="hidden sm:inline">Terhubung di VC ({activeRoomCall.participants.length})</span>
          <span className="sm:hidden">VC ({activeRoomCall.participants.length})</span>
        </div>
      );
    }

    return (
      <button
        type="button"
        onClick={() => joinCall(activeRoomCall.callId, { initialVideo: false })}
        aria-label="Gabung panggilan suara"
        title="Gabung ke ruang suara & video yang sedang berlangsung"
        className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-500"
      >
        <Headphones className="h-3.5 w-3.5" />
        <span>Gabung VC ({activeRoomCall.participants.length})</span>
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={handleStartVoiceCall}
        disabled={!activeChannel || starting}
        aria-label="Mulai obrolan suara (VC)"
        title="Mulai obrolan suara seperti Discord (Voice Chat)"
        className="wa-action-btn inline-flex h-9 shrink-0 rounded-xl px-2.5 text-xs font-semibold text-zinc-200 hover:border-emerald-500/50 hover:bg-emerald-500/15 hover:text-emerald-300 disabled:opacity-40"
      >
        <Phone className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">VC Suara</span>
      </button>

      <button
        type="button"
        onClick={handleStartVideoCall}
        disabled={!activeChannel || starting}
        aria-label="Mulai panggilan video"
        title="Mulai panggilan video dengan kamera & berbagi layar"
        className="wa-action-btn inline-flex h-9 w-9 shrink-0 rounded-xl text-zinc-200 hover:border-indigo-500/50 hover:bg-indigo-500/15 hover:text-indigo-300 disabled:opacity-40"
      >
        <Video className="h-4 w-4" />
      </button>
    </div>
  );
};
