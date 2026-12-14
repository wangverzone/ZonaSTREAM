import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  RefreshCw,
  Server,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  Tv,
  Sparkles,
  CheckCircle2,
  Film,
  Maximize2,
  Minimize2,
  Moon,
  Sun,
  Share2,
  Flag,
  Star,
  ExternalLink,
} from 'lucide-react';
import { Button, cn } from '@/src/components/ui/nextui';
import { AspectRatio } from '@/src/components/elements/Primitives';
import { ReportIssueModal } from '@/src/components/elements/ReportIssueModal';
import { SHORTCUT_EVENTS } from '@/src/hooks/useGlobalShortcuts';
import { useEpisodeRatingsStore } from '@/src/store/episodeRatingsStore';
import {
  STREAM_SERVERS,
  buildEmbedUrl,
  type StreamServerId,
} from '@/src/services/tmdb';

interface MultiServerPlayerProps {
  tmdbId: string | number;
  mediaType: 'movie' | 'tv' | 'anime' | 'donghua';
  title: string;
  subtitle?: string;
  backdropUrl?: string;
  trailerKey?: string;
  season?: number;
  episode?: number;
  initialServer?: string | null;
  prevEpisodeUrl?: string;
  nextEpisodeUrl?: string;
  onServerChange?: (server: StreamServerId) => void;
}

function normalizeServer(raw?: string | null): StreamServerId {
  if (raw === 'server1' || raw === 'server2' || raw === 'server3') {
    return raw;
  }
  return 'server1';
}

