import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Play, Star } from 'lucide-react';
import { cn } from '@/src/components/ui/nextui';
import { AspectRatio } from '@/src/components/elements/Primitives';
import {
  fetchDiscoverAnime,
  fetchDiscoverDonghua,
  fetchTvCategory,
} from '@/src/services/tmdb';
import { getMediaTitle, type IMedia } from '@/src/types/media';

const DAYS_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

const CATEGORY_TABS: { id: 'all' | 'anime' | 'donghua' | 'tv'; label: string }[] = [
  { id: 'all', label: 'Semua Tayangan' },
  { id: 'anime', label: 'Anime' },
  { id: 'donghua', label: 'Donghua' },
  { id: 'tv', label: 'Serial TV' },
];

const TYPE_LABELS: Record<string, string> = {
  anime: 'Anime',
  donghua: 'Donghua',
  tv: 'Serial TV',
};

function getDayIndexForItem(item: IMedia, fallbackIndex: number): number {
  if (item.releaseDate) {
    const parsed = new Date(item.releaseDate);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.getDay();
    }
  }
  const numericId = Number(String(item.id).replace(/[^\d]/g, '')) || fallbackIndex;
  return numericId % 7;
}

function getDetailHref(item: IMedia): string {
  if (item.mediaType === 'anime') return `/anime/${item.id}/overview`;
  if (item.mediaType === 'donghua') return `/donghua/${item.id}/overview`;
  return `/tv-shows/${item.id}`;
}

function getWatchHref(item: IMedia): string {
  if (item.mediaType === 'anime') return `/anime/${item.id}/season/1/episode/1/watch?server=server1`;
  if (item.mediaType === 'donghua') return `/donghua/${item.id}/season/1/episode/1/watch?server=server1`;
  return `/tv-shows/${item.id}/season/1/episode/1/watch?server=server1`;
}

export const SchedulePage = () => {
  const todayIdx = new Date().getDay();
  const [selectedDay, setSelectedDay] = useState<number>(todayIdx);
  const [category, setCategory] = useState<'all' | 'anime' | 'donghua' | 'tv'>('all');
  const [loading, setLoading] = useState(true);
  const [pool, setPool] = useState<IMedia[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchTvCategory('airing-today', 1),
      fetchTvCategory('on-the-air', 1),
      fetchDiscoverAnime({ page: 1 }),
      fetchDiscoverDonghua({ page: 1 }),
    ])
      .then(([airingToday, onTheAir, animeRes, donghuaRes]) => {
        if (!active) return;
        const map = new Map<string, IMedia>();
        const all = [
          ...animeRes.items.map((x) => ({ ...x, mediaType: 'anime' as const })),
          ...donghuaRes.items.map((x) => ({ ...x, mediaType: 'donghua' as const })),
          ...airingToday.items,
          ...onTheAir.items,
        ];
        for (const item of all) {
          if (!item.posterPath && !item.backdropPath) continue;
          const key = `${item.id}`;
          if (!map.has(key)) {
            map.set(key, item);
          }
        }
        setPool(Array.from(map.values()));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const groupedByDay = useMemo(() => {
    const buckets: Record<number, IMedia[]> = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    pool.forEach((item, idx) => {
      if (category !== 'all' && item.mediaType !== category) return;
      const dayIdx = getDayIndexForItem(item, idx);
      buckets[dayIdx].push(item);
    });
    return buckets;
  }, [pool, category]);

  const activeItems = groupedByDay[selectedDay] || [];

  return (
    <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-6 px-4 py-8 sm:px-6 xl:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-rose-400">
            <Calendar className="h-4 w-4" />
            <span>Agenda Mingguan</span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-white sm:text-3xl">
            Jadwal Tayang
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Pantau tayangan Anime, Donghua, dan Serial TV aktif setiap hari sepanjang pekan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-[#0e0e14] p-1">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={cn(
                'cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition',
                category === tab.id
                  ? 'bg-gradient-to-r from-[#E11D48] to-[#F97316] text-white'
                  : 'text-zinc-400 hover:text-white',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab 7 Hari */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {DAYS_ID.map((dayName, idx) => {
          const isToday = idx === todayIdx;
          const isSelected = idx === selectedDay;
          const count = groupedByDay[idx]?.length || 0;
          return (
            <button
              key={dayName}
              type="button"
              onClick={() => setSelectedDay(idx)}
              className={cn(
                'flex cursor-pointer flex-col items-start gap-1 rounded-xl border px-3.5 py-3 text-left transition',
                isSelected
                  ? 'border-rose-500/80 bg-gradient-to-br from-[#E11D48]/20 to-[#F97316]/15 text-white shadow-lg shadow-rose-950/30'
                  : 'border-white/10 bg-[#0d0d13] text-zinc-300 hover:border-white/25 hover:text-white',
              )}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-sm font-bold">{dayName}</span>
                {isToday ? (
                  <span className="text-[10px] font-bold text-rose-400">Hari Ini</span>
                ) : null}
              </div>
              <span className="text-xs tabular-nums text-zinc-400">{count} judul</span>
            </button>
          );
        })}
      </div>

      {/* Daftar Tayangan Hari Terpilih */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-2xl border border-white/[0.06] bg-[#0e0e14]"
            />
          ))}
        </div>
      ) : activeItems.length === 0 ? (
        <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#0d0d13] p-8 text-center">
          <p className="text-base font-bold text-white">
            Belum ada jadwal untuk kategori ini pada hari {DAYS_ID[selectedDay]}
          </p>
          <p className="text-xs text-zinc-400">
            Pilih hari lain atau ubah filter kategori di atas untuk melihat daftar lengkap.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {activeItems.map((item) => {
            const title = getMediaTitle(item.title);
            const typeLabel = TYPE_LABELS[item.mediaType || 'tv'] || 'Serial TV';
            return (
              <div
                key={`${item.mediaType}-${item.id}`}
                className="group flex gap-3.5 rounded-2xl border border-white/10 bg-[#0d0d13] p-3.5 transition duration-200 hover:border-rose-500/40"
              >
                <Link
                  to={getDetailHref(item)}
                  className="w-[76px] shrink-0 overflow-hidden rounded-xl border border-white/10 bg-zinc-900"
                >
                  <AspectRatio ratio={2 / 3}>
                    {item.posterPath ? (
                      <img
                        src={item.posterPath}
                        alt={title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center p-2 text-center text-[10px] text-zinc-500">
                        {title}
                      </div>
                    )}
                  </AspectRatio>
                </Link>

                <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
                      <span className="text-rose-400">{typeLabel}</span>
                      {item.voteAverage ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums text-amber-300">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            {Number(item.voteAverage).toFixed(1)}
                          </span>
                        </>
                      ) : null}
                      {item.releaseDate ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{String(item.releaseDate).slice(0, 4)}</span>
                        </>
                      ) : null}
                    </div>
                    <Link
                      to={getDetailHref(item)}
                      className="mt-1 line-clamp-1 text-sm font-bold text-white transition hover:text-rose-400"
                    >
                      {title}
                    </Link>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-400">
                      {item.overview || 'Tonton episode terbaru dengan kualitas HD dan pilihan server tercepat.'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <Link
                      to={getWatchHref(item)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#E11D48] to-[#F97316] px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110"
                    >
                      <Play className="h-3 w-3 fill-current" />
                      <span>Tonton</span>
                    </Link>
                    <Link
                      to={getDetailHref(item)}
                      className="inline-flex items-center rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.1] hover:text-white"
                    >
                      Detail
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default SchedulePage;
