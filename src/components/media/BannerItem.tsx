import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Play, Info, Star, Plus, Check } from 'lucide-react';
import { Button } from '@/src/components/ui/nextui';
import { useSoraSettings } from '@/src/hooks/useLocalStorage';
import { useWatchlistStore } from '@/src/store/watchlistStore';
import type { IMedia, Title } from '@/src/types/media';
import { getMediaTitle } from '@/src/types/media';
import { GENRES_MOVIE, GENRES_TV } from '@/src/data/catalog';
import VolumeOff from '@/src/assets/icons/VolumeOffIcon';
import VolumeUp from '@/src/assets/icons/VolumeUpIcon';

interface IBannerItemProps {
  active?: boolean;
  backdropPath: string;
  genreIds?: number[];
  genres?: string[];
  genresAnime?: string[];
  genresMovie?: { [id: string]: string };
  genresTv?: { [id: string]: string };
  id: number | string;
  mediaType?: 'movie' | 'tv' | 'anime' | 'donghua' | 'people';
  overview?: string;
  posterPath: string;
  releaseDate?: string | number;
  title: string | Title;
  trailer?: IMedia['trailer'];
  voteAverage?: number;
  isCompact?: boolean;
}

const getDetailPath = (mediaType: string | undefined, id: number | string) => {
  if (mediaType === 'tv') return `/tv-shows/${id}`;
  if (mediaType === 'anime') return `/anime/${id}/overview`;
  if (mediaType === 'donghua') return `/donghua/${id}/overview`;
  return `/movies/${id}`;
};

const getQuickWatchPath = (mediaType: string | undefined, id: number | string) => {
  if (mediaType === 'tv') return `/tv-shows/${id}/season/1/episode/1/watch?server=server1`;
  if (mediaType === 'anime') return `/anime/${id}/season/1/episode/1/watch?server=server1`;
  if (mediaType === 'donghua') return `/donghua/${id}/season/1/episode/1/watch?server=server1`;
  return `/movies/${id}/watch?server=server1`;
};

function formatHeroRating(voteAverage?: number): string | null {
  if (!voteAverage || voteAverage <= 0) return null;
  if (voteAverage > 10) return (voteAverage / 10).toFixed(1);
  return Number(voteAverage).toFixed(1);
}

