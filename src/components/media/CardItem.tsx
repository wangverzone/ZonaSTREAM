import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { Check, Film, Play, Plus, Star } from 'lucide-react';
import { Button, Card, CardBody, CardFooter, Progress } from '@/src/components/ui/nextui';
import { AspectRatio } from '@/src/components/elements/Primitives';
import { useSoraSettings } from '@/src/hooks/useLocalStorage';
import { useWatchlistStore } from '@/src/store/watchlistStore';
import type { IHistoryItem, IMedia } from '@/src/types/media';
import { getMediaTitle } from '@/src/types/media';
import { GENRES_MOVIE, GENRES_TV } from '@/src/data/catalog';

export interface ICardItemProps {
  item: IMedia;
  linkTo?: string;
  isCoverCard?: boolean;
  isEpisodeCard?: boolean;
  isSliderCard?: boolean;
  genresMovie?: { [id: string]: string };
  genresTv?: { [id: string]: string };
  viewTypeOverride?: 'card' | 'detail' | 'table';
}

export function getItemLink(item: IMedia): string {
  if (item.mediaType === 'people') return `/people/${item.id}`;
  if (item.mediaType === 'tv') return `/tv-shows/${item.id}`;
  if (item.mediaType === 'anime') return `/anime/${item.id}/overview`;
  if (item.mediaType === 'donghua') return `/donghua/${item.id}/overview`;
  return `/movies/${item.id}`;
}

export function getQuickWatchLink(item: IMedia): string {
  if (item.mediaType === 'tv') return `/tv-shows/${item.id}/season/1/episode/1/watch?server=server1`;
  if (item.mediaType === 'anime') return `/anime/${item.id}/season/1/episode/1/watch?server=server1`;
  if (item.mediaType === 'donghua') return `/donghua/${item.id}/season/1/episode/1/watch?server=server1`;
  return `/movies/${item.id}/watch?server=server1`;
}

function getCategoryShort(mediaType?: string) {
  if (mediaType === 'tv') return 'Serial TV';
  if (mediaType === 'anime') return 'Anime';
  if (mediaType === 'donghua') return 'Donghua';
  if (mediaType === 'people') return 'Pemeran';
  return 'Film';
}

export function formatTmdbScore(voteAverage?: number): string | null {
  if (!voteAverage || voteAverage <= 0) return null;
  if (voteAverage > 10) return (voteAverage / 10).toFixed(1);
  return Number(voteAverage).toFixed(1);
}

const PosterFallback = ({ title }: { title: string }) => (
  <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#1C1217] via-[#101016] to-[#050507] p-4 text-center">
    <Film size={28} className="text-[#E11D48]/60" />
    <span className="line-clamp-2 text-xs font-semibold text-zinc-400">{title}</span>
  </div>
);

