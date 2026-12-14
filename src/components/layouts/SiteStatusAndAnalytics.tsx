import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Megaphone, Wrench, X } from 'lucide-react';
import { useAuthStore } from '@/src/store/layoutStore';
import { useSiteStatusStore } from '@/src/store/siteStatusStore';
import { sanitizePlainText } from '@/src/utils/sanitize';
import {
  COOKIE_CONSENT_EVENT,
  collectDeviceTelemetry,
  getCookieConsent,
  type CookieConsentChoice,
} from '@/src/utils/consentAndDevice';

const VISITOR_SESSION_KEY = 'zonastream_visitor_sid_v1';
const CS_SESSION_STORAGE_KEY = 'zonastream_cs_session_id_v1';

function getOrCreateVisitorSessionId(): string {
  if (typeof window === 'undefined') return 'VS-000001';
  try {
    const existing = window.sessionStorage.getItem(VISITOR_SESSION_KEY);
    if (existing && /^VS-[A-Z0-9]{6,14}$/.test(existing)) {
      return existing;
    }
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const rand = new Uint8Array(8);
    let suffix = '';
    if (window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(rand);
      for (let i = 0; i < 8; i++) suffix += chars[rand[i] % chars.length];
    } else {
      for (let i = 0; i < 8; i++) suffix += chars[Math.floor(Math.random() * chars.length)];
    }
    const sid = `VS-${suffix}`;
    window.sessionStorage.setItem(VISITOR_SESSION_KEY, sid);
    return sid;
  } catch {
    return `VS-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
  }
}

function getLinkedCsSessionId(): string {
  if (typeof window === 'undefined') return '';
  try {
    const existing = window.localStorage.getItem(CS_SESSION_STORAGE_KEY);
    if (existing && /^ZS-[A-Z0-9]{4,12}$/.test(existing)) {
      return existing;
    }
    return '';
  } catch {
    return '';
  }
}

function deriveReadablePageLabel(pathname: string): string {
  const docTitle = typeof document !== 'undefined' ? document.title : '';
  const cleanedTitle = sanitizePlainText(
    docTitle.replace(/\s*[—|-]\s*ZonaSTREAM.*$/i, '').trim(),
    110,
  );
  if (cleanedTitle && cleanedTitle.toLowerCase() !== 'zonastream') {
    return cleanedTitle;
  }
  if (pathname === '/' || !pathname) return 'Beranda ZonaSTREAM';
  if (pathname.startsWith('/chat')) return 'Ruang Obrolan ZonaSTREAM';
  if (pathname.startsWith('/anime')) return 'Katalog Anime';
  if (pathname.startsWith('/donghua')) return 'Katalog Donghua';
  if (pathname.startsWith('/movies')) return 'Katalog Film';
  if (pathname.startsWith('/tv-shows')) return 'Katalog Serial TV';
  if (pathname.startsWith('/jadwal')) return 'Jadwal Tayang';
  if (pathname.startsWith('/daftar-saya')) return 'Daftar Saya';
  if (pathname.startsWith('/search')) return 'Pencarian Tayangan';
  return sanitizePlainText(pathname, 100);
}

/**
 * Mengirimkan sinyal heartbeat ringan setiap 15 detik secara diam-diam ke POST /api/analytics/ping
 * (detail perangkat & estimasi wilayah hanya dikirim apabila pengunjung memilih "Terima Semua"),
 * sekaligus menyinkronkan pengumuman & status CS real-time.
 */
export function useVisitorHeartbeat() {
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const setSiteStatus = useSiteStatusStore((s) => s.setSiteStatus);
  const sessionIdRef = useRef<string>(getOrCreateVisitorSessionId());
  const [consent, setConsent] = useState<CookieConsentChoice | null>(() => getCookieConsent());

  useEffect(() => {
    const onConsentChange = (e: Event) => {
      const detail = (e as CustomEvent<CookieConsentChoice>).detail;
      if (detail === 'all' || detail === 'essential') {
        setConsent(detail);
      }
    };
    window.addEventListener(COOKIE_CONSENT_EVENT, onConsentChange);
    return () => window.removeEventListener(COOKIE_CONSENT_EVENT, onConsentChange);
  }, []);

  useEffect(() => {
    let active = true;

    const syncSiteStatusOnly = async () => {
      try {
        const res = await fetch('/api/site/status', { cache: 'no-store' });
        if (!res.ok) return;
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('application/json')) return;
        const data = await res.json();
        if (active && data?.ok) {
          setSiteStatus({
            announcement: data.announcement,
            maintenanceMode: data.maintenanceMode,
            csStatus: data.csStatus,
            defaultServer: data.defaultServer,
            liveChatEnabled: data.liveChatEnabled,
            registrationOpen: data.registrationOpen,
            autoFallbackServer: data.autoFallbackServer,
          });
        }
      } catch {
        // Abaikan gangguan jaringan sementara
      }
    };

    const sendFullPing = async () => {
      try {
        const telemetry = collectDeviceTelemetry();
        const rawUserLabel = user
          ? user.name && user.email
            ? `${user.name} (${user.email})`
            : user.name || user.email
          : 'Tamu';

        const res = await fetch('/api/analytics/ping', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            sessionId: sessionIdRef.current,
            csSessionId: getLinkedCsSessionId(),
            consent: 'all',
            pagePath: location.pathname.slice(0, 200),
            pageTitle: deriveReadablePageLabel(location.pathname),
            userType: user ? 'Member' : 'Tamu',
            userLabel: sanitizePlainText(rawUserLabel, 110) || 'Tamu',
            device: telemetry.device,
            os: telemetry.os,
            deviceModel: telemetry.deviceModel,
            browser: telemetry.browser,
            screen: telemetry.screen,
            timezone: telemetry.timezone,
          }),
        });
        if (!res.ok) return;
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('application/json')) return;
        const data = await res.json();
        if (active && data?.ok && data.site) {
          setSiteStatus({
            announcement: data.site.announcement,
            maintenanceMode: data.site.maintenanceMode,
            csStatus: data.site.csStatus,
            defaultServer: data.site.defaultServer,
            liveChatEnabled: data.site.liveChatEnabled,
            registrationOpen: data.site.registrationOpen,
            autoFallbackServer: data.site.autoFallbackServer,
          });
        }
      } catch {
        // Diam-diam abaikan gangguan jaringan sementara
      }
    };

    const runTick = () => {
      if (consent === 'all') {
        void sendFullPing();
      } else {
        void syncSiteStatusOnly();
      }
    };

    const initialTimer = window.setTimeout(runTick, 450);
    const interval = window.setInterval(runTick, 15_000);

    return () => {
      active = false;
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, [location.pathname, user, consent, setSiteStatus]);
}

/**
 * Bilah pengumuman tipis elegan di bagian paling atas web.
 * Hanya muncul jika Admin mengaktifkan mode pengumuman atau maintenance dari Bot Telegram.
 */
export function AdminAnnouncementBanner() {
  const announcement = useSiteStatusStore((s) => s.announcement);
  const maintenanceMode = useSiteStatusStore((s) => s.maintenanceMode);
  const dismissedAnnouncement = useSiteStatusStore((s) => s.dismissedAnnouncement);
  const dismissAnnouncement = useSiteStatusStore((s) => s.dismissAnnouncement);

  const showMaintenance = maintenanceMode;
  const showAnnouncement = Boolean(announcement) && announcement !== dismissedAnnouncement;

  if (!showMaintenance && !showAnnouncement) return null;

  const isMaintenanceOnly = showMaintenance && !showAnnouncement;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-x-0 top-0 z-[1050] flex h-9 w-full items-center justify-center border-b px-4 text-xs font-medium backdrop-blur-xl ${
        showMaintenance
          ? 'border-amber-500/30 bg-amber-950/90 text-amber-100'
          : 'border-white/12 bg-[#111119]/92 text-zinc-100'
      }`}
    >
      <div className="mx-auto flex w-full max-w-[1600px] items-center justify-center gap-2.5 pr-6">
        {showMaintenance ? (
          <Wrench className="h-3.5 w-3.5 shrink-0 text-amber-300" />
        ) : (
          <Megaphone className="h-3.5 w-3.5 shrink-0 text-[#F97316]" />
        )}
        <p className="truncate">
          {showMaintenance ? (
            <>
              <span className="font-bold text-amber-200">Mode Pemeliharaan:</span>{' '}
              {showAnnouncement
                ? announcement
                : 'Sebagian layanan sedang dalam pemeliharaan singkat. Terima kasih atas kesabaran Anda.'}
            </>
          ) : (
            announcement
          )}
        </p>
      </div>

      {!isMaintenanceOnly && !showMaintenance ? (
        <button
          type="button"
          onClick={() => dismissAnnouncement(announcement)}
          aria-label="Tutup pengumuman"
          className="absolute right-3 flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-zinc-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
}