export const BannerItem = ({
  active,
  backdropPath,
  genreIds,
  genres: propGenres,
  genresAnime,
  genresMovie = GENRES_MOVIE,
  genresTv = GENRES_TV,
  id,
  mediaType,
  overview,
  posterPath,
  releaseDate,
  title,
  trailer,
  voteAverage,
  isCompact = false,
}: IBannerItemProps) => {
  const { isPlayTrailer, isMutedTrailer } = useSoraSettings();
  const { toggleWatchlist, isInWatchlist } = useWatchlistStore();

  const [showTrailer, setShowTrailer] = useState(false);
  const [backdropErr, setBackdropErr] = useState(false);

  useEffect(() => {
    setBackdropErr(false);
  }, [backdropPath, posterPath]);

  const titleItem = getMediaTitle(title);
  const saved = isInWatchlist(id, mediaType);
  const score = formatHeroRating(voteAverage);
  const year = releaseDate ? String(releaseDate).slice(0, 4) : '';

  useEffect(() => {
    if (!active || !isPlayTrailer.value || !trailer?.id) {
      setShowTrailer(false);
      return;
    }
    const timer = setTimeout(() => setShowTrailer(true), 2800);
    return () => clearTimeout(timer);
  }, [active, isPlayTrailer.value, trailer?.id]);

  const resolvedGenres =
    propGenres && propGenres.length > 0
      ? propGenres.slice(0, 2)
      : mediaType === 'anime' || mediaType === 'donghua'
        ? (genresAnime || []).slice(0, 2)
        : (genreIds || [])
            .slice(0, 2)
            .map((gid) => (mediaType === 'movie' ? genresMovie[gid] : genresTv[gid]))
            .filter(Boolean);

  const handleToggleWatchlist = () => {
    toggleWatchlist({
      id,
      title,
      posterPath,
      backdropPath,
      mediaType: mediaType || 'movie',
      releaseDate,
      voteAverage,
      overview,
      genreIds,
      genres: resolvedGenres,
      genresAnime,
    });
  };

  const heroImage = !backdropErr ? backdropPath || posterPath : '';
  const primaryGenre = resolvedGenres[0] || '';

  return (
    <div
      className={`relative w-full overflow-hidden bg-[#050507] ${
        isCompact
          ? 'h-[52vh] min-h-[380px] max-h-[540px] rounded-2xl'
          : 'h-[78vh] min-h-[540px] max-h-[860px] sm:h-[82vh]'
      }`}
    >
      {/* Full-Bleed Cinematic Backdrop */}
      <div className="absolute inset-0 overflow-hidden">
        {showTrailer && trailer?.id ? (
          <iframe
            title={`${titleItem} trailer`}
            src={`https://www.youtube.com/embed/${trailer.id}?autoplay=1&mute=${isMutedTrailer.value ? 1 : 0}&controls=0&loop=1&playlist=${trailer.id}&modestbranding=1`}
            className="pointer-events-none h-full w-full scale-125 object-cover opacity-75"
            allow="autoplay; encrypted-media"
          />
        ) : heroImage ? (
          <img
            src={heroImage}
            alt={titleItem}
            referrerPolicy="no-referrer"
            onError={() => setBackdropErr(true)}
            className={`h-full w-full object-cover object-center transition-transform duration-[6500ms] ease-out ${
              active ? 'scale-[1.04]' : 'scale-100'
            }`}
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-[#230B14] via-[#0B0B12] to-[#050507]" />
        )}

        {/* Multi-Layered Cinema Vignette (Bottom, Left & Soft Top Scrim) */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#050507] via-[#050507]/72 via-42% to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[72%] bg-gradient-to-t from-[#050507] via-[#050507]/68 via-36% to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#050507]/75 via-[#050507]/25 to-transparent" />
      </div>

      {/* Hero Editorial Overlay — Clean Netflix / Apple TV+ Composition */}
      <div className="relative z-10 mx-auto flex h-full w-full max-w-[1600px] items-end px-5 pb-16 pt-24 sm:px-10 sm:pb-20 sm:pt-28 lg:px-14">
        <div className="flex max-w-2xl flex-col items-start gap-3.5">
          {/* Judul Film Besar & Tegas (Plus Jakarta Sans) */}
          <motion.h1
            key={`title-${id}-${active}`}
            initial={{ opacity: 0, y: 18 }}
            animate={active ? { opacity: 1, y: 0 } : { opacity: 0.7, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="font-display line-clamp-2 text-balance text-3xl font-extrabold tracking-tight text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.8)] sm:text-5xl lg:text-6xl"
          >
            {titleItem}
          </motion.h1>

          {/* Info Sebaris Bersih Tanpa Kotak Lencana Kaku: ★ 6.2 • 2026 • Komedi */}
          <motion.div
            key={`meta-${id}-${active}`}
            initial={{ opacity: 0, y: 10 }}
            animate={active ? { opacity: 1, y: 0 } : { opacity: 0.7, y: 0 }}
            transition={{ duration: 0.35, delay: 0.04 }}
            className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-medium text-zinc-200 sm:text-[15px]"
          >
            {score ? (
              <span className="inline-flex items-center gap-1 font-semibold text-amber-400 tabular-nums">
                <Star size={15} className="fill-amber-400 text-amber-400" />
                {score}
              </span>
            ) : null}
            {year ? (
              <>
                {score ? (
                  <span aria-hidden="true" className="text-white/40">
                    •
                  </span>
                ) : null}
                <span className="tabular-nums text-zinc-200">{year}</span>
              </>
            ) : null}
            {primaryGenre ? (
              <>
                {score || year ? (
                  <span aria-hidden="true" className="text-white/40">
                    •
                  </span>
                ) : null}
                <span className="text-zinc-200">{primaryGenre}</span>
              </>
            ) : null}
          </motion.div>

          {/* Sinopsis Ringkas Maksimal 2 Baris */}
          {overview ? (
            <motion.p
              key={`overview-${id}-${active}`}
              initial={{ opacity: 0, y: 12 }}
              animate={active ? { opacity: 1, y: 0 } : { opacity: 0.7, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08 }}
              className="line-clamp-2 max-w-xl text-sm leading-relaxed text-zinc-200/90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)] sm:text-[15px]"
            >
              {overview}
            </motion.p>
          ) : null}

          {/* Tombol Aksi Eksklusif: Putih Bersih Teks Hitam + Kaca Transparan */}
          <motion.div
            key={`cta-${id}-${active}`}
            initial={{ opacity: 0, y: 14 }}
            animate={active ? { opacity: 1, y: 0 } : { opacity: 0.7, y: 0 }}
            transition={{ duration: 0.45, delay: 0.12 }}
            className="mt-2 flex flex-wrap items-center gap-3"
          >
            <Link
              to={getQuickWatchPath(mediaType, id)}
              className="inline-flex h-12 items-center gap-2.5 rounded-xl bg-white px-7 text-sm font-bold text-black shadow-[0_12px_34px_rgba(0,0,0,0.45)] transition-all duration-200 hover:scale-[1.02] hover:bg-zinc-100 sm:text-[15px]"
            >
              <Play size={18} className="fill-black text-black" />
              <span className="whitespace-nowrap">Putar</span>
            </Link>

            <button
              type="button"
              onClick={handleToggleWatchlist}
              className={`inline-flex h-12 cursor-pointer items-center gap-2 rounded-xl border px-6 text-sm font-semibold backdrop-blur-xl transition-all duration-200 sm:text-[15px] ${
                saved
                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-100'
                  : 'border-white/25 bg-white/10 text-white hover:border-white/40 hover:bg-white/20'
              }`}
            >
              {saved ? <Check size={17} /> : <Plus size={18} />}
              <span className="whitespace-nowrap">
                {saved ? 'Di Daftar Saya' : 'Daftar Saya'}
              </span>
            </button>

            <Link
              to={getDetailPath(mediaType, id)}
              aria-label={`Detail lengkap ${titleItem}`}
              title="Detail Tayangan"
              className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-white/20 bg-black/40 text-white/90 backdrop-blur-xl transition-all duration-200 hover:border-white/40 hover:bg-white/15 hover:text-white"
            >
              <Info size={18} />
            </Link>

            {trailer?.id && isPlayTrailer.value ? (
              <Button
                isIconOnly
                variant="flat"
                radius="full"
                size="lg"
                onPress={() => isMutedTrailer.set(!isMutedTrailer.value)}
                aria-label="Bisukan atau aktifkan suara trailer"
                className="h-12 w-12 border border-white/20 bg-black/45 text-white backdrop-blur-xl hover:bg-white/15"
              >
                {isMutedTrailer.value ? <VolumeOff /> : <VolumeUp />}
              </Button>
            ) : null}
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default BannerItem;
