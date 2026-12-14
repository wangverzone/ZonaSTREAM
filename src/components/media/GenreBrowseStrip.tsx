import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

interface GenreTile {
  label: string;
  subtitle: string;
  to: string;
  accentFrom: string;
  accentTo: string;
}

const GENRE_TILES: GenreTile[] = [
  {
    label: 'Aksi',
    subtitle: 'Laga & adrenalin',
    to: '/discover/movies?with_genres=28',
    accentFrom: 'from-rose-600/30',
    accentTo: 'to-orange-600/10',
  },
  {
    label: 'Animasi & Anime',
    subtitle: 'Serial Jepang terpopuler',
    to: '/discover/anime',
    accentFrom: 'from-fuchsia-600/30',
    accentTo: 'to-rose-600/10',
  },
  {
    label: 'Donghua',
    subtitle: 'Kultivasi & fantasi',
    to: '/discover/donghua',
    accentFrom: 'from-amber-600/30',
    accentTo: 'to-orange-600/10',
  },
  {
    label: 'Petualangan',
    subtitle: 'Dunia luas & epik',
    to: '/discover/movies?with_genres=12',
    accentFrom: 'from-emerald-600/30',
    accentTo: 'to-teal-600/10',
  },
  {
    label: 'Fiksi Ilmiah',
    subtitle: 'Futuristik & antariksa',
    to: '/discover/movies?with_genres=878',
    accentFrom: 'from-sky-600/30',
    accentTo: 'to-indigo-600/10',
  },
  {
    label: 'Fantasi',
    subtitle: 'Sihir & legenda',
    to: '/discover/movies?with_genres=14',
    accentFrom: 'from-violet-600/30',
    accentTo: 'to-purple-600/10',
  },
  {
    label: 'Thriller',
    subtitle: 'Tegang & penuh misteri',
    to: '/discover/movies?with_genres=53',
    accentFrom: 'from-red-700/35',
    accentTo: 'to-zinc-900/20',
  },
  {
    label: 'Horor',
    subtitle: 'Suasana mencekam',
    to: '/discover/movies?with_genres=27',
    accentFrom: 'from-zinc-700/40',
    accentTo: 'to-rose-950/30',
  },
  {
    label: 'Drama',
    subtitle: 'Cerita menyentuh',
    to: '/discover/movies?with_genres=18',
    accentFrom: 'from-pink-600/30',
    accentTo: 'to-rose-700/10',
  },
  {
    label: 'Komedi',
    subtitle: 'Hiburan segar & ringan',
    to: '/discover/movies?with_genres=35',
    accentFrom: 'from-yellow-500/25',
    accentTo: 'to-orange-500/10',
  },
  {
    label: 'Romansa',
    subtitle: 'Kisah penuh perasaan',
    to: '/discover/movies?with_genres=10749',
    accentFrom: 'from-rose-500/30',
    accentTo: 'to-pink-600/10',
  },
  {
    label: 'Keluarga',
    subtitle: 'Tontonan segala usia',
    to: '/discover/movies?with_genres=10751',
    accentFrom: 'from-cyan-600/30',
    accentTo: 'to-emerald-600/10',
  },
];

export function GenreBrowseStrip() {
  return (
    <section className="w-full space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            Jelajahi Berdasarkan Genre
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Temukan tayangan sesuai suasana hati Anda dalam sekali klik
          </p>
        </div>
        <Link
          to="/discover/movies"
          className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-zinc-300 transition hover:text-rose-400"
        >
          Semua Kategori
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {GENRE_TILES.map((genre) => (
          <Link
            key={genre.label}
            to={genre.to}
            className={`group relative flex min-w-[168px] shrink-0 flex-col justify-between overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br ${genre.accentFrom} ${genre.accentTo} bg-[#111116] p-4 transition duration-200 hover:-translate-y-0.5 hover:border-white/25`}
          >
            <span className="text-sm font-bold tracking-tight text-white group-hover:text-rose-200">
              {genre.label}
            </span>
            <span className="mt-1 text-[11px] text-zinc-300/85">{genre.subtitle}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
