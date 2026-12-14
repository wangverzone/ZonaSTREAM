import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  increment,
  limitToLast,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { updateProfile } from 'firebase/auth';
import { toast } from 'sonner';
import { auth, db } from '@/src/lib/firebase';
import { sanitizePlainText } from '@/src/utils/sanitize';
import { useAuthStore, type SoraUser } from '@/src/store/layoutStore';
import type {
  WaCallParticipant,
  WaCallSession,
  WaChannelSummary,
  WaMessage,
  WaReplyQuote,
  WaUser,
} from '../types';

const ADMIN_EMAILS = new Set(['wanglin72kk@gmail.com']);
export const GLOBAL_CHANNEL_ID = 'global-chat';
export const GLOBAL_CHANNEL_CID = `messaging:${GLOBAL_CHANNEL_ID}`;

interface WhatsAppContextValue {
  me: WaUser | null;
  isAdmin: boolean;
  isLoading: boolean;
  isConnected: boolean;
  connectionError: string | null;
  channels: WaChannelSummary[];
  users: WaUser[];
  activeChannelCid: string | null;
  activeChannel: WaChannelSummary | null;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  messagesByChannel: Record<string, WaMessage[]>;
  activeThreadParent: WaMessage | null;
  replyingTo: WaMessage | null;
  typingUsersByChannel: Record<string, Array<{ id: string; name: string; image?: string }>>;
  calls: WaCallSession[];
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  audioEnabled: boolean;
  videoEnabled: boolean;
  screenSharing: boolean;
  deafened: boolean;
  mediaNotice: string | null;
  openChannel: (cid: string | null) => void;
  openThread: (msg: WaMessage | null) => void;
  setReplyingTo: (msg: WaMessage | null) => void;
  sendMessage: (cid: string, text: string, parentId?: string, replyTo?: WaReplyQuote | null) => void;
  notifyTyping: (cid: string, isTyping: boolean) => void;
  createChannel: (params: { name: string; subtitle?: string; memberIds: string[]; isDirect: boolean }) => void;
  updateMyAvatar: (newImage: string) => void;
  updateMyUsername: (newUsername: string) => void;
  updateChannelAvatar: (channelId: string, newImage: string) => void;
  searchUsersRealtime: (rawQuery: string) => Promise<WaUser[]>;
  startCall: (channelCid: string, callId: string, options?: { initialVideo?: boolean }) => void;
  joinCall: (callId: string, options?: { initialVideo?: boolean }) => void;
  leaveCall: (callId: string) => void;
  toggleAudio: (callId: string) => void;
  toggleVideo: (callId: string) => void;
  toggleScreenShare: (callId: string) => void;
  toggleDeafen: (callId: string) => void;
  retryConnection: () => void;
}

const WhatsAppContext = createContext<WhatsAppContextValue | null>(null);

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

function readLocalAvatar(key: string): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

function writeLocalAvatar(key: string, val: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (val) window.localStorage.setItem(key, val);
    else window.localStorage.removeItem(key);
  } catch {
    // abaikan jika kuota penuh
  }
}

/**
 * Menghasilkan ID 10 angka unik dan stabil (1000000000 - 9999999999) dari UID akun pengguna.
 */
export function deriveTenDigitId(uid: string): string {
  let h1 = 2166136261 >>> 0;
  let h2 = 374761393 >>> 0;
  for (let i = 0; i < uid.length; i++) {
    const ch = uid.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 16777619) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 2246822519) >>> 0;
  }
  const combined = ((BigInt(h1) << 32n) | BigInt(h2)) % 9000000000n;
  return (1000000000n + combined).toString();
}

export function normalizeUsername(raw: string, fallbackSeed = 'user'): string {
  const cleaned = raw
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, 24);
  if (cleaned.length >= 3) return cleaned;
  const fallback = fallbackSeed
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 12);
  return `${fallback || 'user'}_${deriveTenDigitId(fallbackSeed).slice(-4)}`;
}

const DEFAULT_CHANNELS = [
  {
    id: GLOBAL_CHANNEL_ID,
    name: 'Obrolan Global',
    subtitle: 'Semua pengguna ZonaSTREAM bisa saling balas di sini',
    image: '',
    isGlobal: true,
  },
];

function extractChannelId(cid: string): string {
  return cid.startsWith('messaging:') ? cid.slice('messaging:'.length) : cid;
}

