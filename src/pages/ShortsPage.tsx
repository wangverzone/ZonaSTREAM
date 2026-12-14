import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Film,
  Info,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { cn } from '@/src/components/ui/nextui';
import { fetchMediaDetail, fetchTrending } from '@/src/services/tmdb';
import { useWatchlistStore } from '@/src/store/watchlistStore';
import { getMediaTitle, type IMedia } from '@/src/types/media';

interface TrailerFeedItem {
  media: IMedia;
  trailerKey: string;
  watchHref: string;
  detailHref: string;
  typeLabel: string;
}

const TYPE_LABELS: Record<string, string> = {
  movie: 'Film',
  tv: 'Serial TV',
  anime: 'Anime',
  donghua: 'Donghua',
};

function buildLinks(item: IMedia) {
  const t = item.mediaType || 'movie';
  if (t === 'movie') {
    return {
      watchHref: `/movies/${item.id}/watch?server=server1`,
      detailHref: `/movies/${item.id}`,
    };
  }
  if (t === 'anime') {
    return {
      watchHref: `/anime/${item.id}/season/1/episode/1/watch?server=server1`,
      detailHref: `/anime/${item.id}/overview`,
    };
  }
  if (t === 'donghua') {
    return {
      watchHref: `/donghua/${item.id}/season/1/episode/1/watch?server=server1`,
      detailHref: `/donghua/${item.id}/overview`,
    };
  }
  return {
    watchHref: `/tv-shows/${item.id}/season/1/episode/1/watch?server=server1`,
    detailHref: `/tv-shows/${item.id}`,
  };
}

