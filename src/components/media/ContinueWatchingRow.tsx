import { Link } from 'react-router-dom';
import { ChevronRight, Play, X } from 'lucide-react';
import { useWatchHistory } from '@/src/store/history/useWatchHistory';

const TYPE_LABELS: Record<string, string> = {
  movie: 'Film',
  tv: 'Serial TV',
  anime: 'Anime',
  donghua: 'Donghua',
};

export function ContinueWatchingRow() {
  const items = useWatchHistory((s) => s.items);
  const removeHistory = useWatchHistory((s) => s.removeHistory);

  if (!items || items.length === 0) return null;

  const recent = items.slice(0, 10);

  return (
    <section className="w-full space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            Lanjutkan Menonton
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Teruskan tontonan terakhir Anda tepat dari posisi terakhir
          </p>
        </div>
        <Link
          to="/watch-history"
          className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-zinc-300 transition hover:text-rose-400"
        >
          Lihat Semua
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {recent.map((item) => {
          const pct = Math.min(
            100,
            Math.max(8, Math.round(((item.watched || 0) / Math.max(1, item.duration || 1)) * 100)),
          );
          const epMeta =
            item.media_type === 'movie'
              ? 'Film'
              : item.season && item.episode
                ? `Musim ${item.season} · Ep ${item.episode}`
                : item.episode
                  ? `Episode ${item.episode}`
                  : TYPE_LABELS[item.media_type] || 'Serial';

          return (
            <div
              key={item.id}
              className="group relative w-[250px] shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#111116] transition duration-300 hover:border-rose-500/40 sm:w-[276px]"
            >
              <Link to={item.route} className="block">
                <div className="relative aspect-video w-full overflow-hidden bg-zinc-900">
                  {item.poster ? (
                    <img
                      src={item.poster}
                      alt={item.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-900 to-zinc-800 text-xs font-semibold text-zinc-400">
                      {item.title}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />

                  <div className="absolute inset-0 flex items-center justify-center opacity-0 transition duration-200 group-hover:opacity-100">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-r from-[#E11D48] to-[#F97316] text-white shadow-lg shadow-rose-600/40">
                      <Play className="ml-0.5 h-5 w-5 fill-current" />
                    </span>
                  </div>

                  <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
                    <div
                      className="h-full bg-gradient-to-r from-[#E11D48] to-[#F97316]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="p-3">
                  <p className="truncate text-sm font-semibold text-white group-hover:text-rose-400">
                    {item.title}
                  </p>
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-zinc-400">
                    <span>{epMeta}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{pct}%</span>
                  </div>
                </div>
              </Link>

              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  removeHistory(item.id);
                }}
                title="Hapus dari Lanjutkan Menonton"
                aria-label={`Hapus ${item.title} dari riwayat`}
                className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-zinc-300 opacity-0 backdrop-blur-sm transition hover:bg-rose-600 hover:text-white group-hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