export const CardItem = ({
  item,
  linkTo,
  isCoverCard = false,
  isEpisodeCard = false,
  isSliderCard = false,
  genresMovie = GENRES_MOVIE,
  genresTv = GENRES_TV,
  viewTypeOverride,
}: ICardItemProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { listViewType } = useSoraSettings();
  const { toggleWatchlist, isInWatchlist } = useWatchlistStore();
  const [imgFailed, setImgFailed] = useState(false);

  const viewMode = isSliderCard ? 'card' : viewTypeOverride || listViewType.value || 'card';
  const titleItem = getMediaTitle(item.title);
  const href = linkTo || getItemLink(item);
  const poster = item.posterPath || item.backdropPath;
  const saved = isInWatchlist(item.id, item.mediaType);

  useEffect(() => {
    setImgFailed(false);
  }, [poster, item.backdropPath]);

  const genreNames: string[] =
    item.mediaType === 'anime' || item.mediaType === 'donghua'
      ? item.genresAnime || item.genres || []
      : item.genres && item.genres.length > 0
        ? item.genres
        : (item.genreIds || [])
            .map((gid) => (item.mediaType === 'movie' ? genresMovie[gid] : genresTv[gid]))
            .filter(Boolean);

  const ratingLabel = formatTmdbScore(item.voteAverage);
  const releaseYear = item.releaseDate ? String(item.releaseDate).slice(0, 4) : '';

  const handleWatchlistClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWatchlist(item);
  };

  const handleQuickPlayClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    navigate(getQuickWatchLink(item));
  };

  /* Cover Card (Koleksi Pilihan) */
  if (isCoverCard) {
    return (
      <Link to={href} className="group block w-[280px] sm:w-[350px] md:w-[400px]">
        <Card
          isPressable
          shadow="none"
          className="w-full overflow-hidden rounded-xl border border-white/10 bg-[#0B0B10] transition-all duration-300 group-hover:-translate-y-1 group-hover:border-[#E11D48]/55 group-hover:shadow-[0_18px_45px_-14px_rgba(225,29,72,0.45)]"
        >
          <CardBody className="p-0">
            <AspectRatio ratio={16 / 9} className="w-full overflow-hidden bg-[#121218]">
              {!imgFailed && (item.backdropPath || poster) ? (
                <img
                  src={item.backdropPath || poster}
                  alt={titleItem}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                />
              ) : (
                <PosterFallback title={titleItem} />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#050507]/95 via-[#050507]/30 to-transparent" />
            </AspectRatio>
          </CardBody>
          <CardFooter className="absolute bottom-0 left-0 right-0 px-4 py-3.5">
            <h5 className="line-clamp-1 text-base font-bold text-white transition-colors group-hover:text-[#FB7185]">
              {titleItem}
            </h5>
          </CardFooter>
        </Card>
      </Link>
    );
  }

  /* People Card */
  if (item.mediaType === 'people') {
    const subtext =
      item.character ||
      item.job ||
      (item.knownFor && item.knownFor.length > 0
        ? item.knownFor.map((k) => getMediaTitle(k.title)).join(', ')
        : '');

    return (
      <Link to={href} className="group block w-[160px]">
        <Card
          isPressable
          shadow="none"
          className="h-full w-full overflow-hidden rounded-xl border border-white/10 bg-[#0B0B10] transition-all duration-300 group-hover:-translate-y-1 group-hover:border-[#E11D48]/50 group-hover:shadow-[0_16px_38px_-14px_rgba(225,29,72,0.4)]"
        >
          <CardBody className="p-0">
            <AspectRatio ratio={2 / 3} className="w-full overflow-hidden bg-[#121218]">
              {!imgFailed && poster ? (
                <img
                  src={poster}
                  alt={titleItem}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                />
              ) : (
                <PosterFallback title={titleItem} />
              )}
            </AspectRatio>
          </CardBody>
          <CardFooter className="flex flex-col items-start gap-0.5 px-3 py-2.5 text-left">
            <h5 className="line-clamp-1 text-sm font-semibold text-white transition-colors group-hover:text-[#FB7185]">
              {titleItem}
            </h5>
            {subtext ? <p className="line-clamp-1 text-xs text-zinc-400">{subtext}</p> : null}
          </CardFooter>
        </Card>
      </Link>
    );
  }

  /* Table View */
  if (viewMode === 'table') {
    return (
      <Link to={href} className="group block w-full">
        <Card
          isPressable
          shadow="none"
          className="flex h-[168px] w-full flex-row overflow-hidden rounded-xl border border-white/10 bg-[#0B0B10] transition-all duration-300 group-hover:border-[#E11D48]/55 group-hover:shadow-[0_16px_42px_-16px_rgba(225,29,72,0.4)]"
        >
          <div className="h-full w-[114px] shrink-0 overflow-hidden bg-[#121218]">
            {!imgFailed && poster ? (
              <img
                src={poster}
                alt={titleItem}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            ) : (
              <PosterFallback title={titleItem} />
            )}
          </div>
          <div className="flex flex-1 flex-col justify-between overflow-hidden p-4">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-start justify-between gap-3">
                <h4 className="line-clamp-1 text-base font-bold text-white transition-colors group-hover:text-[#FB7185] sm:text-lg">
                  {titleItem}
                </h4>
                {ratingLabel ? (
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-amber-400 tabular-nums">
                    <Star size={13} className="fill-amber-400" />
                    {ratingLabel}
                  </span>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-400">
                <span className="font-semibold text-[#F97316]">{getCategoryShort(item.mediaType)}</span>
                {releaseYear ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{releaseYear}</span>
                  </>
                ) : null}
                {genreNames.slice(0, 3).map((g) => (
                  <span key={g} className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true">·</span>
                    <span>{g}</span>
                  </span>
                ))}
              </div>
            </div>
            {item.overview ? (
              <p className="line-clamp-2 text-xs text-zinc-400 sm:text-sm">{item.overview}</p>
            ) : null}
          </div>
        </Card>
      </Link>
    );
  }

  /* Detail View */
  if (viewMode === 'detail') {
    return (
      <Link to={href} className="group block w-full">
        <Card
          isPressable
          shadow="none"
          className="flex h-[230px] w-full flex-row overflow-hidden rounded-xl border border-white/10 bg-[#0B0B10] transition-all duration-300 group-hover:border-[#E11D48]/55 group-hover:shadow-[0_18px_46px_-16px_rgba(225,29,72,0.4)]"
        >
          <div className="relative h-full w-[154px] shrink-0 overflow-hidden bg-[#121218]">
            {!imgFailed && poster ? (
              <img
                src={poster}
                alt={titleItem}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            ) : (
              <PosterFallback title={titleItem} />
            )}
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/95 via-black/55 to-transparent p-2.5">
              <h5 className="line-clamp-2 text-sm font-bold text-white">{titleItem}</h5>
            </div>
          </div>
          <div className="flex flex-1 flex-col justify-between p-4">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                <span className="font-semibold text-[#F97316]">{getCategoryShort(item.mediaType)}</span>
                {ratingLabel ? (
                  <span className="inline-flex items-center gap-1 font-bold text-amber-400 tabular-nums">
                    <Star size={12} className="fill-amber-400" />
                    {ratingLabel}
                  </span>
                ) : null}
              </div>
              {item.overview ? (
                <p className="line-clamp-4 text-xs leading-relaxed text-zinc-300">
                  {item.overview}
                </p>
              ) : null}
            </div>
            <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
              <div className="flex flex-wrap items-center gap-1.5">
                {releaseYear ? <span className="tabular-nums">{releaseYear}</span> : null}
                {genreNames.slice(0, 2).map((g) => (
                  <span key={g} className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true">·</span>
                    <span>{g}</span>
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={handleWatchlistClick}
                aria-label={saved ? 'Hapus dari Daftar Tonton' : 'Tambah ke Daftar Tonton'}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-white/15"
              >
                {saved ? <Check size={12} className="text-emerald-400" /> : <Plus size={12} />}
                <span>{saved ? 'Tersimpan' : 'Daftar Tonton'}</span>
              </button>
            </div>
          </div>
        </Card>
      </Link>
    );
  }

  /* Default Premium Cinema Interactive Poster Card */
  return (
    <Link
      to={href}
      className={
        isSliderCard
          ? 'group relative block w-[166px] sm:w-[186px] md:w-[202px] lg:w-[214px]'
          : 'group relative block w-full'
      }
    >
      <div className="relative h-full w-full overflow-hidden rounded-xl border border-white/10 bg-[#0B0B10] transition-all duration-300 ease-out group-hover:-translate-y-1.5 group-hover:border-[#E11D48]/60 group-hover:shadow-[0_22px_52px_-12px_rgba(225,29,72,0.5)]">
        {/* Poster Container */}
        <div className="relative overflow-hidden">
          <AspectRatio ratio={2 / 3} className="w-full overflow-hidden bg-[#121218]">
            {!imgFailed && poster ? (
              <img
                src={poster}
                alt={titleItem}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.08]"
              />
            ) : (
              <PosterFallback title={titleItem} />
            )}
          </AspectRatio>

          {/* Subtle Permanent Bottom Scrim */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-[#050507] via-[#050507]/35 to-transparent" />

          {/* Episode Badge (if recent episode) */}
          {isEpisodeCard && item.episodeNumber ? (
            <span className="absolute left-2.5 top-2.5 z-10 rounded-md bg-gradient-to-r from-[#E11D48] to-[#F97316] px-2 py-0.5 text-[11px] font-bold text-white shadow-lg">
              {t('ep')} {item.episodeNumber}
            </span>
          ) : null}

          {/* Hover Cinema Overlay: Center Glowing Play Button + Quick Watchlist + Metadata */}
          <div className="absolute inset-0 z-10 flex flex-col justify-between bg-gradient-to-t from-[#050507]/95 via-[#050507]/50 to-[#050507]/25 p-3 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
            {/* Top Row: TMDB Gold Score & Watchlist Quick Toggle */}
            <div className="flex items-center justify-between gap-2">
              {ratingLabel ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-black/70 px-2 py-0.5 text-[11px] font-bold text-amber-400 backdrop-blur-md tabular-nums">
                  <Star size={11} className="fill-amber-400 text-amber-400" />
                  {ratingLabel}
                </span>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={handleWatchlistClick}
                title={saved ? 'Hapus dari Daftar Tonton' : '+ Daftar Tonton'}
                aria-label={saved ? 'Hapus dari Daftar Tonton' : '+ Daftar Tonton'}
                className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border backdrop-blur-md transition-transform duration-200 hover:scale-110 ${
                  saved
                    ? 'border-emerald-400/60 bg-emerald-500/85 text-white shadow-[0_0_16px_rgba(16,185,129,0.5)]'
                    : 'border-white/25 bg-black/65 text-white hover:border-white/60 hover:bg-white/20'
                }`}
              >
                {saved ? <Check size={14} strokeWidth={3} /> : <Plus size={15} strokeWidth={2.5} />}
              </button>
            </div>

            {/* Center Glowing Circular Play Button */}
            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={handleQuickPlayClick}
                aria-label={`Putar ${titleItem}`}
                className="flex h-13 w-13 scale-90 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-[#E11D48] to-[#F97316] text-white shadow-[0_0_32px_rgba(225,29,72,0.85)] ring-4 ring-white/15 transition-transform duration-200 group-hover:scale-100 hover:brightness-110"
              >
                <Play size={22} className="ml-0.5 fill-white" />
              </button>
            </div>

            {/* Bottom Quick Watchlist CTA + Year */}
            <div className="flex items-center justify-between gap-1.5 text-[11px] font-semibold text-zinc-200">
              <span className="tabular-nums text-zinc-300">
                {releaseYear || getCategoryShort(item.mediaType)}
              </span>
              <button
                type="button"
                onClick={handleWatchlistClick}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-white/20 bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-md transition hover:bg-white/20"
              >
                {saved ? <Check size={10} className="text-emerald-400" /> : <Plus size={10} />}
                <span>{saved ? 'Tersimpan' : 'Daftar Tonton'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Clean Unboxed Footer Metadata */}
        <div className="flex flex-col items-start gap-1 px-3 py-2.5 text-left">
          <h5 className="line-clamp-1 w-full text-sm font-bold text-white transition-colors group-hover:text-[#FB7185]">
            {titleItem}
          </h5>
          <div className="flex w-full items-center justify-between gap-2 text-xs text-zinc-400">
            <span className="truncate">
              {releaseYear || getCategoryShort(item.mediaType)}
              {genreNames[0] ? ` · ${genreNames[0]}` : ''}
            </span>
            {ratingLabel ? (
              <span className="inline-flex shrink-0 items-center gap-0.5 font-bold text-amber-400 tabular-nums">
                <Star size={11} className="fill-amber-400" />
                {ratingLabel}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </Link>
  );
};

export const HistoryItem = ({
  item,
  onRemove,
}: {
  item: IHistoryItem;
  onRemove?: (id: string) => void;
}) => {
  const { t } = useTranslation();
  const [imgFailed, setImgFailed] = useState(false);
  const pct = item.duration > 0 ? Math.min(100, Math.round((item.watched / item.duration) * 100)) : 0;
  const separator = item.route.includes('?') ? '&' : '?';
  const resumeHref = `${item.route}${separator}t=${Math.floor(item.watched)}`;

  const formatDuration = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const secs = Math.floor(sec % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <Card
      shadow="none"
      className="group relative flex w-full flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0B0B10] transition-all duration-300 hover:border-[#E11D48]/60 hover:shadow-[0_16px_42px_-14px_rgba(225,29,72,0.45)]"
    >
      <Link to={resumeHref} className="block w-full">
        <AspectRatio ratio={16 / 9} className="relative w-full overflow-hidden bg-[#121218]">
          {!imgFailed && item.poster ? (
            <img
              src={item.poster}
              alt={item.title}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <PosterFallback title={item.title} />
          )}
          <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#E11D48] to-[#F97316] text-white shadow-[0_0_28px_rgba(225,29,72,0.75)]">
              <Play size={20} className="ml-0.5 fill-white" />
            </div>
          </div>
          <div className="absolute bottom-2 right-2 rounded-md bg-black/80 px-2 py-0.5 text-[11px] font-medium text-zinc-100 tabular-nums backdrop-blur-sm">
            {formatDuration(item.watched)} / {formatDuration(item.duration)}
          </div>
        </AspectRatio>
        <Progress value={pct} color="primary" size="sm" className="rounded-none" />
      </Link>
      <CardFooter className="flex items-center justify-between gap-2 px-3.5 py-3">
        <div className="min-w-0 flex-1">
          <Link to={resumeHref}>
            <h5 className="line-clamp-1 text-sm font-semibold text-white transition-colors hover:text-[#FB7185]">
              {item.title}
            </h5>
          </Link>
          <p className="mt-0.5 text-xs text-zinc-400">
            {getCategoryShort(item.media_type)}
            {item.season ? ` · Musim ${item.season}` : ''}
            {item.episode ? ` · Eps ${item.episode}` : ''}
            {' · '}
            {dayjs(item.updated_at).format('DD MMM YYYY')}
          </p>
        </div>
        {onRemove ? (
          <Button
            size="sm"
            variant="light"
            color="danger"
            onPress={() => onRemove(item.id)}
            aria-label={t('remove') || 'Hapus'}
          >
            ✕
          </Button>
        ) : null}
      </CardFooter>
    </Card>
  );
};

export default CardItem;
