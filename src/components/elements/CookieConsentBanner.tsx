import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Cookie, ShieldCheck, X } from 'lucide-react';
import {
  COOKIE_CONSENT_EVENT,
  getCookieConsent,
  setCookieConsent,
  type CookieConsentChoice,
} from '@/src/utils/consentAndDevice';

export function CookieConsentBanner() {
  const location = useLocation();
  const isWatchPage = location.pathname.includes('/watch');
  const [consent, setConsent] = useState<CookieConsentChoice | null>(() => getCookieConsent());
  const [privacyOpen, setPrivacyOpen] = useState(false);

  useEffect(() => {
    const onChanged = (e: Event) => {
      const detail = (e as CustomEvent<CookieConsentChoice>).detail;
      if (detail === 'all' || detail === 'essential') {
        setConsent(detail);
      }
    };
    window.addEventListener(COOKIE_CONSENT_EVENT, onChanged);
    return () => window.removeEventListener(COOKIE_CONSENT_EVENT, onChanged);
  }, []);

  const handleAcceptAll = () => {
    setCookieConsent('all');
    setConsent('all');
  };

  const handleEssentialOnly = () => {
    setCookieConsent('essential');
    setConsent('essential');
  };

  return (
    <>
      <AnimatePresence>
        {consent === null ? (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            role="region"
            aria-label="Preferensi Cookie dan Privasi"
            className={`fixed inset-x-3 z-[4050] mx-auto max-w-4xl sm:bottom-4 sm:left-5 sm:right-24 sm:mx-0 ${
              isWatchPage
                ? 'bottom-[calc(1rem+env(safe-area-inset-bottom))]'
                : 'bottom-[calc(4.65rem+env(safe-area-inset-bottom))]'
            }`}
          >
            <div className="flex flex-col gap-3 rounded-2xl border border-white/12 bg-[#0B0B11]/88 px-4 py-3 text-xs text-zinc-200 shadow-[0_18px_60px_rgba(0,0,0,0.75)] backdrop-blur-2xl sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5">
              <div className="flex items-start gap-2.5 sm:items-center">
                <Cookie
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316] sm:mt-0"
                />
                <p className="leading-relaxed text-zinc-300">
                  Kami menggunakan cookie dan informasi perangkat dasar untuk menyesuaikan kualitas
                  pemutaran video, menjaga keamanan sesi, serta mempermudah layanan bantuan. Lihat{' '}
                  <button
                    type="button"
                    onClick={() => setPrivacyOpen(true)}
                    className="cursor-pointer font-semibold text-white underline decoration-white/40 underline-offset-2 transition hover:text-[#F97316] hover:decoration-[#F97316]"
                  >
                    Kebijakan Privasi
                  </button>{' '}
                  kami.
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleEssentialOnly}
                  className="h-9 cursor-pointer rounded-lg border border-white/12 bg-white/[0.04] px-3 text-[11px] font-medium text-zinc-300 transition hover:bg-white/[0.1] hover:text-white"
                >
                  Hanya yang Diperlukan
                </button>
                <button
                  type="button"
                  onClick={handleAcceptAll}
                  className="h-9 cursor-pointer rounded-lg bg-white px-3.5 text-[11px] font-bold text-black shadow-sm transition hover:bg-zinc-200"
                >
                  Terima Semua
                </button>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Modal Ringkas Kebijakan Privasi */}
      <AnimatePresence>
        {privacyOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[5000] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={() => setPrivacyOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2 }}
              role="dialog"
              aria-modal="true"
              aria-label="Kebijakan Privasi ZonaSTREAM"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md overflow-hidden rounded-2xl border border-white/12 bg-[#0D0D14] text-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#F97316]" />
                  <h3 className="text-sm font-bold">Kebijakan Privasi ZonaSTREAM</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPrivacyOpen(false)}
                  aria-label="Tutup kebijakan privasi"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3 px-5 py-4 text-xs leading-relaxed text-zinc-300">
                <p>
                  <strong className="text-white">1. Cookie Esensial:</strong> Diperlukan agar login
                  akun, riwayat tontonan, daftar simpanan, dan pemutar video berjalan dengan aman.
                </p>
                <p>
                  <strong className="text-white">2. Info Perangkat &amp; Estimasi Wilayah:</strong>{' '}
                  Jika Anda memilih <em>Terima Semua</em>, sistem mencatat tipe perangkat, sistem
                  operasi, browser, resolusi layar, zona waktu, serta estimasi wilayah jaringan
                  untuk membantu optimasi server dan percepatan bantuan layanan pelanggan.
                </p>
                <p>
                  <strong className="text-white">3. Kendali Penuh Pengguna:</strong> Anda dapat
                  memilih <em>Hanya yang Diperlukan</em> kapan saja sehingga pelacakan perangkat
                  tambahan tidak dikirimkan ke server.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-white/10 bg-white/[0.02] px-5 py-3">
                <button
                  type="button"
                  onClick={() => {
                    handleEssentialOnly();
                    setPrivacyOpen(false);
                  }}
                  className="h-8 cursor-pointer rounded-lg border border-white/12 bg-white/[0.05] px-3 text-xs font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white"
                >
                  Hanya yang Diperlukan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleAcceptAll();
                    setPrivacyOpen(false);
                  }}
                  className="h-8 cursor-pointer rounded-lg bg-white px-4 text-xs font-bold text-black transition hover:bg-zinc-200"
                >
                  Terima Semua
                </button>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}

export default CookieConsentBanner;
