import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Play, Search, Trash2 } from 'lucide-react';
import { cn } from '@/src/components/ui/nextui';
import { AspectRatio } from '@/src/components/elements/Primitives';
import {
  LIST_STATUSES,
  getListStatusMeta,
  useWatchlistStore,
  type ListStatus,
  type WatchlistItem,
} from '@/src/store/watchlistStore';
import { getMediaTitle } from '@/src/types/media';

const MEDIA_FILTERS: { id: 'all' | 'movie' | 'tv' | 'anime' | 'donghua'; label: string }[] = [
  { id: 'all', label: 'Semua Jenis' },
  { id: 'movie', label: 'Film' },
  { id: 'tv', label: 'Serial TV' },
  { id: 'anime', label: 'Anime' },
  { id: 'donghua', label: 'Donghua' },
];

const TYPE_LABELS: Record<string, string> = {
  movie: 'Film',
  tv: 'Serial TV',
  anime: 'Anime',
  donghua: 'Donghua',
};

function getWatchHref(item: WatchlistItem): string {
  const t = item.mediaType || 'movie';
  if (t === 'movie') return `/movies/${item.id}/watch?server=server1`;
  if (t === 'anime') return `/anime/${item.id}/season/1/episode/1/watch?server=server1`;
  if (t === 'donghua') return `/donghua/${item.id}/season/1/episode/1/watch?server=server1`;
  return `/tv-shows/${item.id}/season/1/episode/1/watch?server=server1`;
}

function getDetailHref(item: WatchlistItem): string {
  const t = item.mediaType || 'movie';
  if (t === 'movie') return `/movies/${item.id}`;
  if (t === 'anime') return `/anime/${item.id}/overview`;
  if (t === 'donghua') return `/donghua/${item.id}/overview`;
  return `/tv-shows/${item.id}`;
}