export const ShortsPage = () => {
  const [feed, setFeed] = useState<TrailerFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  const isInWatchlist = useWatchlistStore((s) => s.isInWatchlist);
  const toggleWatchlist = useWatchlistStore((s) => s.toggleWatchlist);
  const watchlistItems = useWatchlistStore((s) => s.items);
  void watchlistItems;

  useEffect(() => {
    let active = true;
    fetchTrending('all', 'week', 1)
      .then(async (res) => {
        const candidates = res.items
          .filter((i) => i.mediaType !== 'people')
          .slice(0, 12);

        const details = await Promise.all(
          candidates.map((item) => {
            const safeType =
              item.mediaType === 'movie' ||
              item.mediaType === 'tv' ||
              item.mediaType === 'anime' ||
              item.mediaType === 'donghua'
                ? item.mediaType
                : 'movie';
            return fetchMediaDetail(safeType, item.id).catch(() => null);
          }),
        );

        if (!active) return;
        const resolved: TrailerFeedItem[] = [];
        for (const d of details) {
          if (!d?.media) continue;
          const key = d.media.trailer?.id || d.media.videos?.[0]?.key;
          if (!key) continue;
          const links = buildLinks(d.media);
          resolved.push({
            media: d.media,
            trailerKey: key,
            ...links,
            typeLabel: TYPE_LABELS[d.media.mediaType || 'movie'] || 'Film',
          });
        }
        setFeed(resolved);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (feed.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const idx = Number(entry.target.getAttribute('data-index'));
            if (!Number.isNaN(idx)) setActiveIndex(idx);
          }
        });
      },
      { threshold: [0.6] },
    );

    cardRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [feed]);

  const scrollToCard = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(feed.length - 1, nextIdx));
    cardRefs.current[clamped]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  if (loading) {
    return (
      <div className="flex min-h-[75vh] flex-col items-center justify-center gap-4 px-4">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-rose-500/25 border-t-rose-500" />
        <p className="text-sm font-medium text-zinc-400">Menyiapkan cuplikan trailer pilihan...</p>
      </div>
    );
  }

  if (feed.length === 0) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-3 px-4 text-center">
        <Film className="h-10 w-10 text-zinc-500" />
        <h1 className="text-xl font-bold text-white">Cuplikan Trailer Belum Tersedia</h1>
        <p className="text-sm text-zinc-400">
          Kembali ke beranda untuk menjelajahi film, serial TV, anime, dan donghua terbaru.
        </p>
        <Link
          to="/"
          className="mt-2 rounded-xl bg-gradient-to-r from-[#E11D48] to-[#F97316] px-5 py-2.5 text-sm font-semibold text-white"
        >
          Kembali ke Beranda
        </Link>
      </div>
    );
  }

  return (
    <div className="relative mx-auto flex w-full max-w-screen-xl flex-col gap-4 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white">Trailer Singkat</h1>
          <p className="text-xs text-zinc-400">
            Gulir ke atas atau bawah untuk menemukan tontonan baru secara cepat
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3.5 text-xs font-semibold text-white transition hover:bg-white/10"
          >
            {muted ? <VolumeX className="h-4 w-4 text-zinc-300" /> : <Volume2 className="h-4 w-4 text-rose-400" />}
            <span>{muted ? 'Suara Mati' : 'Suara Aktif'}</span>
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={activeIndex === 0}
              onClick={() => scrollToCard(activeIndex - 1)}
              aria-label="Trailer sebelumnya"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/[0.05] text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={activeIndex >= feed.length - 1}
              onClick={() => scrollToCard(activeIndex + 1)}
              aria-label="Trailer berikutnya"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/[0.05] text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Feed Vertikal Snap-Scroll */}
      <div className="flex max-h-[calc(100vh-170px)] snap-y snap-mandatory flex-col gap-6 overflow-y-auto pr-1 [scrollbar-width:thin]">
        {feed.map((entry, idx) => {
          const isCurrent = idx === activeIndex;
          const title = getMediaTitle(entry.media.title);
          const saved = isInWatchlist(entry.media.id, entry.media.mediaType);

          return (
            <div
              key={`${entry.media.mediaType}-${entry.media.id}`}
              ref={(el) => {
                cardRefs.current[idx] = el;
              }}
              data-index={idx}
              className="snap-center"
            >
              <div className="mx-auto grid max-w-5xl grid-cols-1 overflow-hidden rounded-2xl border border-white/10 bg-[#0d0d13] shadow-2xl lg:grid-cols-12">
                {/* Video Area */}
                <div className="relative aspect-video bg-black lg:col-span-8">
                  {isCurrent ? (
                    <iframe
                      key={`${entry.trailerKey}-${muted}`}
                      src={`https://www.youtube.com/embed/${encodeURIComponent(entry.trailerKey)}?autoplay=1&mute=${muted ? 1 : 0}&rel=0&playsinline=1`}
                      title={`Trailer ${title}`}
                      className="h-full w-full border-0"
                      allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                      allowFullScreen
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => scrollToCard(idx)}
                      className="group relative h-full w-full cursor-pointer overflow-hidden"
                    >
                      {entry.media.backdropPath || entry.media.posterPath ? (
                        <img
                          src={entry.media.backdropPath || entry.media.posterPath}
                          alt={title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover opacity-75 transition duration-500 group-hover:scale-105"
                        />
                      ) : null}
                      <div className="absolute inset-0 flex items-center justify-center bg-black/35">
                        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-r from-[#E11D48] to-[#F97316] text-white shadow-xl">
                          <Play className="ml-0.5 h-6 w-6 fill-current" />
                        </span>
                      </div>
                    </button>
                  )}
                </div>

                {/* Info & Aksi Cepat */}
                <div className="flex flex-col justify-between gap-4 p-5 lg:col-span-4">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-medium text-zinc-400 tabular-nums">
                      <span className="font-semibold text-rose-400">{entry.typeLabel}</span>
                      {entry.media.releaseDate ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{String(entry.media.releaseDate).slice(0, 4)}</span>
                        </>
                      ) : null}
                      {entry.media.voteAverage ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-300">★ {Number(entry.media.voteAverage).toFixed(1)}</span>
                        </>
                      ) : null}
                    </div>

                    <h2 className="text-xl font-black tracking-tight text-white">{title}</h2>

                    <p className="line-clamp-4 text-xs leading-relaxed text-zinc-300">
                      {entry.media.overview || 'Saksikan tayangan lengkap ini dalam kualitas HD di ZonaSTREAM.'}
                    </p>

                    {entry.media.genres && entry.media.genres.length > 0 ? (
                      <p className="text-[11px] font-medium text-zinc-400">
                        {entry.media.genres.slice(0, 4).join(' · ')}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-col gap-2.5 pt-2">
                    <Link
                      to={entry.watchHref}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E11D48] to-[#F97316] px-4 text-xs font-bold text-white shadow-lg shadow-rose-600/25 transition hover:brightness-110"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      <span>Tonton Lengkap</span>
                    </Link>

                    <div className="grid grid-cols-2 gap-2">
                      <Link
                        to={entry.detailHref}
                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 hover:text-white"
                      >
                        <Info className="h-3.5 w-3.5" />
                        <span>Detail</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => toggleWatchlist(entry.media)}
                        className={cn(
                          'inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition',
                          saved
                            ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                            : 'border-white/15 bg-white/[0.05] text-zinc-200 hover:bg-white/10 hover:text-white',
                        )}
                      >
                        {saved ? <Check className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                        <span>{saved ? 'Tersimpan' : 'Daftar Saya'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ShortsPage;
