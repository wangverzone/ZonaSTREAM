import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Send, X } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/src/components/ui/nextui';
import { useAuthStore } from '@/src/store/layoutStore';
import { useSiteStatusStore } from '@/src/store/siteStatusStore';
import { sanitizePlainText } from '@/src/utils/sanitize';
import { collectDeviceTelemetry, getCookieConsent } from '@/src/utils/consentAndDevice';

export const OPEN_LIVE_CHAT_EVENT = 'zonastream:open-live-chat';
const SESSION_STORAGE_KEY = 'zonastream_cs_session_id_v1';
const MESSAGES_STORAGE_KEY = 'zonastream_cs_messages_v1';
const TELEGRAM_OFFICIAL_URL = 'https://t.me/Verzone_OFFICIAL';

export const CS_CATEGORIES = [
  'Video Rusak / Error',
  'Request Film & Anime',
  'Kendala Akun',
  'Pertanyaan Umum',
] as const;

type CsCategory = (typeof CS_CATEGORIES)[number];

interface CsMessage {
  id: string;
  sender: 'user' | 'admin' | 'system';
  senderName?: string;
  category?: string;
  text: string;
  createdAt: string;
}

export function TelegramLogoIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <circle cx="12" cy="12" r="12" fill="#229ED9" />
      <path
        d="M17.47 7.12c.24-.97-.36-1.35-.98-1.12L5.59 10.19c-.74.29-.73.71-.13.9l2.79.87 6.47-4.08c.31-.19.59-.08.35.12l-5.24 4.73-.2 2.9c.29 0 .42-.13.58-.29l1.39-1.35 2.89 2.13c.53.29.91.14 1.04-.49l1.94-8.51z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return 'ZS-0001';
  try {
    const existing = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && /^ZS-[A-Z0-9]{4,12}$/.test(existing)) {
      return existing;
    }
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let suffix = '';
    const rand = new Uint8Array(6);
    if (window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(rand);
      for (let i = 0; i < 6; i++) suffix += chars[rand[i] % chars.length];
    } else {
      for (let i = 0; i < 6; i++) suffix += chars[Math.floor(Math.random() * chars.length)];
    }
    const generated = `ZS-${suffix}`;
    window.localStorage.setItem(SESSION_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `ZS-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  }
}

function loadCachedMessages(): CsMessage[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(MESSAGES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCachedMessages(messages: CsMessage[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify(messages.slice(-100)));
  } catch {
    // abaikan jika penyimpanan lokal penuh
  }
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function LiveChatWidget() {
  const user = useAuthStore((s) => s.user);
  const csStatus = useSiteStatusStore((s) => s.csStatus);
  const liveChatEnabled = useSiteStatusStore((s) => s.liveChatEnabled);
  const [open, setOpen] = useState(false);
  const [sessionId] = useState<string>(() => getOrCreateSessionId());
  const [category, setCategory] = useState<CsCategory>('Video Rusak / Error');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<'open' | 'checking' | 'resolved'>('open');
  const [messages, setMessages] = useState<CsMessage[]>(() => loadCachedMessages());
  const [unreadCount, setUnreadCount] = useState(0);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const seenAdminCountRef = useRef<number>(
    messages.filter((m) => m.sender === 'admin').length,
  );
  const openRef = useRef(open);
  openRef.current = open;

  useEffect(() => {
    const onOpenEvent = () => {
      if (liveChatEnabled) {
        setOpen(true);
      } else {
        toast.info('Layanan Live Chat sedang dinonaktifkan sementara oleh Admin.');
      }
    };
    window.addEventListener(OPEN_LIVE_CHAT_EVENT, onOpenEvent);
    return () => window.removeEventListener(OPEN_LIVE_CHAT_EVENT, onOpenEvent);
  }, [liveChatEnabled]);

  useEffect(() => {
    if (!liveChatEnabled && open) {
      setOpen(false);
    }
  }, [liveChatEnabled, open]);

  useEffect(() => {
    if (open) {
      setUnreadCount(0);
      seenAdminCountRef.current = messages.filter((m) => m.sender === 'admin').length;
    }
  }, [open, messages]);

  useEffect(() => {
    if (open) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, messages.length]);

  // Polling otomatis setiap 2 detik ke /api/cs/messages/:sessionId
  useEffect(() => {
    const shouldPoll = liveChatEnabled && (open || messages.length > 0);
    if (!shouldPoll) return;

    let active = true;

    const pollMessages = async () => {
      try {
        const res = await fetch(`/api/cs/messages/${encodeURIComponent(sessionId)}`, {
          cache: 'no-store',
        });
        if (!res.ok) return;
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('application/json')) return;
        const data = await res.json();
        if (!active || !data?.ok || !Array.isArray(data.messages)) return;

        if (data.status === 'checking' || data.status === 'resolved' || data.status === 'open') {
          setStatus(data.status);
        }

        if (data.messages.length > 0) {
          const serverMsgs = data.messages as CsMessage[];
          const adminCount = serverMsgs.filter((m) => m.sender === 'admin').length;
          if (!openRef.current && adminCount > seenAdminCountRef.current) {
            setUnreadCount((prev) => prev + (adminCount - seenAdminCountRef.current));
          }
          if (openRef.current) {
            seenAdminCountRef.current = adminCount;
          }
          setMessages(serverMsgs);
          saveCachedMessages(serverMsgs);
        }
      } catch {
        // Diam-diam abaikan gangguan jaringan sementara saat polling
      }
    };

    void pollMessages();
    const interval = window.setInterval(() => {
      void pollMessages();
    }, 2000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [open, sessionId, messages.length, liveChatEnabled]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveChatEnabled) return;
    const sanitizedText = sanitizePlainText(input, 1000);
    if (!sanitizedText || sending) return;

    const rawLabel = user
      ? user.name && user.email
        ? `${user.name} (${user.email})`
        : user.email || user.name
      : 'Tamu ZonaSTREAM';
    const safeUserLabel = sanitizePlainText(rawLabel, 120) || 'Tamu ZonaSTREAM';

    const optimisticMsg: CsMessage = {
      id: `local-${Date.now()}`,
      sender: 'user',
      senderName: safeUserLabel,
      category,
      text: sanitizedText,
      createdAt: new Date().toISOString(),
    };

    setInput('');
    setSending(true);
    setMessages((prev) => {
      const next = [...prev, optimisticMsg];
      saveCachedMessages(next);
      return next;
    });

    try {
      const consentChoice = getCookieConsent();
      const deviceInfo = consentChoice === 'all' ? collectDeviceTelemetry() : null;

      const res = await fetch('/api/cs/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          category,
          message: sanitizedText,
          userLabel: safeUserLabel,
          pageUrl: window.location.href,
          consent: consentChoice || 'essential',
          deviceInfo,
        }),
      });

      const ct = res.headers.get('content-type') || '';
      if (!res.ok || !ct.includes('application/json')) {
        throw new Error('UNAVAILABLE');
      }

      const data = await res.json();
      if (!data?.ok) {
        toast.error(data?.error || 'Pesan gagal dikirim. Silakan coba lagi.');
        return;
      }

      if (Array.isArray(data.messages)) {
        setMessages(data.messages);
        saveCachedMessages(data.messages);
      }
      if (data.status) setStatus(data.status);
    } catch {
      setMessages((prev) => {
        const alreadyNotified = prev.some(
          (m) => m.sender === 'system' && m.text.includes('ikon Telegram di bawah'),
        );
        if (alreadyNotified) return prev;
        const notice: CsMessage = {
          id: `sys-preview-${Date.now()}`,
          sender: 'system',
          text: 'Pesan Anda telah dicatat dan siap diteruskan saat layanan utama terhubung. Anda juga dapat langsung menghubungi Admin melalui ikon Telegram di bawah.',
          createdAt: new Date().toISOString(),
        };
        const next = [...prev, notice];
        saveCachedMessages(next);
        return next;
      });
    } finally {
      setSending(false);
    }
  };

  const location = useLocation();
  const isWatchPage = location.pathname.includes('/watch');

  if (!liveChatEnabled) {
    return null;
  }

  return (
    <div
      className={`fixed right-4 z-[4100] flex flex-col items-end sm:bottom-6 sm:right-6 ${
        isWatchPage
          ? 'bottom-[calc(1rem+env(safe-area-inset-bottom))]'
          : 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))]'
      }`}
    >
      {/* Jendela Pop-up Live Chat CS Modern */}
      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-label="Live Chat Layanan Pelanggan ZonaSTREAM"
            className="mb-3 flex h-[500px] max-h-[calc(100dvh-132px)] w-[min(calc(100vw-24px),370px)] flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0B0B11]/96 text-white shadow-[0_24px_80px_rgba(0,0,0,0.88)] backdrop-blur-2xl"
          >
            {/* Header Jendela Chat */}
            <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#101018]/90 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <TelegramLogoIcon className="h-8 w-8 shrink-0" />
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-bold text-white">Layanan Pelanggan</h2>
                  <p
                    className={`text-[11px] font-medium ${
                      csStatus === 'busy' ? 'text-amber-400' : 'text-emerald-400'
                    }`}
                  >
                    {csStatus === 'busy'
                      ? 'Admin Sedang Sibuk · Mohon Menunggu'
                      : 'Admin Online · Siap Membantu'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup jendela obrolan"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-zinc-300 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Dropdown Topik Ringkas */}
            <div className="border-b border-white/[0.08] bg-white/[0.02] px-3.5 py-2.5">
              <label htmlFor="cs-topic-select" className="sr-only">
                Pilih topik laporan
              </label>
              <div className="relative">
                <select
                  id="cs-topic-select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CsCategory)}
                  className="h-9 w-full cursor-pointer appearance-none rounded-xl border border-white/12 bg-[#14141D] pl-3 pr-9 text-xs font-medium text-zinc-100 outline-none transition focus:border-[#229ED9]/75"
                >
                  {CS_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat} className="bg-[#111118] text-white">
                      Topik: {cat}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                />
              </div>
            </div>

            {/* Area Percakapan Real-Time */}
            <div className="flex-1 space-y-3 overflow-y-auto px-3.5 py-3.5">
              <div className="flex flex-col items-start gap-1">
                <span className="text-[10px] font-semibold text-sky-400">
                  Admin ZonaSTREAM
                </span>
                <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-white/10 bg-white/[0.06] px-3.5 py-2.5 text-xs leading-relaxed text-zinc-200">
                  Halo! Pilih topik di atas lalu tulis kendala atau permintaan film & anime Anda.
                  Admin kami akan membalas langsung di jendela ini.
                </div>
              </div>

              {messages.map((msg) => {
                if (msg.sender === 'system') {
                  return (
                    <div key={msg.id} className="flex justify-center">
                      <div className="max-w-[92%] rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-center text-[11px] leading-relaxed text-zinc-300">
                        {msg.text}
                      </div>
                    </div>
                  );
                }

                const isUser = msg.sender === 'user';
                return (
                  <div
                    key={msg.id}
                    className={cn('flex flex-col gap-1', isUser ? 'items-end' : 'items-start')}
                  >
                    <div className="flex items-center gap-1.5 text-[10px]">
                      <span
                        className={cn(
                          'font-semibold',
                          isUser ? 'text-zinc-400' : 'text-sky-400',
                        )}
                      >
                        {isUser ? 'Anda' : 'Admin ZonaSTREAM'}
                      </span>
                      {msg.createdAt ? (
                        <>
                          <span className="text-zinc-600">·</span>
                          <span className="tabular-nums text-zinc-500">
                            {formatTime(msg.createdAt)}
                          </span>
                        </>
                      ) : null}
                    </div>
                    <div
                      className={cn(
                        'max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed',
                        isUser
                          ? 'rounded-tr-sm bg-white text-black font-medium shadow-md'
                          : 'rounded-tl-sm border border-[#229ED9]/35 bg-[#229ED9]/15 text-white',
                      )}
                    >
                      {msg.text}
                    </div>
                  </div>
                );
              })}

              {status === 'checking' ? (
                <div className="text-center text-[11px] font-medium text-amber-300">
                  Status: Sedang diperiksa oleh Admin
                </div>
              ) : status === 'resolved' ? (
                <div className="text-center text-[11px] font-medium text-emerald-400">
                  Status: Selesai ditangani
                </div>
              ) : null}

              <div ref={listEndRef} />
            </div>

            {/* Form Kirim Pesan */}
            <form
              onSubmit={handleSend}
              className="flex items-center gap-2 border-t border-white/10 bg-[#08080D]/95 px-3 py-2.5"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={1000}
                placeholder="Tulis pesan untuk Admin..."
                aria-label="Tulis pesan layanan pelanggan"
                className="h-10 flex-1 rounded-xl border border-white/12 bg-white/[0.05] px-3.5 text-xs text-white placeholder-zinc-500 outline-none transition focus:border-[#229ED9]/75"
              />
              <button
                type="submit"
                disabled={sending || !sanitizePlainText(input, 1000)}
                aria-label="Kirim pesan"
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#229ED9] text-white shadow-lg shadow-[#229ED9]/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>

            {/* Pintasan Langsung ke Telegram (Hanya Logo Telegram Bersih) */}
            <div className="flex items-center justify-center border-t border-white/[0.08] bg-[#07070B] px-3.5 py-2">
              <a
                href={TELEGRAM_OFFICIAL_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Lanjut di Telegram"
                title="Lanjut di Telegram"
                className="flex h-8 w-8 items-center justify-center rounded-full transition hover:scale-110 hover:bg-white/[0.08]"
              >
                <TelegramLogoIcon className="h-6 w-6 shrink-0" />
              </a>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Tombol Melayang Minimalis: Ikon Bulat Bersih Tanpa Teks Panjang */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? 'Tutup Live Chat CS' : 'Buka Live Chat CS'}
        title="Layanan Pelanggan"
        className="group relative flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-[#229ED9]/50 bg-[#0D111A]/95 shadow-[0_12px_32px_rgba(0,0,0,0.65)] backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:border-[#229ED9] hover:shadow-[0_14px_38px_rgba(34,158,217,0.45)]"
      >
        {open ? (
          <X className="h-5 w-5 text-white" />
        ) : (
          <TelegramLogoIcon className="h-9 w-9 transition-transform duration-200 group-hover:scale-105" />
        )}

        {!open && unreadCount > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#E11D48] px-1 text-[10px] font-bold text-white shadow-md tabular-nums">
            {unreadCount}
          </span>
        ) : null}
      </button>
    </div>
  );
}

export default LiveChatWidget;