function toIsoString(val: unknown): string {
  if (typeof val === 'string' && val) return val;
  if (typeof val === 'number') return new Date(val).toISOString();
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function isRecentlyOnline(online?: boolean, lastSeen?: number): boolean {
  if (!online) return false;
  if (typeof lastSeen !== 'number') return true;
  return Date.now() - lastSeen < 2 * 60 * 1000;
}

export const WhatsAppProvider = ({
  user,
  children,
}: {
  user: SoraUser;
  children: React.ReactNode;
}) => {
  const isAdmin = useMemo(
    () => ADMIN_EMAILS.has((user.email || '').trim().toLowerCase()),
    [user.email],
  );
  const setAuthStoreUser = useAuthStore((s) => s.setUser);
  const [customMyAvatar, setCustomMyAvatar] = useState<string>(() =>
    readLocalAvatar(`zonastream_avatar_user_${user.id}`),
  );
  const defaultUsername = useMemo(
    () => normalizeUsername(user.email?.split('@')[0] || user.name || 'user', user.id),
    [user.email, user.name, user.id],
  );
  const [customUsername, setCustomUsername] = useState<string>(() =>
    readLocalAvatar(`zonastream_username_${user.id}`),
  );
  const myPublicId = useMemo(() => deriveTenDigitId(user.id), [user.id]);

  const myProfile = useMemo<WaUser>(
    () => ({
      id: user.id,
      publicId: myPublicId,
      username: customUsername || defaultUsername,
      name: sanitizePlainText(user.name || user.email?.split('@')[0] || 'Anggota ZonaSTREAM', 80),
      email: user.email || '',
      image: customMyAvatar || user.photoURL || '',
      online: true,
      isAdmin,
    }),
    [user.id, myPublicId, customUsername, defaultUsername, user.name, user.email, user.photoURL, customMyAvatar, isAdmin],
  );

  const initialSeedChannels = useMemo<Array<Record<string, unknown>>>(() => {
    const nowIso = new Date().toISOString();
    return DEFAULT_CHANNELS.map((def) => {
      const savedChannelAvatar = readLocalAvatar(`zonastream_avatar_ch_${def.id}`);
      return {
        _docId: def.id,
        cid: `messaging:${def.id}`,
        id: def.id,
        type: 'messaging',
        name: def.name,
        subtitle: def.subtitle,
        image: savedChannelAvatar || def.image,
        isDirect: false,
        isGlobal: Boolean(def.isGlobal),
        members: [myProfile.id],
        memberProfiles: {
          [myProfile.id]: {
            id: myProfile.id,
            name: myProfile.name,
            image: myProfile.image,
            isAdmin,
          },
        },
        lastMessage: null,
        lastMessageAt: nowIso,
        createdAt: nowIso,
      };
    });
  }, [myProfile, isAdmin]);

  const initialSeedMessages = useMemo<Record<string, WaMessage[]>>(() => ({}), []);

  const [isLoading, setIsLoading] = useState(false);
  const [isConnected, setIsConnected] = useState(true);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [rawChannels, setRawChannels] = useState<Array<Record<string, unknown>>>(() => initialSeedChannels);
  const [users, setUsers] = useState<WaUser[]>(() => [myProfile]);
  const [activeChannelCid, setActiveChannelCid] = useState<string | null>(() =>
    typeof window !== 'undefined' && window.innerWidth >= 768 ? GLOBAL_CHANNEL_CID : null,
  );
  const [messagesByChannel, setMessagesByChannel] = useState<Record<string, WaMessage[]>>(() => initialSeedMessages);
  const [activeThreadParentId, setActiveThreadParentId] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<WaMessage | null>(null);
  const [calls, setCalls] = useState<WaCallSession[]>([]);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const processedSignalsRef = useRef<Set<string>>(new Set());
  const activeCallIdRef = useRef<string | null>(null);
  const makingOfferRef = useRef<Map<string, boolean>>(new Map());
  const ignoreOfferRef = useRef<Map<string, boolean>>(new Map());
  const myChannelCidsRef = useRef<Set<string>>(new Set([GLOBAL_CHANNEL_CID]));
  const lastTypingPingRef = useRef<Map<string, number>>(new Map());
  const [typingClock, setTypingClock] = useState(() => Date.now());

  const stopAllMediaAndPeers = useCallback(() => {
    for (const pc of peerConnectionsRef.current.values()) {
      try {
        pc.close();
      } catch {
        // abaikan
      }
    }
    peerConnectionsRef.current.clear();
    processedSignalsRef.current.clear();
    makingOfferRef.current.clear();
    ignoreOfferRef.current.clear();
    setRemoteStreams({});

    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    setLocalStream(null);
    setScreenSharing(false);
    setAudioEnabled(true);
    setVideoEnabled(false);
    setDeafened(false);
    setMediaNotice(null);
    activeCallIdRef.current = null;
  }, []);

  const formatMediaErrorNotice = useCallback((err: unknown, contextLabel: string) => {
    const name = (err as { name?: string })?.name || '';
    const inIframe = typeof window !== 'undefined' && window.self !== window.top;
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
      return inIframe
        ? `Izin ${contextLabel} diblokir di mode pratinjau. Izinkan di bilah alamat browser atau buka di tab penuh.`
        : `Izin ${contextLabel} ditolak. Aktifkan izin ${contextLabel} pada pengaturan situs browser Anda.`;
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return `Perangkat ${contextLabel} tidak terdeteksi pada perangkat Anda.`;
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return `Perangkat ${contextLabel} sedang digunakan oleh aplikasi lain.`;
    }
    return `Gagal mengaktifkan ${contextLabel}. Pastikan perangkat dan izin browser tersedia.`;
  }, []);

  const acquireLocalMedia = useCallback(
    async (options?: { initialVideo?: boolean }) => {
      const wantVideo = Boolean(options?.initialVideo);
      const hasLive = localStreamRef.current?.getTracks().some((t) => t.readyState === 'live');
      if (localStreamRef.current && hasLive) {
        return localStreamRef.current;
      }
      localStreamRef.current = null;

      if (!navigator.mediaDevices?.getUserMedia) {
        setAudioEnabled(false);
        setVideoEnabled(false);
        setMediaNotice('Peramban tidak mendukung mikrofon/kamera; Anda terhubung sebagai pendengar.');
        return null;
      }

      if (!wantVideo) {
        try {
          const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          localStreamRef.current = audioStream;
          setLocalStream(audioStream);
          setAudioEnabled(audioStream.getAudioTracks().some((t) => t.enabled));
          setVideoEnabled(false);
          setMediaNotice(null);
          return audioStream;
        } catch (err) {
          setAudioEnabled(false);
          setVideoEnabled(false);
          setMediaNotice(formatMediaErrorNotice(err, 'mikrofon'));
          return null;
        }
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
        localStreamRef.current = stream;
        setLocalStream(stream);
        setAudioEnabled(stream.getAudioTracks().some((t) => t.enabled));
        setVideoEnabled(stream.getVideoTracks().some((t) => t.enabled));
        setMediaNotice(null);
        return stream;
      } catch {
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          localStreamRef.current = audioOnly;
          setLocalStream(audioOnly);
          setAudioEnabled(true);
          setVideoEnabled(false);
          setMediaNotice('Kamera tidak tersedia — tersambung dengan suara (mikrofon) saja.');
          return audioOnly;
        } catch {
          try {
            const videoOnly = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
            localStreamRef.current = videoOnly;
            setLocalStream(videoOnly);
            setAudioEnabled(false);
            setVideoEnabled(true);
            setMediaNotice('Mikrofon tidak tersedia — tersambung dengan kamera saja.');
            return videoOnly;
          } catch (err) {
            setVideoEnabled(false);
            setAudioEnabled(false);
            const msg = formatMediaErrorNotice(err, 'kamera & mikrofon');
            setMediaNotice(msg);
            return null;
          }
        }
      }
    },
    [formatMediaErrorNotice],
  );

  const sendRtcSignal = useCallback(
    async (callId: string, targetUserId: string, signal: Record<string, unknown>) => {
      try {
        await addDoc(collection(db, 'chat_calls', callId, 'signals'), {
          fromUserId: myProfile.id,
          targetUserId,
          signal: JSON.stringify(signal),
          createdAt: Date.now(),
        });
      } catch {
        // abaikan gangguan sinyal sementara
      }
    },
    [myProfile.id],
  );

  const attachTrackToPeers = useCallback(
    (track: MediaStreamTrack, stream: MediaStream) => {
      for (const pc of peerConnectionsRef.current.values()) {
        try {
          const existingSender = pc.getSenders().find((s) => s.track?.kind === track.kind);
          if (existingSender) {
            void existingSender.replaceTrack(track).catch(() => {});
          } else {
            pc.addTrack(track, stream);
          }
        } catch {
          // abaikan kegagalan pada peer tertentu
        }
      }
    },
    [],
  );

  const getOrCreatePeer = useCallback(
    (callId: string, targetUserId: string) => {
      const existing = peerConnectionsRef.current.get(targetUserId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(ICE_SERVERS);
      peerConnectionsRef.current.set(targetUserId, pc);

      const liveTracks = new Map<string, MediaStreamTrack>();
      for (const t of localStreamRef.current?.getTracks() || []) {
        if (t.readyState === 'live') liveTracks.set(t.kind, t);
      }
      if (screenStreamRef.current) {
        for (const t of screenStreamRef.current.getVideoTracks()) {
          if (t.readyState === 'live') liveTracks.set('video', t);
        }
      }
      if (liveTracks.size > 0) {
        const activeOutStream = new MediaStream(Array.from(liveTracks.values()));
        for (const track of activeOutStream.getTracks()) {
          pc.addTrack(track, activeOutStream);
        }
      }

      pc.onnegotiationneeded = async () => {
        if (makingOfferRef.current.get(targetUserId)) return;
        try {
          makingOfferRef.current.set(targetUserId, true);
          await pc.setLocalDescription();
          if (pc.localDescription) {
            await sendRtcSignal(callId, targetUserId, { sdp: pc.localDescription.toJSON() });
          }
        } catch {
          // abaikan kesalahan negosiasi sementara
        } finally {
          makingOfferRef.current.set(targetUserId, false);
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          void sendRtcSignal(callId, targetUserId, { candidate: event.candidate.toJSON() });
        }
      };

      pc.ontrack = (event) => {
        setRemoteStreams((prev) => {
          const prevStream = prev[targetUserId];
          const incomingStream = event.streams?.[0];
          const mergedTracks = new Map<string, MediaStreamTrack>();
          if (prevStream) {
            prevStream.getTracks().forEach((t) => {
              if (t.readyState === 'live') mergedTracks.set(t.id, t);
            });
          }
          if (incomingStream) {
            incomingStream.getTracks().forEach((t) => mergedTracks.set(t.id, t));
          }
          if (event.track) {
            mergedTracks.set(event.track.id, event.track);
          }
          return { ...prev, [targetUserId]: new MediaStream(Array.from(mergedTracks.values())) };
        });
      };

      pc.onconnectionstatechange = () => {
        if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) {
          setRemoteStreams((prev) => {
            const copy = { ...prev };
            delete copy[targetUserId];
            return copy;
          });
        }
      };

      return pc;
    },
    [sendRtcSignal],
  );

  // 1. Daftarkan profil pengguna + gabung channel komunitas default di Firestore
  useEffect(() => {
    let cancelled = false;
    setConnectionError(null);

    const bootstrapUserAndChannels = async () => {
      try {
        const userRef = doc(db, 'chat_users', myProfile.id);
        const existingUserSnap = await getDoc(userRef).catch(() => null);
        const existingData = existingUserSnap?.exists() ? existingUserSnap.data() : null;
        const existingSavedImg = existingData ? String(existingData.image || '') : '';
        const existingSavedUsername = existingData ? String(existingData.username || '') : '';
        const resolvedAvatar = customMyAvatar || existingSavedImg || myProfile.image || '';
        const resolvedUsername = customUsername || existingSavedUsername || myProfile.username || defaultUsername;
        if (existingSavedImg && !customMyAvatar) {
          setCustomMyAvatar(existingSavedImg);
          writeLocalAvatar(`zonastream_avatar_user_${myProfile.id}`, existingSavedImg);
        }
        if (existingSavedUsername && !customUsername) {
          setCustomUsername(existingSavedUsername);
          writeLocalAvatar(`zonastream_username_${myProfile.id}`, existingSavedUsername);
        }

        await setDoc(
          userRef,
          {
            id: myProfile.id,
            publicId: myProfile.publicId || myPublicId,
            username: resolvedUsername,
            name: myProfile.name,
            email: myProfile.email || '',
            image: resolvedAvatar,
            isAdmin,
            online: true,
            lastSeen: Date.now(),
          },
          { merge: true },
        );

        const nowIso = new Date().toISOString();
        await Promise.all(
          DEFAULT_CHANNELS.map(async (def) => {
            const chRef = doc(db, 'chat_channels', def.id);
            const snap = await getDoc(chRef);
            if (!snap.exists()) {
              const localImg = readLocalAvatar(`zonastream_avatar_ch_${def.id}`);
              await setDoc(chRef, {
                cid: `messaging:${def.id}`,
                id: def.id,
                type: 'messaging',
                name: def.name,
                subtitle: def.subtitle,
                image: localImg || def.image,
                isDirect: false,
                isGlobal: Boolean(def.isGlobal),
                members: [myProfile.id],
                memberProfiles: {
                  [myProfile.id]: {
                    id: myProfile.id,
                    name: myProfile.name,
                    image: resolvedAvatar,
                    isAdmin,
                  },
                },
                lastMessage: null,
                lastMessageAt: nowIso,
                createdAt: nowIso,
              });
            } else {
              await setDoc(
                chRef,
                {
                  isGlobal: Boolean(def.isGlobal),
                  members: arrayUnion(myProfile.id),
                  memberProfiles: {
                    [myProfile.id]: {
                      id: myProfile.id,
                      name: myProfile.name,
                      image: resolvedAvatar,
                      isAdmin,
                    },
                  },
                },
                { merge: true },
              );
            }
          }),
        );

        if (!cancelled) {
          setIsConnected(true);
          setConnectionError(null);
          setIsLoading(false);
        }
      } catch (err) {
        if (cancelled) return;
        const code = (err as { code?: string })?.code || '';
        if (code === 'permission-denied') {
          setConnectionError(
            'Sinkronisasi cloud belum aktif karena aturan izin baca/tulis pengguna login belum dibuka.',
          );
        }
        setIsLoading(false);
      }
    };

    void bootstrapUserAndChannels();

    const heartbeat = window.setInterval(() => {
      void setDoc(
        doc(db, 'chat_users', myProfile.id),
        { online: true, lastSeen: Date.now() },
        { merge: true },
      ).catch(() => {});
    }, 30_000);

    const markOffline = () => {
      for (const cid of Array.from(lastTypingPingRef.current.keys())) {
        const chId = extractChannelId(cid);
        void updateDoc(doc(db, 'chat_channels', chId), {
          [`typingUsers.${myProfile.id}`]: deleteField(),
        }).catch(() => {});
      }
      lastTypingPingRef.current.clear();

      void setDoc(
        doc(db, 'chat_users', myProfile.id),
        { online: false, lastSeen: Date.now() },
        { merge: true },
      ).catch(() => {});
    };

    window.addEventListener('beforeunload', markOffline);

    return () => {
      cancelled = true;
      window.clearInterval(heartbeat);
      window.removeEventListener('beforeunload', markOffline);
      markOffline();
    };
  }, [myProfile, retryNonce]);

  // 2. Real-time listener direktori anggota (chat_users)
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'chat_users'),
      (snap) => {
        const list: WaUser[] = snap.docs.map((d) => {
          const data = d.data();
          const uid = String(data.id || d.id);
          const uname =
            typeof data.username === 'string' && data.username
              ? data.username
              : normalizeUsername(
                  (typeof data.email === 'string' ? data.email.split('@')[0] : '') ||
                    String(data.name || 'user'),
                  uid,
                );
          return {
            id: uid,
            publicId:
              typeof data.publicId === 'string' && /^\d{10}$/.test(data.publicId)
                ? data.publicId
                : deriveTenDigitId(uid),
            username: uname,
            name: String(data.name || 'Anggota ZonaSTREAM'),
            email: typeof data.email === 'string' ? data.email : '',
            image: typeof data.image === 'string' ? data.image : '',
            online: isRecentlyOnline(Boolean(data.online), typeof data.lastSeen === 'number' ? data.lastSeen : undefined),
            isAdmin: Boolean(data.isAdmin) || ADMIN_EMAILS.has(String(data.email || '').toLowerCase()),
          };
        });
        setUsers(list);
      },
      () => {
        // ditangani oleh bootstrap error state
      },
    );
    return () => unsub();
  }, [retryNonce]);

  // 3. Real-time listener daftar channel milik pengguna (chat_channels)
  useEffect(() => {
    const q = query(collection(db, 'chat_channels'), where('members', 'array-contains', myProfile.id));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const docs: Array<Record<string, unknown>> = snap.docs.map((d) => ({ ...d.data(), _docId: d.id }));
        if (docs.length > 0) {
          const hasGlobal = docs.some((d) => String(d.id || d._docId) === GLOBAL_CHANNEL_ID);
          setRawChannels(hasGlobal ? docs : [...initialSeedChannels, ...docs]);
        }
        setIsConnected(true);
        setConnectionError(null);
        setIsLoading(false);
      },
      (err) => {
        const code = (err as { code?: string })?.code || '';
        if (code === 'permission-denied') {
          setConnectionError(
            'Sinkronisasi cloud belum aktif karena aturan izin baca/tulis pengguna login belum dibuka.',
          );
        }
        setIsLoading(false);
      },
    );
    return () => unsub();
  }, [myProfile.id, retryNonce, initialSeedChannels]);

  // 4. Real-time listener pesan di channel yang sedang dibuka
  useEffect(() => {
    if (!activeChannelCid) return;
    const channelId = extractChannelId(activeChannelCid);
    const q = query(
      collection(db, 'chat_channels', channelId, 'messages'),
      orderBy('createdAt', 'asc'),
      limitToLast(200),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        if (snap.empty) {
          setMessagesByChannel((prev) => ({ ...prev, [activeChannelCid]: [] }));
          return;
        }
        const msgs: WaMessage[] = snap.docs.map((d) => {
          const data = d.data();
          const u = (data.user || {}) as Record<string, unknown>;
          const rawReply = data.replyTo as Record<string, unknown> | null | undefined;
          return {
            id: String(data.id || d.id),
            cid: activeChannelCid,
            type: data.type === 'system' ? 'system' : 'regular',
            text: sanitizePlainText(String(data.text || ''), 2000),
            user: {
              id: String(u.id || ''),
              name: sanitizePlainText(String(u.name || 'Anggota'), 80) || 'Anggota',
              image: String(u.image || ''),
              isAdmin: Boolean(u.isAdmin),
            },
            replyTo: rawReply
              ? {
                  id: String(rawReply.id || ''),
                  userId: String(rawReply.userId || ''),
                  userName: sanitizePlainText(String(rawReply.userName || 'Anggota'), 80) || 'Anggota',
                  text: sanitizePlainText(String(rawReply.text || ''), 220),
                }
              : null,
            parentId: typeof data.parentId === 'string' && data.parentId ? data.parentId : undefined,
            replyCount: typeof data.replyCount === 'number' ? data.replyCount : 0,
            createdAt: toIsoString(data.createdAt),
          };
        });
        setMessagesByChannel((prev) => ({ ...prev, [activeChannelCid]: msgs }));
      },
      () => {},
    );
    return () => unsub();
  }, [activeChannelCid, retryNonce]);

  // 5. Real-time listener panggilan aktif (chat_calls) — mendukung DM maupun ruang suara publik ala Discord
  useEffect(() => {
    const q = query(collection(db, 'chat_calls'), where('state', 'in', ['ringing', 'joined']));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const active: WaCallSession[] = [];
        const now = Date.now();
        for (const d of snap.docs) {
          const data = d.data();
          const channelCid = String(data.channelCid || '');
          const membersArr = Array.isArray(data.members) ? (data.members as string[]) : [];
          const isAccessible =
            channelCid === GLOBAL_CHANNEL_CID ||
            membersArr.includes(myProfile.id) ||
            myChannelCidsRef.current.has(channelCid);
          if (!isAccessible) continue;

          const createdMs = new Date(toIsoString(data.createdAt)).getTime();
          if (Number.isFinite(createdMs) && now - createdMs > 12 * 60 * 60 * 1000) continue;

          const partMap = (data.participants || {}) as Record<string, WaCallParticipant>;
          const participants = Object.values(partMap).filter(Boolean);
          if (participants.length === 0) continue;

          active.push({
            cid: String(data.cid || `default:${d.id}`),
            callId: String(data.callId || d.id),
            channelCid,
            createdBy: String(data.createdBy || ''),
            createdByName: String(data.createdByName || 'Anggota'),
            createdByImage: String(data.createdByImage || ''),
            state: data.state === 'joined' ? 'joined' : 'ringing',
            participants,
            createdAt: toIsoString(data.createdAt),
          });
        }
        setCalls(active);

        if (activeCallIdRef.current && !active.some((c) => c.callId === activeCallIdRef.current)) {
          stopAllMediaAndPeers();
        }
      },
      () => {},
    );
    return () => unsub();
  }, [myProfile.id, retryNonce, stopAllMediaAndPeers]);

  // 6. WebRTC Signaling real-time (Perfect Negotiation) via sub-koleksi chat_calls/{callId}/signals
  const joinedCall = useMemo(
    () =>
      calls.find(
        (c) =>
          (c.state === 'joined' || (c.state === 'ringing' && c.createdBy === myProfile.id)) &&
          c.participants.some((p) => p.id === myProfile.id),
      ) || null,
    [calls, myProfile.id],
  );

  useEffect(() => {
    if (!joinedCall) return;
    const callId = joinedCall.callId;

    // Pastikan setiap peserta aktif di room punya PeerConnection & memulai negosiasi
    for (const participant of joinedCall.participants) {
      if (participant.id === myProfile.id) continue;
      if (!peerConnectionsRef.current.has(participant.id)) {
        const pc = getOrCreatePeer(callId, participant.id);
        if (myProfile.id < participant.id) {
          makingOfferRef.current.set(participant.id, true);
          void pc
            .setLocalDescription()
            .then(() => {
              if (pc.localDescription) {
                return sendRtcSignal(callId, participant.id, { sdp: pc.localDescription.toJSON() });
              }
            })
            .catch(() => {})
            .finally(() => {
              makingOfferRef.current.set(participant.id, false);
            });
        }
      }
    }

    const q = query(
      collection(db, 'chat_calls', callId, 'signals'),
      where('targetUserId', '==', myProfile.id),
    );
    const unsub = onSnapshot(q, (snap) => {
      snap.docChanges().forEach((change) => {
        if (change.type !== 'added') return;
        const sigId = change.doc.id;
        if (processedSignalsRef.current.has(sigId)) return;
        processedSignalsRef.current.add(sigId);

        const data = change.doc.data();
        const fromUserId = String(data.fromUserId || '');
        if (!fromUserId || fromUserId === myProfile.id) return;

        void (async () => {
          try {
            const parsed = JSON.parse(String(data.signal || '{}')) as {
              sdp?: RTCSessionDescriptionInit;
              candidate?: RTCIceCandidateInit;
            };
            const pc = getOrCreatePeer(callId, fromUserId);
            const polite = myProfile.id > fromUserId;

            if (parsed.sdp) {
              const offerCollision =
                parsed.sdp.type === 'offer' &&
                (Boolean(makingOfferRef.current.get(fromUserId)) || pc.signalingState !== 'stable');
              const ignoreOffer = !polite && offerCollision;
              ignoreOfferRef.current.set(fromUserId, ignoreOffer);
              if (ignoreOffer) return;

              await pc.setRemoteDescription(new RTCSessionDescription(parsed.sdp));
              if (parsed.sdp.type === 'offer') {
                await pc.setLocalDescription();
                if (pc.localDescription) {
                  await sendRtcSignal(callId, fromUserId, { sdp: pc.localDescription.toJSON() });
                }
              }
            } else if (parsed.candidate) {
              try {
                await pc.addIceCandidate(new RTCIceCandidate(parsed.candidate));
              } catch {
                if (!ignoreOfferRef.current.get(fromUserId)) {
                  // abaikan kandidat usang
                }
              }
            }
          } catch {
            // abaikan sinyal rusak atau negosiasi tumpang tindih
          }
        })();
      });
    });

    return () => unsub();
  }, [joinedCall, myProfile.id, getOrCreatePeer, sendRtcSignal]);

  useEffect(() => {
    return () => {
      stopAllMediaAndPeers();
    };
  }, [stopAllMediaAndPeers]);

  // Gabungkan rawChannels + status online pengguna menjadi WaChannelSummary terurut
  const usersMap = useMemo(() => {
    const map = new Map<string, WaUser>();
    for (const u of users) map.set(u.id, u);
    return map;
  }, [users]);

  const channels = useMemo<WaChannelSummary[]>(() => {
    return rawChannels
      .map((raw) => {
        const id = String(raw.id || raw._docId || '');
        const cid = String(raw.cid || `messaging:${id}`);
        const memberIds = Array.isArray(raw.members) ? (raw.members as string[]) : [];
        const profileMap = (raw.memberProfiles || {}) as Record<string, { id?: string; name?: string; image?: string }>;

        const members: WaUser[] = memberIds.map((uid) => {
          const dirUser = usersMap.get(uid);
          const embedded = profileMap[uid];
          return {
            id: uid,
            publicId: dirUser?.publicId || deriveTenDigitId(uid),
            username: dirUser?.username || normalizeUsername(dirUser?.name || embedded?.name || 'user', uid),
            name: dirUser?.name || embedded?.name || 'Anggota',
            image: dirUser?.image || embedded?.image || '',
            online: uid === myProfile.id ? true : Boolean(dirUser?.online),
            isAdmin: Boolean(dirUser?.isAdmin),
          };
        });

        const isDirect = Boolean(raw.isDirect);
        const isGlobal = Boolean(raw.isGlobal) || id === GLOBAL_CHANNEL_ID;
        let name = String(raw.name || (isGlobal ? 'Obrolan Global' : 'Obrolan'));
        let image = String(raw.image || readLocalAvatar(`zonastream_avatar_ch_${id}`) || '');
        let subtitle = typeof raw.subtitle === 'string' ? raw.subtitle : '';

        if (isDirect) {
          const other = members.find((m) => m.id !== myProfile.id) || members[0];
          if (other) {
            name = other.name;
            image = other.image;
            subtitle = other.online ? 'online' : 'offline';
          }
        }

        const watcherCount = members.filter((m) => m.online).length;
        const lastMsgRaw = raw.lastMessage as Record<string, unknown> | null | undefined;
        const lastMessage: WaMessage | null = lastMsgRaw
          ? {
              id: String(lastMsgRaw.id || 'last'),
              cid,
              type: lastMsgRaw.type === 'system' ? 'system' : 'regular',
              text: String(lastMsgRaw.text || ''),
              user: {
                id: String((lastMsgRaw.user as Record<string, unknown>)?.id || ''),
                name: String((lastMsgRaw.user as Record<string, unknown>)?.name || ''),
                image: String((lastMsgRaw.user as Record<string, unknown>)?.image || ''),
                isAdmin: Boolean((lastMsgRaw.user as Record<string, unknown>)?.isAdmin),
              },
              createdAt: toIsoString(lastMsgRaw.createdAt),
            }
          : null;

        return {
          cid,
          id,
          type: 'messaging' as const,
          name,
          subtitle,
          image,
          isDirect,
          isGlobal,
          createdBy: typeof raw.createdBy === 'string' ? raw.createdBy : undefined,
          memberCount: isGlobal ? Math.max(memberIds.length, users.length, 1) : memberIds.length,
          watcherCount: Math.max(1, watcherCount),
          members,
          lastMessage,
          lastMessageAt: toIsoString(raw.lastMessageAt || raw.createdAt),
        };
      })
      .sort((a, b) => {
        // Selalu sematkan Obrolan Global di posisi paling atas
        if (a.isGlobal && !b.isGlobal) return -1;
        if (!a.isGlobal && b.isGlobal) return 1;
        return new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime();
      });
  }, [rawChannels, usersMap, myProfile.id, users.length]);

  useEffect(() => {
    const nextSet = new Set<string>([GLOBAL_CHANNEL_CID]);
    for (const ch of channels) nextSet.add(ch.cid);
    myChannelCidsRef.current = nextSet;
  }, [channels]);

  const hasRawTypingEntries = useMemo(() => {
    for (const raw of rawChannels) {
      const typingMap = (raw.typingUsers || {}) as Record<string, { id?: string; at?: number }>;
      for (const t of Object.values(typingMap)) {
        if (t && t.id && t.id !== myProfile.id && typeof t.at === 'number') {
          return true;
        }
      }
    }
    return false;
  }, [rawChannels, myProfile.id]);

  // Timer ringan hanya berjalan ketika ada pengguna lain yang sedang mengetik agar indikator otomatis hilang
  useEffect(() => {
    if (!hasRawTypingEntries) return;
    setTypingClock(Date.now());
    const timer = window.setInterval(() => {
      setTypingClock(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasRawTypingEntries]);

  // Ekstrak indikator mengetik dari dokumen channel (aktif ≤ 5,5 detik terakhir)
  const typingUsersByChannel = useMemo(() => {
    const result: Record<string, Array<{ id: string; name: string; image?: string }>> = {};
    const now = typingClock;
    for (const raw of rawChannels) {
      const id = String(raw.id || raw._docId || '');
      const cid = String(raw.cid || `messaging:${id}`);
      const typingMap = (raw.typingUsers || {}) as Record<
        string,
        { id?: string; name?: string; image?: string; at?: number }
      >;
      const activeTypers = Object.values(typingMap)
        .filter((t) => t && t.id && t.id !== myProfile.id && typeof t.at === 'number' && now - t.at < 5500)
        .map((t) => {
          const uid = String(t.id);
          const dirUser = usersMap.get(uid);
          return {
            id: uid,
            name: sanitizePlainText(String(t.name || dirUser?.name || 'Anggota'), 80) || 'Anggota',
            image: typeof t.image === 'string' && t.image ? t.image : dirUser?.image || '',
          };
        });
      if (activeTypers.length > 0) result[cid] = activeTypers;
    }
    return result;
  }, [rawChannels, myProfile.id, typingClock, usersMap]);

  const activeChannel = useMemo(
    () => channels.find((c) => c.cid === activeChannelCid) || null,
    [channels, activeChannelCid],
  );

  const activeThreadParent = useMemo(() => {
    if (!activeChannelCid || !activeThreadParentId) return null;
    return (messagesByChannel[activeChannelCid] || []).find((m) => m.id === activeThreadParentId) || null;
  }, [activeChannelCid, activeThreadParentId, messagesByChannel]);

  const openChannel = useCallback((cid: string | null) => {
    setActiveChannelCid(cid);
    setActiveThreadParentId(null);
    setReplyingTo(null);
  }, []);

  const openThread = useCallback((msg: WaMessage | null) => {
    setActiveThreadParentId(msg ? msg.id : null);
  }, []);

  const sendMessage = useCallback(
    (cid: string, text: string, parentId?: string, replyTo?: WaReplyQuote | null) => {
      const cleaned = sanitizePlainText(text, 2000);
      if (!cleaned) return;
      const channelId = extractChannelId(cid);
      const nowIso = new Date().toISOString();
      const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      const cleanReplyTo = replyTo
        ? {
            id: replyTo.id,
            userId: replyTo.userId,
            userName: sanitizePlainText(replyTo.userName, 80),
            text: sanitizePlainText(replyTo.text, 220),
          }
        : null;

      const payload = {
        id: msgId,
        cid,
        type: 'regular' as const,
        text: cleaned,
        user: {
          id: myProfile.id,
          name: myProfile.name,
          image: myProfile.image,
          isAdmin,
        },
        replyTo: cleanReplyTo,
        parentId: parentId || null,
        replyCount: 0,
        createdAt: nowIso,
      };

      // Pembaruan optimis agar pesan langsung tampil di layar tanpa jeda
      const localMsg: WaMessage = {
        id: msgId,
        cid,
        type: 'regular',
        text: cleaned,
        user: {
          id: myProfile.id,
          name: myProfile.name,
          image: myProfile.image,
          isAdmin,
        },
        replyTo: cleanReplyTo,
        parentId: parentId || undefined,
        replyCount: 0,
        createdAt: nowIso,
      };
      setMessagesByChannel((prev) => {
        const list = prev[cid] || [];
        const updated = parentId
          ? list.map((m) => (m.id === parentId ? { ...m, replyCount: (m.replyCount || 0) + 1 } : m))
          : list;
        return { ...prev, [cid]: [...updated, localMsg] };
      });
      if (!parentId) {
        setReplyingTo(null);
        setRawChannels((prev) =>
          prev.map((ch) =>
            String(ch.cid || `messaging:${ch.id || ch._docId}`) === cid
              ? { ...ch, lastMessage: payload, lastMessageAt: nowIso }
              : ch,
          ),
        );
      }

      void setDoc(doc(db, 'chat_channels', channelId, 'messages', msgId), payload)
        .then(async () => {
          if (parentId) {
            await updateDoc(doc(db, 'chat_channels', channelId, 'messages', parentId), {
              replyCount: increment(1),
            }).catch(() => {});
          } else {
            lastTypingPingRef.current.delete(cid);
            await updateDoc(doc(db, 'chat_channels', channelId), {
              lastMessage: payload,
              lastMessageAt: nowIso,
              [`typingUsers.${myProfile.id}`]: deleteField(),
            }).catch(() => {});
          }
        })
        .catch(() => {});
    },
    [myProfile, isAdmin],
  );

  const updateMyAvatar = useCallback(
    (newImage: string) => {
      const cleaned = newImage.trim();
      setCustomMyAvatar(cleaned);
      writeLocalAvatar(`zonastream_avatar_user_${myProfile.id}`, cleaned);

      // Sinkronkan juga ke store auth agar avatar bilah atas ikut terbarui
      setAuthStoreUser({
        ...user,
        photoURL: cleaned || null,
      });

      setUsers((prev) =>
        prev.map((u) => (u.id === myProfile.id ? { ...u, image: cleaned } : u)),
      );

      void setDoc(
        doc(db, 'chat_users', myProfile.id),
        { image: cleaned, lastSeen: Date.now() },
        { merge: true },
      ).catch(() => {});

      if (auth.currentUser && (cleaned === '' || cleaned.startsWith('https://'))) {
        void updateProfile(auth.currentUser, { photoURL: cleaned || null }).catch(() => {});
      }

      // Perbarui profil member di channel yang sedang diikuti
      for (const ch of rawChannels) {
        const chId = String(ch.id || ch._docId || '');
        if (!chId) continue;
        void setDoc(
          doc(db, 'chat_channels', chId),
          {
            memberProfiles: {
              [myProfile.id]: {
                id: myProfile.id,
                name: myProfile.name,
                image: cleaned,
                isAdmin,
              },
            },
          },
          { merge: true },
        ).catch(() => {});
      }
    },
    [myProfile, isAdmin, user, setAuthStoreUser, rawChannels],
  );

  const updateMyUsername = useCallback(
    (newUsername: string) => {
      const normalized = normalizeUsername(newUsername, myProfile.id);
      setCustomUsername(normalized);
      writeLocalAvatar(`zonastream_username_${myProfile.id}`, normalized);
      setUsers((prev) =>
        prev.map((u) => (u.id === myProfile.id ? { ...u, username: normalized } : u)),
      );
      void setDoc(
        doc(db, 'chat_users', myProfile.id),
        { username: normalized, publicId: myProfile.publicId || myPublicId, lastSeen: Date.now() },
        { merge: true },
      ).catch(() => {});
    },
    [myProfile.id, myProfile.publicId, myPublicId],
  );

  const searchUsersRealtime = useCallback(
    async (rawQuery: string): Promise<WaUser[]> => {
      const trimmed = rawQuery.trim();
      if (!trimmed) return [];
      const cleanLower = trimmed.replace(/^@+/, '').toLowerCase();
      const digitsOnly = trimmed.replace(/\D/g, '');

      const matchesMap = new Map<string, WaUser>();
      for (const u of users) {
        if (u.id === myProfile.id) continue;
        const hitId = digitsOnly.length >= 3 && (u.publicId || '').includes(digitsOnly);
        const hitUser = (u.username || '').toLowerCase().includes(cleanLower);
        const hitName = u.name.toLowerCase().includes(cleanLower);
        if (hitId || hitUser || hitName) {
          matchesMap.set(u.id, u);
        }
      }

      // Query langsung ke Firestore untuk pencarian presisi ID 10 angka atau @username real-time
      const lookups: Array<Promise<void>> = [];
      if (/^\d{10}$/.test(digitsOnly)) {
        lookups.push(
          getDocs(query(collection(db, 'chat_users'), where('publicId', '==', digitsOnly)))
            .then((snap) => {
              snap.docs.forEach((d) => {
                const data = d.data();
                const uid = String(data.id || d.id);
                if (uid === myProfile.id) return;
                matchesMap.set(uid, {
                  id: uid,
                  publicId: String(data.publicId || deriveTenDigitId(uid)),
                  username: String(data.username || normalizeUsername(String(data.name || 'user'), uid)),
                  name: String(data.name || 'Anggota ZonaSTREAM'),
                  email: typeof data.email === 'string' ? data.email : '',
                  image: typeof data.image === 'string' ? data.image : '',
                  online: isRecentlyOnline(
                    Boolean(data.online),
                    typeof data.lastSeen === 'number' ? data.lastSeen : undefined,
                  ),
                  isAdmin: Boolean(data.isAdmin),
                });
              });
            })
            .catch(() => {}),
        );
      }

      if (cleanLower.length >= 3) {
        lookups.push(
          getDocs(query(collection(db, 'chat_users'), where('username', '==', cleanLower)))
            .then((snap) => {
              snap.docs.forEach((d) => {
                const data = d.data();
                const uid = String(data.id || d.id);
                if (uid === myProfile.id) return;
                matchesMap.set(uid, {
                  id: uid,
                  publicId: String(data.publicId || deriveTenDigitId(uid)),
                  username: String(data.username || cleanLower),
                  name: String(data.name || 'Anggota ZonaSTREAM'),
                  email: typeof data.email === 'string' ? data.email : '',
                  image: typeof data.image === 'string' ? data.image : '',
                  online: isRecentlyOnline(
                    Boolean(data.online),
                    typeof data.lastSeen === 'number' ? data.lastSeen : undefined,
                  ),
                  isAdmin: Boolean(data.isAdmin),
                });
              });
            })
            .catch(() => {}),
        );
      }

      if (lookups.length > 0) {
        await Promise.all(lookups);
      }

      return Array.from(matchesMap.values());
    },
    [users, myProfile.id],
  );

  const updateChannelAvatar = useCallback(
    (channelId: string, newImage: string) => {
      const cleaned = newImage.trim();
      writeLocalAvatar(`zonastream_avatar_ch_${channelId}`, cleaned);
      setRawChannels((prev) =>
        prev.map((ch) =>
          String(ch.id || ch._docId) === channelId ? { ...ch, image: cleaned } : ch,
        ),
      );
      void setDoc(
        doc(db, 'chat_channels', channelId),
        { image: cleaned },
        { merge: true },
      ).catch(() => {});
    },
    [],
  );

  const notifyTyping = useCallback(
    (cid: string, isTyping: boolean) => {
      const channelId = extractChannelId(cid);
      if (!channelId) return;
      const now = Date.now();

      if (isTyping) {
        const lastPing = lastTypingPingRef.current.get(cid) || 0;
        if (now - lastPing < 2200) return;
        lastTypingPingRef.current.set(cid, now);
        void updateDoc(doc(db, 'chat_channels', channelId), {
          [`typingUsers.${myProfile.id}`]: {
            id: myProfile.id,
            name: myProfile.name,
            image: myProfile.image || '',
            at: now,
          },
        }).catch(() => {});
      } else {
        if (!lastTypingPingRef.current.has(cid)) return;
        lastTypingPingRef.current.delete(cid);
        void updateDoc(doc(db, 'chat_channels', channelId), {
          [`typingUsers.${myProfile.id}`]: deleteField(),
        }).catch(() => {});
      }
    },
    [myProfile],
  );

  const createChannel = useCallback(
    (params: { name: string; subtitle?: string; memberIds: string[]; isDirect: boolean }) => {
      const uniqueMembers = Array.from(new Set([myProfile.id, ...params.memberIds]));
      const nowIso = new Date().toISOString();

      let channelId = `grp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      if (params.isDirect && uniqueMembers.length === 2) {
        const sorted = [...uniqueMembers].sort();
        channelId = `dm_${sorted[0]}_${sorted[1]}`;
      }
      const cid = `messaging:${channelId}`;
      const cleanName = sanitizePlainText(params.name || 'Obrolan Baru', 64) || 'Obrolan Baru';
      const cleanSubtitle = sanitizePlainText(params.subtitle || '', 120);

      const memberProfiles: Record<string, { id: string; name: string; image: string }> = {};
      for (const uid of uniqueMembers) {
        const found = uid === myProfile.id ? myProfile : usersMap.get(uid);
        memberProfiles[uid] = {
          id: uid,
          name: found?.name || 'Anggota',
          image: found?.image || '',
        };
      }

      const channelDocData = {
        _docId: channelId,
        cid,
        id: channelId,
        type: 'messaging',
        name: cleanName,
        subtitle: cleanSubtitle || (params.isDirect ? '' : 'Grup obrolan ZonaSTREAM'),
        image: '',
        isDirect: params.isDirect,
        createdBy: myProfile.id,
        members: uniqueMembers,
        memberProfiles,
        lastMessage: null,
        lastMessageAt: nowIso,
        createdAt: nowIso,
      };

      // Optimis: langsung tampilkan dan buka channel baru tanpa menunggu jaringan
      setRawChannels((prev) => {
        if (prev.some((ch) => String(ch.id || ch._docId) === channelId)) return prev;
        return [channelDocData, ...prev];
      });
      setMessagesByChannel((prev) => {
        if (prev[cid]) return prev;
        return {
          ...prev,
          [cid]: [],
        };
      });
      setActiveChannelCid(cid);
      setActiveThreadParentId(null);

      void (async () => {
        const chRef = doc(db, 'chat_channels', channelId);
        const existing = await getDoc(chRef);
        if (!existing.exists()) {
          const { _docId: _omit, ...firestoreDoc } = channelDocData;
          void _omit;
          await setDoc(chRef, firestoreDoc);
        }
      })().catch(() => {});
    },
    [myProfile, usersMap],
  );

  const startCall = useCallback(
    (channelCid: string, callId: string, options?: { initialVideo?: boolean }) => {
      const ch = channels.find((c) => c.cid === channelCid);
      if (!ch) return;
      const wantVideo = Boolean(options?.initialVideo);
      activeCallIdRef.current = callId;
      const channelId = extractChannelId(channelCid);
      const nowIso = new Date().toISOString();
      const memberIds = Array.from(new Set([myProfile.id, ...ch.members.map((m) => m.id)]));

      // Tampilkan panel panggilan secara optimis agar tombol VC selalu langsung merespons
      const optimisticSession: WaCallSession = {
        cid: `default:${callId}`,
        callId,
        channelCid,
        createdBy: myProfile.id,
        createdByName: myProfile.name,
        createdByImage: myProfile.image,
        state: ch.isDirect ? 'ringing' : 'joined',
        participants: [
          {
            id: myProfile.id,
            name: myProfile.name,
            image: myProfile.image,
            audioEnabled: true,
            videoEnabled: wantVideo,
            screenSharing: false,
          },
        ],
        createdAt: nowIso,
      };
      setCalls((prev) => [
        optimisticSession,
        ...prev.filter((c) => c.callId !== callId),
      ]);

      void acquireLocalMedia({ initialVideo: wantVideo })
        .then(async (stream) => {
          const hasAudio = stream ? stream.getAudioTracks().some((t) => t.enabled) : false;
          const hasVideo = stream ? stream.getVideoTracks().some((t) => t.enabled) : false;

          setCalls((prev) =>
            prev.map((c) =>
              c.callId === callId
                ? {
                    ...c,
                    participants: c.participants.map((p) =>
                      p.id === myProfile.id
                        ? { ...p, audioEnabled: hasAudio, videoEnabled: hasVideo }
                        : p,
                    ),
                  }
                : c,
            ),
          );

          try {
            await setDoc(doc(db, 'chat_calls', callId), {
              cid: `default:${callId}`,
              callId,
              channelId,
              channelCid,
              createdBy: myProfile.id,
              createdByName: myProfile.name,
              createdByImage: myProfile.image,
              state: ch.isDirect ? 'ringing' : 'joined',
              members: memberIds,
              participants: {
                [myProfile.id]: {
                  id: myProfile.id,
                  name: myProfile.name,
                  image: myProfile.image,
                  audioEnabled: hasAudio,
                  videoEnabled: hasVideo,
                  screenSharing: false,
                },
              },
              createdAt: nowIso,
            });
          } catch {
            setMediaNotice('Panggilan aktif di mode lokal (sinkronisasi server sedang terganggu).');
          }

          const sysMsg = {
            id: `sys-call-${callId}`,
            cid: channelCid,
            type: 'system',
            text: wantVideo
              ? `${myProfile.name} memulai panggilan video`
              : `${myProfile.name} memulai obrolan suara (VC)`,
            user: { id: 'system', name: 'Sistem', image: '' },
            parentId: null,
            replyCount: 0,
            createdAt: nowIso,
          };
          await setDoc(doc(db, 'chat_channels', channelId, 'messages', sysMsg.id), sysMsg).catch(() => {});
          await updateDoc(doc(db, 'chat_channels', channelId), {
            lastMessage: sysMsg,
            lastMessageAt: nowIso,
          }).catch(() => {});
        })
        .catch(() => {
          setMediaNotice('Gagal mengakses perangkat suara/kamera. Anda tetap terhubung sebagai pendengar.');
        });
    },
    [channels, acquireLocalMedia, myProfile],
  );

  const joinCall = useCallback(
    (callId: string, options?: { initialVideo?: boolean }) => {
      activeCallIdRef.current = callId;
      const wantVideo = Boolean(options?.initialVideo);

      setCalls((prev) =>
        prev.map((c) => {
          if (c.callId !== callId) return c;
          const alreadyIn = c.participants.some((p) => p.id === myProfile.id);
          return {
            ...c,
            state: 'joined',
            participants: alreadyIn
              ? c.participants
              : [
                  ...c.participants,
                  {
                    id: myProfile.id,
                    name: myProfile.name,
                    image: myProfile.image,
                    audioEnabled: true,
                    videoEnabled: wantVideo,
                    screenSharing: false,
                  },
                ],
          };
        }),
      );

      void acquireLocalMedia({ initialVideo: wantVideo })
        .then(async (stream) => {
          const hasAudio = stream ? stream.getAudioTracks().some((t) => t.enabled) : false;
          const hasVideo = stream ? stream.getVideoTracks().some((t) => t.enabled) : false;
          await setDoc(
            doc(db, 'chat_calls', callId),
            {
              state: 'joined',
              members: arrayUnion(myProfile.id),
              participants: {
                [myProfile.id]: {
                  id: myProfile.id,
                  name: myProfile.name,
                  image: myProfile.image,
                  audioEnabled: hasAudio,
                  videoEnabled: hasVideo,
                  screenSharing: false,
                },
              },
            },
            { merge: true },
          ).catch(() => {
            setMediaNotice('Gagal menyinkronkan status panggilan ke server.');
          });
        })
        .catch(() => {
          setMediaNotice('Gagal mengakses perangkat suara/kamera. Anda bergabung sebagai pendengar.');
        });
    },
    [acquireLocalMedia, myProfile],
  );

  const leaveCall = useCallback(
    (callId: string) => {
      const target = calls.find((c) => c.callId === callId);
      stopAllMediaAndPeers();

      // Tutup panel panggilan secara optimis agar respons langsung terasa di semua perangkat
      setCalls((prev) =>
        prev
          .map((c) => {
            if (c.callId !== callId) return c;
            const remaining = c.participants.filter((p) => p.id !== myProfile.id);
            if (remaining.length === 0 || (c.state === 'ringing' && c.createdBy === myProfile.id)) {
              return { ...c, state: 'ended' as const, participants: [] };
            }
            return { ...c, participants: remaining };
          })
          .filter((c) => c.state !== 'ended'),
      );

      void (async () => {
        const callRef = doc(db, 'chat_calls', callId);
        const remainingCount = target
          ? target.participants.filter((p) => p.id !== myProfile.id).length
          : 0;

        if (remainingCount === 0 || (target?.state === 'ringing' && target.createdBy === myProfile.id)) {
          await updateDoc(callRef, {
            state: 'ended',
            [`participants.${myProfile.id}`]: deleteField(),
          }).catch(() => {});

          if (target?.channelCid) {
            const channelId = extractChannelId(target.channelCid);
            const nowIso = new Date().toISOString();
            const sysMsg = {
              id: `sys-call-end-${callId}-${Date.now()}`,
              cid: target.channelCid,
              type: 'system',
              text: 'Panggilan berakhir',
              user: { id: 'system', name: 'Sistem', image: '' },
              parentId: null,
              replyCount: 0,
              createdAt: nowIso,
            };
            await setDoc(doc(db, 'chat_channels', channelId, 'messages', sysMsg.id), sysMsg).catch(() => {});
            await updateDoc(doc(db, 'chat_channels', channelId), {
              lastMessage: sysMsg,
              lastMessageAt: nowIso,
            }).catch(() => {});
          }
        } else {
          await updateDoc(callRef, {
            [`participants.${myProfile.id}`]: deleteField(),
          }).catch(() => {});
        }
      })();
    },
    [calls, myProfile.id, stopAllMediaAndPeers],
  );

  const syncCallMediaFlags = useCallback(
    (callId: string, nextAudio: boolean, nextVideo: boolean, nextScreen: boolean) => {
      void updateDoc(doc(db, 'chat_calls', callId), {
        [`participants.${myProfile.id}.audioEnabled`]: nextAudio,
        [`participants.${myProfile.id}.videoEnabled`]: nextVideo,
        [`participants.${myProfile.id}.screenSharing`]: nextScreen,
      }).catch(() => {});
    },
    [myProfile.id],
  );

  const toggleAudio = useCallback(
    (callId: string) => {
      const next = !audioEnabled;
      const liveAudioTracks =
        localStreamRef.current?.getAudioTracks().filter((t) => t.readyState === 'live') || [];

      if (next && liveAudioTracks.length === 0) {
        if (!navigator.mediaDevices?.getUserMedia) {
          const msg = 'Peramban tidak mendukung akses mikrofon.';
          setMediaNotice(msg);
          toast.error(msg);
          return;
        }
        void navigator.mediaDevices
          .getUserMedia({ audio: true })
          .then((audioStream) => {
            const newTrack = audioStream.getAudioTracks()[0];
            if (!newTrack) return;
            const liveVideo =
              localStreamRef.current?.getVideoTracks().filter((t) => t.readyState === 'live') || [];
            const updatedCamStream = new MediaStream([...liveVideo, newTrack]);
            localStreamRef.current = updatedCamStream;

            const displayVideo =
              screenSharing && screenStreamRef.current
                ? screenStreamRef.current.getVideoTracks().filter((t) => t.readyState === 'live')
                : [];
            const activeStream =
              displayVideo.length > 0
                ? new MediaStream([...displayVideo, newTrack])
                : updatedCamStream;
            setLocalStream(activeStream);
            attachTrackToPeers(newTrack, activeStream);

            setAudioEnabled(true);
            setMediaNotice(null);
            syncCallMediaFlags(callId, true, videoEnabled, screenSharing);
            toast.success('Mikrofon diaktifkan', { id: 'wa-media-status' });
          })
          .catch((err) => {
            const msg = formatMediaErrorNotice(err, 'mikrofon');
            setMediaNotice(msg);
            toast.error(msg, { id: 'wa-media-error' });
          });
        return;
      }

      liveAudioTracks.forEach((t) => {
        t.enabled = next;
      });
      screenStreamRef.current?.getAudioTracks().forEach((t) => {
        t.enabled = next;
      });
      setAudioEnabled(next);
      syncCallMediaFlags(callId, next, videoEnabled, screenSharing);
    },
    [audioEnabled, videoEnabled, screenSharing, syncCallMediaFlags, attachTrackToPeers, formatMediaErrorNotice],
  );

  const toggleVideo = useCallback(
    (callId: string) => {
      const next = !videoEnabled;
      const liveVideoTracks =
        localStreamRef.current?.getVideoTracks().filter((t) => t.readyState === 'live') || [];

      if (next && liveVideoTracks.length === 0) {
        if (!navigator.mediaDevices?.getUserMedia) {
          const msg = 'Peramban tidak mendukung akses kamera.';
          setMediaNotice(msg);
          toast.error(msg);
          return;
        }
        void navigator.mediaDevices
          .getUserMedia({ video: true })
          .then((videoStream) => {
            const newTrack = videoStream.getVideoTracks()[0];
            if (!newTrack) return;
            const liveAudio =
              localStreamRef.current?.getAudioTracks().filter((t) => t.readyState === 'live') || [];
            const updatedCamStream = new MediaStream([...liveAudio, newTrack]);
            localStreamRef.current = updatedCamStream;

            if (!screenSharing) {
              setLocalStream(updatedCamStream);
              attachTrackToPeers(newTrack, updatedCamStream);
            }

            setVideoEnabled(true);
            setMediaNotice(null);
            syncCallMediaFlags(callId, audioEnabled, true, screenSharing);
            toast.success('Kamera dinyalakan', { id: 'wa-media-status' });
          })
          .catch((err) => {
            const msg = formatMediaErrorNotice(err, 'kamera');
            setMediaNotice(msg);
            toast.error(msg, { id: 'wa-media-error' });
          });
        return;
      }

      liveVideoTracks.forEach((t) => {
        t.enabled = next;
      });
      if (!screenSharing && localStreamRef.current) {
        const refreshed = new MediaStream(localStreamRef.current.getTracks());
        localStreamRef.current = refreshed;
        setLocalStream(refreshed);
      }
      setVideoEnabled(next);
      syncCallMediaFlags(callId, audioEnabled, next, screenSharing);
    },
    [audioEnabled, videoEnabled, screenSharing, syncCallMediaFlags, attachTrackToPeers, formatMediaErrorNotice],
  );

  const restoreCameraAfterScreenShare = useCallback(
    (callId: string) => {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setScreenSharing(false);

      const camStream = localStreamRef.current;
      const refreshedCam = camStream ? new MediaStream(camStream.getTracks()) : null;
      localStreamRef.current = refreshedCam;
      setLocalStream(refreshedCam);

      const camVideoTrack = refreshedCam?.getVideoTracks().find((t) => t.readyState === 'live') || null;
      for (const pc of peerConnectionsRef.current.values()) {
        const videoSender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (videoSender) {
          void videoSender.replaceTrack(camVideoTrack).catch(() => {});
        }
      }
      syncCallMediaFlags(callId, audioEnabled, videoEnabled, false);
    },
    [audioEnabled, videoEnabled, syncCallMediaFlags],
  );

  const toggleScreenShare = useCallback(
    (callId: string) => {
      if (screenSharing) {
        restoreCameraAfterScreenShare(callId);
        return;
      }

      if (!navigator.mediaDevices?.getDisplayMedia) {
        const msg = 'Berbagi layar tidak didukung di perangkat atau peramban ini.';
        setMediaNotice(msg);
        toast.error(msg);
        return;
      }

      navigator.mediaDevices
        .getDisplayMedia({ video: true, audio: true })
        .catch(() => navigator.mediaDevices.getDisplayMedia({ video: true }))
        .then((displayStream) => {
          screenStreamRef.current = displayStream;
          const displayVideoTrack = displayStream.getVideoTracks()[0];
          const liveAudioTracks =
            localStreamRef.current?.getAudioTracks().filter((t) => t.readyState === 'live') ||
            displayStream.getAudioTracks().filter((t) => t.readyState === 'live');
          const combinedStream = new MediaStream([
            ...liveAudioTracks,
            ...(displayVideoTrack ? [displayVideoTrack] : []),
          ]);

          setLocalStream(combinedStream);
          setScreenSharing(true);
          setMediaNotice(null);

          if (displayVideoTrack) {
            attachTrackToPeers(displayVideoTrack, combinedStream);
            displayVideoTrack.onended = () => {
              restoreCameraAfterScreenShare(callId);
            };
          }

          syncCallMediaFlags(callId, audioEnabled, videoEnabled, true);
          toast.success('Berbagi layar aktif', { id: 'wa-media-status' });
        })
        .catch((err) => {
          const msg = formatMediaErrorNotice(err, 'berbagi layar');
          setMediaNotice(msg);
          toast.error(msg, { id: 'wa-media-error' });
        });
    },
    [
      screenSharing,
      audioEnabled,
      videoEnabled,
      restoreCameraAfterScreenShare,
      attachTrackToPeers,
      syncCallMediaFlags,
      formatMediaErrorNotice,
    ],
  );

  const toggleDeafen = useCallback(
    (callId: string) => {
      setDeafened((prev) => {
        const next = !prev;
        if (next && audioEnabled) {
          const liveAudioTracks =
            localStreamRef.current?.getAudioTracks().filter((t) => t.readyState === 'live') || [];
          liveAudioTracks.forEach((t) => {
            t.enabled = false;
          });
          setAudioEnabled(false);
          syncCallMediaFlags(callId, false, videoEnabled, screenSharing);
        }
        return next;
      });
    },
    [audioEnabled, videoEnabled, screenSharing, syncCallMediaFlags],
  );

  const retryConnection = useCallback(() => {
    setIsLoading(true);
    setConnectionError(null);
    setRetryNonce((n) => n + 1);
  }, []);

  const value = useMemo<WhatsAppContextValue>(
    () => ({
      me: myProfile,
      isAdmin,
      isLoading,
      isConnected,
      connectionError,
      channels,
      users,
      activeChannelCid,
      activeChannel,
      sidebarCollapsed,
      setSidebarCollapsed,
      messagesByChannel,
      activeThreadParent,
      replyingTo,
      typingUsersByChannel,
      calls,
      localStream,
      remoteStreams,
      audioEnabled,
      videoEnabled,
      screenSharing,
      deafened,
      mediaNotice,
      openChannel,
      openThread,
      setReplyingTo,
      sendMessage,
      notifyTyping,
      createChannel,
      updateMyAvatar,
      updateMyUsername,
      updateChannelAvatar,
      searchUsersRealtime,
      startCall,
      joinCall,
      leaveCall,
      toggleAudio,
      toggleVideo,
      toggleScreenShare,
      toggleDeafen,
      retryConnection,
    }),
    [
      myProfile,
      isAdmin,
      isLoading,
      isConnected,
      connectionError,
      channels,
      users,
      activeChannelCid,
      activeChannel,
      sidebarCollapsed,
      messagesByChannel,
      activeThreadParent,
      replyingTo,
      typingUsersByChannel,
      calls,
      localStream,
      remoteStreams,
      audioEnabled,
      videoEnabled,
      screenSharing,
      deafened,
      mediaNotice,
      openChannel,
      openThread,
      sendMessage,
      notifyTyping,
      createChannel,
      updateMyAvatar,
      updateMyUsername,
      updateChannelAvatar,
      searchUsersRealtime,
      startCall,
      joinCall,
      leaveCall,
      toggleAudio,
      toggleVideo,
      toggleScreenShare,
      toggleDeafen,
      retryConnection,
    ],
  );

  return <WhatsAppContext.Provider value={value}>{children}</WhatsAppContext.Provider>;
};

export function useWhatsApp() {
  const ctx = useContext(WhatsAppContext);
  if (!ctx) throw new Error('useWhatsApp must be used inside WhatsAppProvider');
  return ctx;
}