export const MultiServerPlayer = ({
  tmdbId,
  mediaType,
  title,
  subtitle,
  backdropUrl,
  trailerKey,
  season = 1,
  episode = 1,
  initialServer,
  prevEpisodeUrl,
  nextEpisodeUrl,
  onServerChange,
}: MultiServerPlayerProps) => {
  const navigate = useNavigate();
  const [activeServer, setActiveServer] = useState<StreamServerId>(normalizeServer(initialServer));
  const [playTrailer, setPlayTrailer] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [isLoadingFrame, setIsLoadingFrame] = useState(true);
  const [cinemaGlow, setCinemaGlow] = useState(true);
  const [theaterMode, setTheaterMode] = useState(false);
  const [lightsOff, setLightsOff] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [hoverRating, setHoverRating] = useState<number | null>(null);

  const ratings = useEpisodeRatingsStore((s) => s.ratings);
  const setRating = useEpisodeRatingsStore((s) => s.setRating);
  const clearRating = useEpisodeRatingsStore((s) => s.clearRating);
  const getRating = useEpisodeRatingsStore((s) => s.getRating);
  const getSeriesStats = useEpisodeRatingsStore((s) => s.getSeriesStats);

  void ratings;
  const userRating = getRating(mediaType, tmdbId, season, episode);
  const seriesStats = getSeriesStats(mediaType, tmdbId);

  useEffect(() => {
    setActiveServer(normalizeServer(initialServer));
  }, [initialServer]);

  useEffect(() => {
    setPlayTrailer(false);
  }, [tmdbId, season, episode]);

  useEffect(() => {
    setIsLoadingFrame(true);
    const safetyTimer = window.setTimeout(() => {
      setIsLoadingFrame(false);
    }, 2800);
    return () => window.clearTimeout(safetyTimer);
  }, [activeServer, playTrailer, tmdbId, season, episode, reloadNonce]);

  const handleFrameError = () => {
    const serverOrder: StreamServerId[] = ['server1', 'server2', 'server3'];
    const currentIdx = serverOrder.indexOf(activeServer);
    const nextServer = serverOrder[(currentIdx + 1) % serverOrder.length];
    if (nextServer && nextServer !== activeServer) {
      toast.info('Koneksi sedang tidak stabil, mencoba server cadangan...');
      setPlayTrailer(false);
      setActiveServer(nextServer);
      setReloadNonce((n) => n + 1);
      onServerChange?.(nextServer);
    }
  };

  // Dengarkan pintasan keyboard global (T, L, Shift+N, Shift+P, Esc)
  useEffect(() => {
    const onTheater = () => setTheaterMode((prev) => !prev);
    const onLights = () => setLightsOff((prev) => !prev);
    const onClose = () => {
      setLightsOff(false);
      setReportOpen(false);
    };
    const onNext = () => {
      if (nextEpisodeUrl) navigate(nextEpisodeUrl);
    };
    const onPrev = () => {
      if (prevEpisodeUrl) navigate(prevEpisodeUrl);
    };

    window.addEventListener(SHORTCUT_EVENTS.TOGGLE_THEATER, onTheater);
    window.addEventListener(SHORTCUT_EVENTS.TOGGLE_LIGHTS, onLights);
    window.addEventListener(SHORTCUT_EVENTS.CLOSE_OVERLAYS, onClose);
    window.addEventListener(SHORTCUT_EVENTS.NEXT_EPISODE, onNext);
    window.addEventListener(SHORTCUT_EVENTS.PREV_EPISODE, onPrev);
    return () => {
      window.removeEventListener(SHORTCUT_EVENTS.TOGGLE_THEATER, onTheater);
      window.removeEventListener(SHORTCUT_EVENTS.TOGGLE_LIGHTS, onLights);
      window.removeEventListener(SHORTCUT_EVENTS.CLOSE_OVERLAYS, onClose);
      window.removeEventListener(SHORTCUT_EVENTS.NEXT_EPISODE, onNext);
      window.removeEventListener(SHORTCUT_EVENTS.PREV_EPISODE, onPrev);
    };
  }, [navigate, nextEpisodeUrl, prevEpisodeUrl]);

  const embedUrl =
    playTrailer && trailerKey
      ? `https://www.youtube.com/embed/${encodeURIComponent(trailerKey)}?autoplay=1&rel=0`
      : buildEmbedUrl({
          server: activeServer,
          mediaType,
          tmdbId,
          season,
          episode,
        });

  const activeServerInfo = STREAM_SERVERS.find((s) => s.id === activeServer) || STREAM_SERVERS[0];

  const handleSelectServer = (srv: StreamServerId) => {
    setPlayTrailer(false);
    setActiveServer(srv);
    setReloadNonce((n) => n + 1);
    onServerChange?.(srv);
  };

  const handleShare = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href);
        toast.success('Tautan halaman tonton berhasil disalin.');
      }
    } catch {
      toast.info('Salin tautan dari bilah alamat browser Anda.');
    }
  };

  const handleRate = (score: number) => {
    if (userRating === score) {
      clearRating(mediaType, tmdbId, season, episode);
      toast.info('Penilaian Anda telah dihapus.');
    } else {
      setRating(mediaType, tmdbId, score, season, episode);
      toast.success(`Anda memberi nilai ${score}/10.`);
    }
  };

  const episodeLabel =
    mediaType === 'movie' ? undefined : `Musim ${season} · Episode ${episode}`;

  return (
    <>
      {/* Backdrop Lampu Redup */}
      {lightsOff ? (
        <div
          className="fixed inset-0 z-40 bg-black/92 backdrop-blur-[2px] transition-opacity duration-300"
          onClick={() => setLightsOff(false)}
          aria-label="Klik untuk menyalakan lampu kembali"
        />
      ) : null}

      {/* Latar Belakang Poster Buram Mewah (Full-Bleed Backdrop Blur Stage) */}
      <div className="relative w-full overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[560px] overflow-hidden"
        >
          {backdropUrl ? (
            <img
              src={backdropUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full scale-110 object-cover opacity-30 blur-2xl saturate-150"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-[#E11D48]/15 via-[#0B0B11] to-[#F97316]/12" />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-[#050507]/60 via-[#050507]/82 to-[#050507]" />
          <div className="absolute inset-0 backdrop-blur-xl" />
        </div>

        <section
          className={cn(
            'relative z-10 mx-auto flex w-full flex-col gap-5 pt-5 pb-2 transition-all duration-300',
            theaterMode ? 'max-w-none px-0 sm:px-3' : 'max-w-screen-2xl px-3 sm:px-6 xl:px-8',
          )}
        >
          {/* Header Judul, Kontrol Tampilan & Navigasi Episode */}
          <div
            className={cn(
              'relative z-10 flex flex-wrap items-center justify-between gap-3',
              theaterMode && 'px-3 sm:px-3',
            )}
          >
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="line-clamp-1 text-xl font-black tracking-tight text-white sm:text-2xl lg:text-[26px]">
                  {title}
                </h1>
                <span className="text-xs font-semibold text-rose-400">
                  {playTrailer ? 'Trailer Resmi' : activeServerInfo.label}
                </span>
              </div>
              {subtitle ? (
                <p className="line-clamp-1 text-xs font-medium text-zinc-300/75 sm:text-sm">
                  {subtitle}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCinemaGlow((prev) => !prev)}
                className={cn(
                  'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition-all duration-200',
                  cinemaGlow
                    ? 'border-[#F97316]/45 bg-gradient-to-r from-[#E11D48]/20 to-[#F97316]/20 text-[#FDE68A]'
                    : 'border-white/12 bg-white/[0.05] text-white/70 hover:border-white/25 hover:text-white',
                )}
                aria-pressed={cinemaGlow}
              >
                <Sparkles
                  className={cn('h-3.5 w-3.5', cinemaGlow ? 'text-[#FBBF24]' : 'text-white/50')}
                />
                <span>Mode Sinema</span>
              </button>

              <button
                type="button"
                onClick={() => setTheaterMode((prev) => !prev)}
                title="Mode Teater (Tombol T)"
                className={cn(
                  'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition-all duration-200',
                  theaterMode
                    ? 'border-rose-500/60 bg-rose-500/20 text-rose-200'
                    : 'border-white/12 bg-white/[0.05] text-white/75 hover:border-white/25 hover:text-white',
                )}
                aria-pressed={theaterMode}
              >
                {theaterMode ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">Mode Teater</span>
              </button>

              <button
                type="button"
                onClick={() => setLightsOff((prev) => !prev)}
                title="Lampu Redup (Tombol L)"
                className={cn(
                  'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition-all duration-200',
                  lightsOff
                    ? 'relative z-50 border-amber-400/60 bg-amber-400/20 text-amber-200'
                    : 'border-white/12 bg-white/[0.05] text-white/75 hover:border-white/25 hover:text-white',
                )}
                aria-pressed={lightsOff}
              >
                {lightsOff ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">
                  {lightsOff ? 'Nyalakan Lampu' : 'Lampu Redup'}
                </span>
              </button>

              {trailerKey ? (
                <button
                  type="button"
                  onClick={() => setPlayTrailer((prev) => !prev)}
                  className={cn(
                    'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition-all duration-200',
                    playTrailer
                      ? 'border-[#E11D48] bg-[#E11D48]/25 text-white'
                      : 'border-white/12 bg-white/[0.06] text-white/85 hover:border-white/25 hover:bg-white/[0.12]',
                  )}
                >
                  <Film className="h-3.5 w-3.5 text-[#FB7185]" />
                  <span>{playTrailer ? 'Kembali ke Tayangan' : 'Trailer'}</span>
                </button>
              ) : null}

              <Button
                size="sm"
                variant="flat"
                className="border border-white/10 bg-white/[0.06] text-white/85 hover:bg-white/[0.12]"
                onPress={() => {
                  setReloadNonce((n) => n + 1);
                  toast.info('Memuat ulang pemutar video...');
                }}
                startContent={<RefreshCw className="h-3.5 w-3.5" />}
              >
                Muat Ulang Pemutar
              </Button>

              {prevEpisodeUrl ? (
                <Button
                  as={Link}
                  to={prevEpisodeUrl}
                  size="sm"
                  variant="flat"
                  className="border border-white/10 bg-white/[0.06] text-white/85 hover:bg-white/[0.12]"
                  startContent={<ChevronLeft className="h-4 w-4" />}
                >
                  Ep Sebelumnya
                </Button>
              ) : null}
              {nextEpisodeUrl ? (
                <Button
                  as={Link}
                  to={nextEpisodeUrl}
                  size="sm"
                  className="bg-gradient-to-r from-[#E11D48] to-[#F97316] font-semibold text-white shadow-[0_8px_24px_rgba(225,29,72,0.35)] hover:brightness-110"
                  endContent={<ChevronRight className="h-4 w-4" />}
                >
                  Ep Berikutnya
                </Button>
              ) : null}
            </div>
          </div>

          {/* Stage Pemutar 16:9 Mewah + Tombol Buka Pemutar di Tab Penuh */}
          <div className={cn('relative', lightsOff && 'z-50')}>
            <div
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute -inset-4 z-0 rounded-[32px] transition-opacity duration-700 sm:-inset-8',
                cinemaGlow && !lightsOff ? 'opacity-100' : 'opacity-0',
              )}
            >
              {backdropUrl ? (
                <img
                  src={backdropUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-full w-full scale-105 rounded-[36px] object-cover opacity-55 blur-[72px] saturate-150 sm:blur-[96px]"
                />
              ) : null}
              <div className="absolute inset-0 rounded-[36px] bg-gradient-to-tr from-[#E11D48]/30 via-[#6D28D9]/18 to-[#F97316]/28 blur-[64px]" />
            </div>

            <div
              className={cn(
                'relative z-10 overflow-hidden border border-white/15 bg-black shadow-[0_32px_100px_rgba(0,0,0,0.95)] ring-1 ring-white/[0.06]',
                theaterMode ? 'rounded-none sm:rounded-2xl' : 'rounded-2xl',
              )}
            >
              {/* Tombol Buka Pemutar di Tab Penuh — Pojok Kanan Atas Layar Pemutar */}
              {embedUrl ? (
                <a
                  href={embedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="absolute right-3 top-3 z-20 inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-black/70 px-3 py-1.5 text-xs font-semibold text-white shadow-lg backdrop-blur-md transition hover:border-[#F97316]/70 hover:bg-gradient-to-r hover:from-[#E11D48] hover:to-[#F97316]"
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">Buka Pemutar di Tab Penuh</span>
                  <span className="sm:hidden">Tab Penuh</span>
                </a>
              ) : null}

              <AspectRatio ratio={16 / 9} className="relative w-full bg-black">
                {embedUrl ? (
                  <>
                    {isLoadingFrame ? (
                      <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3.5 bg-[#050507]/85 backdrop-blur-sm">
                        <div className="relative flex h-12 w-12 items-center justify-center">
                          <div className="absolute inset-0 animate-spin rounded-full border-2 border-[#E11D48]/25 border-t-[#E11D48]" />
                          <div className="h-6 w-6 rounded-full bg-gradient-to-tr from-[#E11D48]/40 to-[#F97316]/40 blur-sm" />
                        </div>
                        <p className="text-xs font-semibold tracking-wide text-white/85">
                          {playTrailer
                            ? 'Memuat Trailer Resmi HD...'
                            : `Menghubungkan ke ${activeServerInfo.label}...`}
                        </p>
                      </div>
                    ) : null}
                    {/* Tanpa atribut sandbox sama sekali, dengan allowFullScreen, allow lengkap, dan referrerPolicy="origin" */}
                    <iframe
                      key={`${embedUrl}-${reloadNonce}`}
                      src={embedUrl}
                      title={`Pemutar ZonaSTREAM — ${title}`}
                      className="h-full w-full border-0"
                      loading="eager"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                      allowFullScreen
                      referrerPolicy="origin"
                      onLoad={() => setIsLoadingFrame(false)}
                      onError={handleFrameError}
                    />
                  </>
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-white/70">
                    <Tv className="h-10 w-10 text-white/40" />
                    <p className="text-sm font-semibold">Tayangan tidak tersedia saat ini.</p>
                  </div>
                )}
              </AspectRatio>
            </div>

            {lightsOff ? (
              <div className="mt-3 flex justify-center">
                <button
                  type="button"
                  onClick={() => setLightsOff(false)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-[#121218] px-4 py-2 text-xs font-semibold text-white/90 transition hover:bg-white/10"
                >
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  Nyalakan Lampu (atau tekan Esc)
                </button>
              </div>
            ) : null}
          </div>

          {/* Bar Pilihan Server 1, Server 2, Server 3 & Cadangan yang Menyala Elegan */}
          <div
            className={cn(
              'relative z-10 flex flex-col gap-3.5 rounded-2xl border border-white/12 bg-[#0B0B11]/90 p-4 shadow-[0_18px_50px_rgba(0,0,0,0.65)] backdrop-blur-2xl sm:p-5',
              theaterMode && 'mx-3 sm:mx-0',
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 text-sm font-bold text-white">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E11D48]/35 bg-[#E11D48]/15">
                  <Server className="h-4 w-4 text-[#FB7185]" />
                </span>
                <span>Pilih Server Pemutar</span>
              </div>
              <span className="flex items-center gap-1.5 text-xs text-zinc-400">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                Jika video lambat atau diblokir browser, ganti server di bawah atau klik Tab Penuh.
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {STREAM_SERVERS.map((srv) => {
                const isSelected = !playTrailer && srv.id === activeServer;
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => handleSelectServer(srv.id)}
                    className={cn(
                      'group relative flex cursor-pointer flex-col items-start gap-1.5 overflow-hidden rounded-xl border px-4 py-3.5 text-left transition-all duration-200',
                      isSelected
                        ? 'border-[#F97316]/85 bg-gradient-to-br from-[#E11D48]/28 via-[#1A1019]/95 to-[#F97316]/22 shadow-[0_0_28px_rgba(225,29,72,0.32)] ring-1 ring-[#F97316]/40'
                        : 'border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.07]',
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-sm font-bold text-white">
                        {isSelected ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FB7185]" />
                        ) : (
                          <span className="h-2 w-2 rounded-full bg-white/25 transition-colors group-hover:bg-white/60" />
                        )}
                        {srv.label}
                      </span>
                      <span
                        className={cn(
                          'text-[11px] font-semibold',
                          isSelected ? 'text-amber-200' : 'text-zinc-400',
                        )}
                      >
                        {srv.providerName}
                      </span>
                    </div>
                    <span className="text-xs text-white/60">{srv.description}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bilah Penilaian 1-10, Bagikan & Laporkan */}
          <div
            className={cn(
              'relative z-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0B0B10]/85 px-4 py-3.5 backdrop-blur-xl sm:px-5',
              theaterMode && 'mx-3 sm:mx-0',
            )}
          >
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-300">
                <Star className="h-4 w-4 text-amber-400" />
                <span>
                  {mediaType === 'movie' ? 'Nilai Film Ini:' : `Nilai Episode ${episode}:`}
                </span>
              </div>
              <div
                className="flex flex-wrap items-center gap-1"
                onMouseLeave={() => setHoverRating(null)}
                role="group"
                aria-label="Penilaian 1 sampai 10"
              >
                {Array.from({ length: 10 }, (_, idx) => {
                  const val = idx + 1;
                  const active = (hoverRating ?? userRating ?? 0) >= val;
                  const selected = userRating === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onMouseEnter={() => setHoverRating(val)}
                      onClick={() => handleRate(val)}
                      aria-label={`Beri nilai ${val} dari 10`}
                      className={cn(
                        'flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border text-xs font-bold tabular-nums transition-all',
                        selected
                          ? 'border-amber-400 bg-amber-400 text-black'
                          : active
                            ? 'border-amber-400/50 bg-amber-400/20 text-amber-200'
                            : 'border-white/10 bg-white/[0.04] text-zinc-400 hover:border-white/25 hover:text-white',
                      )}
                    >
                      {val}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2 text-xs text-zinc-400 tabular-nums">
                {userRating ? (
                  <span className="font-semibold text-amber-300">Skor Anda: {userRating}/10</span>
                ) : (
                  <span>Belum dinilai</span>
                )}
                {mediaType !== 'movie' && seriesStats.count > 1 && seriesStats.average ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      Rata-rata serial: {seriesStats.average}/10 ({seriesStats.count} ep)
                    </span>
                  </>
                ) : null}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.05] px-3 text-xs font-semibold text-zinc-200 transition hover:border-white/25 hover:bg-white/[0.1] hover:text-white"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Bagikan</span>
              </button>
              <button
                type="button"
                onClick={() => setReportOpen(true)}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.05] px-3 text-xs font-semibold text-zinc-200 transition hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-200"
              >
                <Flag className="h-3.5 w-3.5" />
                <span>Laporkan</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      <ReportIssueModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title={title}
        mediaKey={`${mediaType}-${tmdbId}-${season}-${episode}`}
        serverLabel={activeServerInfo.label}
        episodeLabel={episodeLabel}
      />
    </>
  );
};

export default MultiServerPlayer;
