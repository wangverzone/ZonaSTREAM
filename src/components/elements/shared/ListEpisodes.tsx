import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { CheckCircle2, Clock, Eye, EyeOff, Play, Search } from 'lucide-react';
import { Button, cn } from '@/src/components/ui/nextui';
import {
  AspectRatio,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/src/components/elements/Primitives';
import type { IEpisodeItem, ISeasonSummary } from '@/src/types/media';
import { fetchTvSeasonEpisodes, STREAM_SERVERS, type StreamServerId } from '@/src/services/tmdb';
import { useSiteStatusStore } from '@/src/store/siteStatusStore';
import { useWatchHistory } from '@/src/store/history/useWatchHistory';
import ViewGridCard from '@/src/assets/icons/ViewGridCardIcon';
import ViewGridTable from '@/src/assets/icons/ViewGridTableIcon';

const SPOILER_STORAGE_KEY = 'zonastream_hide_spoilers_v1';
const CHUNK_SIZE = 50;

interface ListEpisodesProps {
  type: 'tv' | 'anime' | 'donghua';
  id: number | string;
  episodes: IEpisodeItem[];
  seasons?: ISeasonSummary[];
  seasonNumber?: number;
  activeEpisodeNumber?: number;
  provider?: string;
  fallbackBackdrop?: string;
  onSeasonChange?: (seasonNumber: number) => void;
}

function isStreamServerId(val?: string): val is StreamServerId {
  return (
    val === 'artplayer' ||
    val === 'server1' ||
    val === 'server2' ||
    val === 'server3' ||
    val === 'server4'
  );
}

export const ListEpisodes = ({
  type,
  id,
  episodes: initialEpisodes,
  seasons,
  seasonNumber = 1,
  activeEpisodeNumber,
  provider,
  fallbackBackdrop,
  onSeasonChange,
}: ListEpisodesProps) => {
  const { t } = useTranslation();
  const globalDefaultServer = useSiteStatusStore((s) => s.defaultServer);
  const [viewMode, setViewMode] = useState<'image' | 'number'>('image');
  const [selectedServer, setSelectedServer] = useState<StreamServerId>(
    isStreamServerId(provider) ? provider : globalDefaultServer || 'artplayer',
  );
  const [serverManuallyChosen, setServerManuallyChosen] = useState(false);
  const [currentSeason, setCurrentSeason] = useState<number>(seasonNumber);
  const [seasonEpisodes, setSeasonEpisodes] = useState<IEpisodeItem[]>(initialEpisodes);
  const [loadingSeason, setLoadingSeason] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [chunkIndex, setChunkIndex] = useState(0);
  const [hideSpoilers, setHideSpoilers] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(SPOILER_STORAGE_KEY) === 'true';
  });

  const historyItems = useWatchHistory((s) => s.items);
  const isEpisodeWatched = useWatchHistory((s) => s.isEpisodeWatched);
  void historyItems;

  useEffect(() => {
    setCurrentSeason(seasonNumber);
  }, [seasonNumber]);

  useEffect(() => {
    if (isStreamServerId(provider)) {
      setSelectedServer(provider);
    } else if (!serverManuallyChosen && globalDefaultServer) {
      setSelectedServer(globalDefaultServer);
    }
  }, [provider, globalDefaultServer, serverManuallyChosen]);

  useEffect(() => {
    if (currentSeason === seasonNumber && initialEpisodes.length > 0) {
      setSeasonEpisodes(initialEpisodes);
    }
  }, [initialEpisodes, currentSeason, seasonNumber]);

  // Otomatis pindah ke rentang episode yang memuat episode aktif
  useEffect(() => {
    if (!activeEpisodeNumber || seasonEpisodes.length <= CHUNK_SIZE) {
      setChunkIndex(0);
      return;
    }
    const idx = seasonEpisodes.findIndex((e) => e.episodeNumber === activeEpisodeNumber);
    if (idx >= 0) {
      setChunkIndex(Math.floor(idx / CHUNK_SIZE));
    }
  }, [activeEpisodeNumber, seasonEpisodes]);

  const toggleSpoilers = () => {
    setHideSpoilers((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SPOILER_STORAGE_KEY, String(next));
      } catch {
        // abaikan
      }
      return next;
    });
  };

  const handleSelectSeason = async (nextSeasonStr: string) => {
    const nextSeason = Number(nextSeasonStr);
    if (Number.isNaN(nextSeason)) return;
    setCurrentSeason(nextSeason);
    setChunkIndex(0);
    setSearchQuery('');
    onSeasonChange?.(nextSeason);

    const seasonMeta = seasons?.find((s) => s.seasonNumber === nextSeason);
    const preloaded = seasonMeta?.episodes;
    if (preloaded && preloaded.length > 0) {
      setSeasonEpisodes(preloaded);
      return;
    }

    setLoadingSeason(true);
    try {
      const fetched = await fetchTvSeasonEpisodes(
        id,
        nextSeason,
        fallbackBackdrop,
        undefined,
        seasonMeta?.episodeCount || 12,
      );
      setSeasonEpisodes(fetched);
    } catch {
      toast.error('Gagal memuat daftar episode. Silakan coba lagi.');
    } finally {
      setLoadingSeason(false);
    }
  };

  const buildWatchLink = (epNum: number) => {
    const querySuffix = serverManuallyChosen ? `?server=${selectedServer}` : '';
    if (type === 'tv') {
      return `/tv-shows/${id}/season/${currentSeason}/episode/${epNum}/watch${querySuffix}`;
    }
    if (type === 'donghua') {
      return `/donghua/${id}/season/${currentSeason}/episode/${epNum}/watch${querySuffix}`;
    }
    return `/anime/${id}/season/${currentSeason}/episode/${epNum}/watch${querySuffix}`;
  };

  const validSeasons = (seasons || []).filter((s) => s.episodeCount > 0);

  const chunks = useMemo(() => {
    if (seasonEpisodes.length <= CHUNK_SIZE) return [];
    const list: { index: number; label: string }[] = [];
    for (let i = 0; i < seasonEpisodes.length; i += CHUNK_SIZE) {
      const start = seasonEpisodes[i]?.episodeNumber ?? i + 1;
      const end =
        seasonEpisodes[Math.min(i + CHUNK_SIZE - 1, seasonEpisodes.length - 1)]?.episodeNumber ??
        Math.min(i + CHUNK_SIZE, seasonEpisodes.length);
      list.push({ index: Math.floor(i / CHUNK_SIZE), label: `Ep ${start}–${end}` });
    }
    return list;
  }, [seasonEpisodes]);

  const visibleEpisodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return seasonEpisodes.filter(
        (ep) =>
          String(ep.episodeNumber).includes(q) ||
          ep.title.toLowerCase().includes(q) ||
          (!hideSpoilers && (ep.overview || '').toLowerCase().includes(q)),
      );
    }
    if (seasonEpisodes.length > CHUNK_SIZE) {
      const start = chunkIndex * CHUNK_SIZE;
      return seasonEpisodes.slice(start, start + CHUNK_SIZE);
    }
    return seasonEpisodes;
  }, [seasonEpisodes, searchQuery, chunkIndex, hideSpoilers]);

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Header Daftar Episode + Filter Musim + Pencarian + Spoiler + Toggle Grid */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-[#0B0B10]/80 px-4 py-4 backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-baseline gap-2.5">
              <h3 className="text-lg font-extrabold tracking-tight text-white sm:text-xl">
                {t('episodes') || 'Daftar Episode'}
              </h3>
              <span className="text-xs font-semibold tabular-nums text-zinc-400">
                {seasonEpisodes.length} Episode
              </span>
            </div>

            {validSeasons.length > 0 ? (
              <div className="w-full sm:w-[210px]">
                <Select value={String(currentSeason)} onValueChange={handleSelectSeason}>
                  <SelectTrigger className="h-9 rounded-xl border-white/15 bg-[#12121A] text-xs font-semibold text-white">
                    <SelectValue placeholder="Pilih Musim" />
                  </SelectTrigger>
                  <SelectContent>
                    {validSeasons.map((s) => (
                      <SelectItem key={s.id || s.seasonNumber} value={String(s.seasonNumber)}>
                        {s.name || `Musim ${s.seasonNumber}`} ({s.episodeCount} Ep)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            {/* Pilihan Server Cepat */}
            <div className="flex flex-wrap items-center gap-1.5">
              {STREAM_SERVERS.map((srv) => {
                const active = selectedServer === srv.id;
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => {
                      setSelectedServer(srv.id);
                      setServerManuallyChosen(true);
                    }}
                    className={cn(
                      'cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-all',
                      active
                        ? 'border-[#E11D48]/80 bg-gradient-to-r from-[#E11D48] to-[#F97316] text-white shadow-[0_4px_14px_rgba(225,29,72,0.3)]'
                        : 'border-white/10 bg-white/[0.04] text-white/65 hover:border-white/25 hover:text-white',
                    )}
                  >
                    {srv.tag}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Tombol Sembunyikan Spoiler */}
            <button
              type="button"
              onClick={toggleSpoilers}
              aria-pressed={hideSpoilers}
              className={cn(
                'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap transition-all',
                hideSpoilers
                  ? 'border-amber-400/50 bg-amber-400/15 text-amber-200'
                  : 'border-white/12 bg-white/[0.04] text-zinc-300 hover:border-white/25 hover:text-white',
              )}
            >
              {hideSpoilers ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span>{hideSpoilers ? 'Spoiler Disembunyikan' : 'Sembunyikan Spoiler'}</span>
            </button>

            {/* Toggle Mode Grid Gambar vs Grid Nomor */}
            <div className="inline-flex overflow-hidden rounded-xl border border-white/10 bg-[#12121A] p-0.5">
              <Button
                isIconOnly
                size="sm"
                radius="sm"
                color={viewMode === 'image' ? 'primary' : 'default'}
                variant={viewMode === 'image' ? 'solid' : 'light'}
                onPress={() => setViewMode('image')}
                aria-label="Tampilan kartu gambar"
              >
                <ViewGridCard width={17} height={17} />
              </Button>
              <Button
                isIconOnly
                size="sm"
                radius="sm"
                color={viewMode === 'number' ? 'primary' : 'default'}
                variant={viewMode === 'number' ? 'solid' : 'light'}
                onPress={() => setViewMode('number')}
                aria-label="Tampilan nomor episode"
              >
                <ViewGridTable width={17} height={17} />
              </Button>
            </div>
          </div>
        </div>

        {/* Baris Cari Episode & Pemilih Rentang Episode (untuk serial panjang > 50 episode) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nomor atau judul episode..."
              className="h-9 w-full rounded-xl border border-white/10 bg-[#12121A] pl-9 pr-3 text-xs text-white placeholder-zinc-500 outline-none transition focus:border-rose-500/60"
            />
          </div>

          {chunks.length > 0 && !searchQuery.trim() ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-medium text-zinc-400">Rentang:</span>
              {chunks.map((c) => (
                <button
                  key={c.index}
                  type="button"
                  onClick={() => setChunkIndex(c.index)}
                  className={cn(
                    'cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-semibold tabular-nums transition',
                    chunkIndex === c.index
                      ? 'border-rose-500/60 bg-rose-500/20 text-rose-200'
                      : 'border-white/10 bg-white/[0.04] text-zinc-400 hover:border-white/25 hover:text-white',
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {loadingSeason ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="h-52 animate-pulse rounded-xl border border-white/[0.06] bg-[#0B0B10]"
            />
          ))}
        </div>
      ) : visibleEpisodes.length === 0 ? (
        <div className="flex min-h-[150px] flex-col items-center justify-center gap-2 rounded-2xl border border-white/[0.08] bg-[#0B0B10] p-6 text-center text-sm text-white/60">
          <p>
            {searchQuery.trim()
              ? `Episode dengan kata kunci "${searchQuery.trim()}" tidak ditemukan.`
              : 'Belum ada daftar episode tersedia untuk musim ini.'}
          </p>
          {searchQuery.trim() ? (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15"
            >
              Reset Pencarian
            </button>
          ) : null}
        </div>
      ) : viewMode === 'number' ? (
        <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10">
          {visibleEpisodes.map((ep) => {
            const isActive =
              activeEpisodeNumber === ep.episodeNumber && currentSeason === seasonNumber;
            const watched = isEpisodeWatched(type, id, currentSeason, ep.episodeNumber);
            return (
              <Link
                key={ep.id}
                to={buildWatchLink(ep.episodeNumber)}
                className={cn(
                  'group relative flex h-12 flex-col items-center justify-center rounded-xl border text-sm font-bold tabular-nums transition-all duration-200',
                  isActive
                    ? 'border-[#E11D48] bg-gradient-to-r from-[#E11D48] to-[#F97316] text-white shadow-[0_8px_22px_rgba(225,29,72,0.35)]'
                    : watched
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200 hover:-translate-y-0.5 hover:border-emerald-400'
                      : 'border-white/10 bg-[#0B0B10] text-white/80 hover:-translate-y-0.5 hover:border-[#E11D48]/60 hover:bg-white/[0.07] hover:text-white',
                )}
              >
                <span>{String(ep.episodeNumber).padStart(2, '0')}</span>
                {watched && !isActive ? (
                  <CheckCircle2 className="absolute right-1.5 top-1.5 h-3 w-3 text-emerald-400" />
                ) : null}
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visibleEpisodes.map((ep) => {
            const isActive =
              activeEpisodeNumber === ep.episodeNumber && currentSeason === seasonNumber;
            const watched = isEpisodeWatched(type, id, currentSeason, ep.episodeNumber);
            const maskSpoiler = hideSpoilers && !isActive && !watched;

            return (
              <Link
                key={ep.id}
                to={buildWatchLink(ep.episodeNumber)}
                className={cn(
                  'group relative flex h-full flex-col overflow-hidden rounded-xl border bg-[#0B0B10] transition-all duration-300',
                  isActive
                    ? 'border-[#E11D48] shadow-[0_14px_40px_rgba(225,29,72,0.28)] ring-1 ring-[#E11D48]/45'
                    : 'border-white/10 hover:-translate-y-1 hover:border-white/25 hover:shadow-[0_18px_45px_rgba(225,29,72,0.18)]',
                )}
              >
                <AspectRatio ratio={16 / 9} className="relative w-full overflow-hidden bg-[#12121A]">
                  {ep.stillPath || fallbackBackdrop ? (
                    <img
                      src={ep.stillPath || fallbackBackdrop}
                      alt={maskSpoiler ? `Episode ${ep.episodeNumber}` : ep.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className={cn(
                        'h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105',
                        maskSpoiler && 'scale-110 blur-xl brightness-50',
                      )}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-900 to-black text-xs font-bold text-white/40">
                      EP {String(ep.episodeNumber).padStart(2, '0')}
                    </div>
                  )}

                  {maskSpoiler ? (
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/45 px-3 text-center">
                      <EyeOff className="h-4 w-4 text-zinc-300" />
                      <span className="text-[11px] font-semibold text-zinc-200">
                        Spoiler Disembunyikan
                      </span>
                    </div>
                  ) : null}

                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050507]/90 via-black/15 to-transparent" />

                  <div
                    className={cn(
                      'absolute inset-0 flex items-center justify-center bg-black/30 backdrop-blur-[1px] transition-opacity duration-300',
                      isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
                    )}
                  >
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-[#E11D48] to-[#F97316] text-white shadow-[0_0_28px_rgba(225,29,72,0.75)] transition-transform duration-300 group-hover:scale-110">
                      <Play className="ml-0.5 h-5 w-5 fill-white" />
                    </div>
                  </div>

                  {/* Indikator Episode, Diputar & Sudah Ditonton */}
                  <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                    <span
                      className={cn(
                        'rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider backdrop-blur-md tabular-nums',
                        isActive
                          ? 'bg-gradient-to-r from-[#E11D48] to-[#F97316] text-white shadow-sm'
                          : 'border border-white/15 bg-black/75 text-white/90',
                      )}
                    >
                      M{currentSeason} · EP {String(ep.episodeNumber).padStart(2, '0')}
                    </span>
                    {isActive ? (
                      <span className="rounded-md bg-black/80 px-2 py-0.5 text-[10px] font-bold text-[#FDA4AF] backdrop-blur-md">
                        Diputar
                      </span>
                    ) : watched ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-950/85 px-2 py-0.5 text-[10px] font-bold text-emerald-300 backdrop-blur-md">
                        <CheckCircle2 className="h-3 w-3" />
                        Ditonton
                      </span>
                    ) : null}
                  </div>

                  {ep.runtime ? (
                    <span className="absolute bottom-2 right-2.5 inline-flex items-center gap-1 rounded-md border border-white/10 bg-black/75 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-white/90 backdrop-blur-md">
                      <Clock className="h-3 w-3 text-white/60" />
                      {ep.runtime} mnt
                    </span>
                  ) : null}
                </AspectRatio>

                <div className="flex flex-1 flex-col gap-1.5 p-3.5">
                  <h5
                    className={cn(
                      'line-clamp-1 text-sm font-bold transition-colors',
                      isActive ? 'text-[#FDA4AF]' : 'text-white group-hover:text-[#FB7185]',
                    )}
                  >
                    {maskSpoiler
                      ? `Episode ${ep.episodeNumber}`
                      : `${ep.episodeNumber}. ${ep.title}`}
                  </h5>
                  <p className="line-clamp-2 text-xs leading-relaxed text-white/55">
                    {maskSpoiler
                      ? 'Judul dan ringkasan disembunyikan untuk menjaga kenyamanan menonton Anda.'
                      : ep.overview || 'Klik untuk mulai menonton episode ini dalam kualitas HD.'}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ListEpisodes;