export const DaftarSayaPage = () => {
  const items = useWatchlistStore((s) => s.items);
  const setItemStatus = useWatchlistStore((s) => s.setItemStatus);
  const removeWatchlist = useWatchlistStore((s) => s.removeWatchlist);

  const [activeStatus, setActiveStatus] = useState<'ALL' | ListStatus>('ALL');
  const [mediaFilter, setMediaFilter] = useState<'all' | 'movie' | 'tv' | 'anime' | 'donghua'>('all');
  const [query, setQuery] = useState('');

  const counts = useMemo(() => {
    const map: Record<string, number> = { ALL: items.length };
    for (const s of LIST_STATUSES) map[s.value] = 0;
    for (const item of items) {
      map[item.listStatus] = (map[item.listStatus] || 0) + 1;
    }
    return map;
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (activeStatus !== 'ALL' && item.listStatus !== activeStatus) return false;
      if (mediaFilter !== 'all' && (item.mediaType || 'movie') !== mediaFilter) return false;
      if (q && !getMediaTitle(item.title).toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, activeStatus, mediaFilter, query]);

  return (
    <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-6 px-4 py-8 sm:px-6 xl:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
            Daftar Saya
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Kelola koleksi pribadi dan lacak status tontonan Anda di satu tempat.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari judul di Daftar Saya..."
            className="h-10 w-full rounded-xl border border-white/10 bg-[#101016] pl-10 pr-4 text-xs text-white placeholder-zinc-500 outline-none transition focus:border-rose-500/60"
          />
        </div>
      </div>

      {/* Tab 6 Status Daftar Saya */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-4">
        <button
          type="button"
          onClick={() => setActiveStatus('ALL')}
          className={cn(
            'inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition',
            activeStatus === 'ALL'
              ? 'border-rose-500/70 bg-gradient-to-r from-[#E11D48] to-[#F97316] text-white shadow-md shadow-rose-600/25'
              : 'border-white/10 bg-white/[0.04] text-zinc-300 hover:border-white/25 hover:text-white',
          )}
        >
          <span>Semua</span>
          <span className="tabular-nums opacity-80">{counts.ALL || 0}</span>
        </button>

        {LIST_STATUSES.map((st) => {
          const active = activeStatus === st.value;
          return (
            <button
              key={st.value}
              type="button"
              onClick={() => setActiveStatus(st.value)}
              className={cn(
                'inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition',
                active
                  ? st.accentClass
                  : 'border-white/10 bg-white/[0.04] text-zinc-300 hover:border-white/25 hover:text-white',
              )}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: st.dotColor }}
                aria-hidden="true"
              />
              <span>{st.label}</span>
              <span className="tabular-nums opacity-75">{counts[st.value] || 0}</span>
            </button>
          );
        })}
      </div>

      {/* Filter Jenis Media */}
      <div className="flex flex-wrap items-center gap-2">
        {MEDIA_FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setMediaFilter(f.id)}
            className={cn(
              'cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition',
              mediaFilter === f.id
                ? 'bg-white/15 text-white'
                : 'text-zinc-400 hover:bg-white/[0.06] hover:text-white',
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Grid Daftar Tayangan */}
      {filtered.length === 0 ? (
        <div className="flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-2xl border border-white/10 bg-[#0d0d12] p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.05] text-zinc-400">
            <Bookmark className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold text-white">
            {items.length === 0
              ? 'Daftar Saya Masih Kosong'
              : 'Tidak Ada Tayangan yang Sesuai Filter'}
          </h2>
          <p className="max-w-md text-sm text-zinc-400">
            {items.length === 0
              ? 'Simpan Film, Serial TV, Anime, atau Donghua favorit Anda dan atur statusnya agar mudah ditemukan kembali.'
              : 'Coba ubah tab status atau kata kunci pencarian untuk melihat koleksi lainnya.'}
          </p>
          <Link
            to="/"
            className="mt-2 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#E11D48] to-[#F97316] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-rose-600/25 transition hover:brightness-110"
          >
            Jelajahi Katalog
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((item) => {
            const title = getMediaTitle(item.title);
            const meta = getListStatusMeta(item.listStatus);
            const year = item.releaseDate ? String(item.releaseDate).slice(0, 4) : null;
            const typeLabel = TYPE_LABELS[item.mediaType || 'movie'] || 'Film';
            const totalEps = item.totalEpisodes || item.numberOfEpisodes;

            return (
              <div
                key={`${item.mediaType}-${item.id}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0d0d13] transition duration-300 hover:border-white/25"
              >
                <div className="flex gap-3.5 p-3.5">
                  <Link
                    to={getDetailHref(item)}
                    className="w-[84px] shrink-0 overflow-hidden rounded-xl border border-white/10 bg-zinc-900"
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
                        <div className="flex h-full w-full items-center justify-center p-2 text-center text-[10px] font-semibold text-zinc-500">
                          {title}
                        </div>
                      )}
                    </AspectRatio>
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                    <div>
                      <Link
                        to={getDetailHref(item)}
                        className="line-clamp-2 text-sm font-bold text-white transition hover:text-rose-400"
                      >
                        {title}
                      </Link>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-zinc-400">
                        <span>{typeLabel}</span>
                        {year ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{year}</span>
                          </>
                        ) : null}
                        {item.voteAverage ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums text-amber-300">
                              ★ {Number(item.voteAverage).toFixed(1)}
                            </span>
                          </>
                        ) : null}
                      </div>
                      {item.mediaType !== 'movie' && (item.watchedEpisodes || totalEps) ? (
                        <p className="mt-1.5 text-[11px] font-medium tabular-nums text-zinc-400">
                          Progres: {item.watchedEpisodes || 0}
                          {totalEps ? ` / ${totalEps} Ep` : ' Ep'}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: meta.dotColor }}
                        aria-hidden="true"
                      />
                      <span className="text-zinc-200">{meta.label}</span>
                    </div>
                  </div>
                </div>

                {/* Kontrol Bawah: Ganti Status, Putar & Hapus */}
                <div className="mt-auto flex items-center gap-2 border-t border-white/[0.08] bg-white/[0.02] px-3.5 py-2.5">
                  <select
                    aria-label={`Ubah status ${title}`}
                    value={item.listStatus}
                    onChange={(e) => setItemStatus(item, e.target.value as ListStatus)}
                    className="h-8 flex-1 cursor-pointer rounded-lg border border-white/10 bg-[#14141c] px-2 text-xs font-medium text-zinc-200 outline-none transition focus:border-rose-500/60"
                  >
                    {LIST_STATUSES.map((st) => (
                      <option key={st.value} value={st.value} className="bg-[#14141c] text-white">
                        {st.label}
                      </option>
                    ))}
                  </select>

                  <Link
                    to={getWatchHref(item)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-gradient-to-r from-[#E11D48] to-[#F97316] px-3 text-xs font-semibold text-white transition hover:brightness-110"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Putar</span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => removeWatchlist(item.id, item.mediaType)}
                    aria-label={`Hapus ${title} dari Daftar Saya`}
                    className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-zinc-400 transition hover:border-rose-500/50 hover:bg-rose-500/15 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default DaftarSayaPage;
