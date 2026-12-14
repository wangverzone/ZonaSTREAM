import { Link, useLocation } from 'react-router-dom';
import { ExternalLink, MessageCircle } from 'lucide-react';
import {
  OPEN_LIVE_CHAT_EVENT,
  TelegramLogoIcon,
} from '@/src/components/elements/LiveChatWidget';

const TELEGRAM_OFFICIAL_URL = 'https://t.me/Verzone_OFFICIAL';

export function Footer() {
  const { pathname } = useLocation();

  // Sembunyikan footer di halaman autentikasi & feed vertikal penuh
  if (
    pathname.startsWith('/sign-in') ||
    pathname.startsWith('/sign-up') ||
    pathname.startsWith('/shorts')
  ) {
    return null;
  }

  return (
    <footer className="mt-16 w-full border-t border-white/[0.08] bg-[#07070B]/95 text-zinc-400">
      <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-8 px-4 py-10 sm:px-8 xl:px-12">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-start">
          {/* Brand & Deskripsi Komersial */}
          <div className="max-w-md space-y-2.5">
            <Link
              to="/"
              className="inline-block font-display text-2xl font-extrabold tracking-tight text-white"
            >
              Zona
              <span className="bg-gradient-to-r from-[#E11D48] to-[#F97316] bg-clip-text text-transparent">
                STREAM
              </span>
            </Link>
            <p className="text-xs leading-relaxed text-zinc-400 sm:text-sm">
              Platform streaming bioskop pribadi untuk menikmati Film terbaru, Serial TV unggulan,
              Anime, dan Donghua dalam kualitas HD dengan pilihan server cepat setiap hari.
            </p>
          </div>

          {/* Tautan Navigasi Cepat */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold tracking-wide text-white">Katalog</h3>
              <ul className="space-y-2 text-xs">
                <li>
                  <Link to="/movies" className="transition hover:text-white">
                    Film Bioskop
                  </Link>
                </li>
                <li>
                  <Link to="/tv-shows" className="transition hover:text-white">
                    Serial TV
                  </Link>
                </li>
                <li>
                  <Link to="/anime" className="transition hover:text-white">
                    Anime
                  </Link>
                </li>
                <li>
                  <Link to="/donghua" className="transition hover:text-white">
                    Donghua
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-xs font-bold tracking-wide text-white">Jelajahi</h3>
              <ul className="space-y-2 text-xs">
                <li>
                  <Link to="/daftar-saya" className="transition hover:text-white">
                    Daftar Saya
                  </Link>
                </li>
                <li>
                  <Link to="/jadwal" className="transition hover:text-white">
                    Jadwal Tayang
                  </Link>
                </li>
                <li>
                  <Link to="/shorts" className="transition hover:text-white">
                    Trailer Singkat
                  </Link>
                </li>
                <li>
                  <Link to="/watch-history" className="transition hover:text-white">
                    Riwayat Tontonan
                  </Link>
                </li>
              </ul>
            </div>

            <div className="col-span-2 space-y-2.5 sm:col-span-1">
              <h3 className="text-xs font-bold tracking-wide text-white">Bantuan & Layanan CS</h3>
              <div className="flex flex-col gap-2">
                <a
                  href={TELEGRAM_OFFICIAL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#229ED9]/35 bg-[#229ED9]/10 px-3.5 py-2 text-xs font-semibold text-sky-200 transition hover:border-[#229ED9]/75 hover:bg-[#229ED9]/20 hover:text-white"
                >
                  <TelegramLogoIcon className="h-4 w-4 shrink-0" />
                  <span className="truncate">Layanan Telegram</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-80" />
                </a>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent(OPEN_LIVE_CHAT_EVENT))}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-zinc-200 transition hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
                >
                  <MessageCircle className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span>Buka Live Chat di Web</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-6 text-xs text-zinc-500">
          <p>© {new Date().getFullYear()} ZonaSTREAM. Hak cipta dilindungi.</p>
          <p>4K Ultra HD · Sub Indo · Pembaruan Episode Harian</p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
