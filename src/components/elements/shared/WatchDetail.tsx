import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Film, Star } from 'lucide-react';
import { Divider, Spacer } from '@/src/components/ui/nextui';
import { AspectRatio } from '@/src/components/elements/Primitives';
import { ListEpisodes } from '@/src/components/elements/shared/ListEpisodes';
import { ListStatusPicker } from '@/src/components/elements/shared/ListStatusPicker';
import { MediaList } from '@/src/components/media/MediaList';
import { GENRES_MOVIE, GENRES_TV, getRecommendations } from '@/src/data/catalog';
import type { IEpisodeItem, IMedia } from '@/src/types/media';
import { getMediaTitle } from '@/src/types/media';

interface WatchDetailProps {
  media: IMedia;
  type: 'movie' | 'tv' | 'anime' | 'donghua';
  episodes?: IEpisodeItem[];
  seasonNumber?: number;
  activeEpisodeNumber?: number;
  provider?: string;
  recommendations?: IMedia[];
}

export const WatchDetail = ({
  media,
  type,
  episodes,
  seasonNumber = 1,
  activeEpisodeNumber,
  provider,
  recommendations: propRecommendations,
}: WatchDetailProps) => {
  const { t } = useTranslation();
  const titleStr = getMediaTitle(media.title);
  const [posterErr, setPosterErr] = useState(false);

  useEffect(() => {
    setPosterErr(false);
  }, [media.posterPath, media.id]);

  const recommendations =
    propRecommendations && propRecommendations.length > 0
      ? propRecommendations
      : getRecommendations(type, media.id);

  const isAsianAnim = type === 'anime' || type === 'donghua';

  const genreNames: string[] = isAsianAnim
    ? media.genresAnime || media.genres || []
    : media.genres?.length
      ? media.genres
      : (media.genreIds || [])
          .map((gid) => (type === 'movie' ? GENRES_MOVIE[gid] : GENRES_TV[gid]))
          .filter(Boolean);

  const detailHref =
    type === 'movie'
      ? `/movies/${media.id}`
      : type === 'tv'
        ? `/tv-shows/${media.id}`
        : type === 'donghua'
          ? `/donghua/${media.id}/overview`
          : `/anime/${media.id}/overview`;

  const displayRating = media.voteAverage
    ? Number(media.voteAverage) > 10
      ? (Number(media.voteAverage) / 10).toFixed(1)
      : Number(media.voteAverage).toFixed(1)
    : null;

  return (
    <div className="relative z-10 mx-auto flex w-full max-w-screen-2xl flex-col gap-8 px-3 py-8 sm:px-6 xl:px-8">
      {/* Pemilih Musim & Daftar Episode untuk Serial TV, Anime, dan Donghua */}
      {type !== 'movie' &&
      ((episodes && episodes.length > 0) || (media.seasons && media.seasons.length > 0)) ? (
        <>
          <ListEpisodes
            type={type}
            id={media.id}
            episodes={episodes || []}
            seasons={media.seasons}
            seasonNumber={seasonNumber}
            activeEpisodeNumber={activeEpisodeNumber}
            provider={provider}
            fallbackBackdrop={media.backdropPath || media.posterPath}
          />
          <Divider className="bg-white/[0.08]" />
        </>
      ) : null}

      {/* Kartu Informasi Tayangan Bergaya Kaca Gelap */}
      <div className="rounded-2xl border border-white/10 bg-[#0B0B10]/90 p-5 shadow-[0_20px_60px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:p-6">
        <div className="flex flex-col gap-6 sm:flex-row">
          <Link to={detailHref} className="w-[144px] shrink-0 self-center sm:self-start">
            <AspectRatio
              ratio={2 / 3}
              className="overflow-hidden rounded-xl border border-white/10 bg-[#121218] shadow-[0_14px_34px_rgba(0,0,0,0.8)]"
            >
              {!posterErr && media.posterPath ? (
                <img
                  src={media.posterPath}
                  alt={titleStr}
                  referrerPolicy="no-referrer"
                  onError={() => setPosterErr(true)}
                  className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#1C1217] via-[#101016] to-[#050507] p-3 text-center">
                  <Film className="h-7 w-7 text-rose-500/60" />
                  <span className="line-clamp-2 text-[11px] font-semibold text-zinc-400">
                    {titleStr}
                  </span>
                </div>
              )}
            </AspectRatio>
          </Link>

          <div className="flex flex-1 flex-col gap-3.5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <Link to={detailHref}>
                  <h2 className="text-2xl font-black tracking-tight text-white transition-colors hover:text-[#FB7185]">
                    {titleStr}
                  </h2>
                </Link>
                {media.tagline ? (
                  <p className="text-sm italic text-white/55">“{media.tagline}”</p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {displayRating ? (
                  <span className="inline-flex items-center gap-1.5 text-sm font-extrabold tabular-nums text-amber-300">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    {displayRating}
                  </span>
                ) : null}

                <ListStatusPicker media={media} type={type} size="sm" />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-zinc-400">
              {media.releaseDate ? (
                <span className="tabular-nums text-zinc-200">
                  {String(media.releaseDate).slice(0, 4)}
                </span>
              ) : null}
              {media.duration ? (
                <>
                  {media.releaseDate ? <span aria-hidden="true">·</span> : null}
                  <span className="tabular-nums text-zinc-200">{media.duration} mnt</span>
                </>
              ) : null}
              {genreNames.length > 0 ? (
                <>
                  {media.releaseDate || media.duration ? <span aria-hidden="true">·</span> : null}
                  <span className="text-rose-300/90">{genreNames.join(' · ')}</span>
                </>
              ) : null}
            </div>

            {media.overview ? (
              <p className="max-w-4xl text-sm leading-relaxed text-white/75">{media.overview}</p>
            ) : null}
          </div>
        </div>
      </div>

      {/* Rekomendasi & Tayangan Serupa */}
      <div>
        <MediaList
          items={recommendations}
          listName={t('you-may-also-like') || 'Rekomendasi Tayangan Serupa'}
          listType="slider-card"
          navigationButtons
        />
      </div>
      <Spacer y={8} />
    </div>
  );
};

export default WatchDetail;
