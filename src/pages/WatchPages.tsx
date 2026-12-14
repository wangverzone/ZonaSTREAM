import { useEffect, useState } from 'react';
import { useLocation, useParams, useSearchParams } from 'react-router-dom';
import { MultiServerPlayer } from '@/src/components/elements/player/MultiServerPlayer';
import { WatchDetail } from '@/src/components/elements/shared/WatchDetail';
import {
  fetchMediaDetail,
  fetchTvSeasonEpisodes,
  type StreamServerId,
} from '@/src/services/tmdb';
import { usePlayerState } from '@/src/store/player/usePlayerState';
import { useWatchHistory } from '@/src/store/history/useWatchHistory';
import { useWatchlistStore } from '@/src/store/watchlistStore';
import { useSiteStatusStore } from '@/src/store/siteStatusStore';
import { getMediaTitle, type IEpisodeItem, type IMedia } from '@/src/types/media';

function useHideLegacyGlobalPlayer() {
  const { setShouldShowPlayer, setIsMini } = usePlayerState();
  useEffect(() => {
    setShouldShowPlayer(false);
    setIsMini(false);
  }, [setShouldShowPlayer, setIsMini]);
}

function sanitizeNumericId(raw: string | undefined, fallback: string): string {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  return digits && Number(digits) > 0 ? digits : fallback;
}

function sanitizePositiveInt(raw: string | undefined, fallback = 1): number {
  const num = Number.parseInt(String(raw || ''), 10);
  return Number.isFinite(num) && num >= 1 ? num : fallback;
}

export const MovieWatchPage = () => {
  const params = useParams();
  const movieId = sanitizeNumericId(params.movieId, '693134');
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const serverParam = searchParams.get('server');
  const globalDefaultServer = useSiteStatusStore((s) => s.defaultServer);

  useHideLegacyGlobalPlayer();
  const upsertHistory = useWatchHistory((s) => s.upsertHistory);
  const advanceStatusOnWatch = useWatchlistStore((s) => s.advanceStatusOnWatch);

  const [movie, setMovie] = useState<IMedia | null>(null);
  const [recommendations, setRecommendations] = useState<IMedia[]>([]);

  useEffect(() => {
    let active = true;
    setMovie(null);
    setRecommendations([]);
    fetchMediaDetail('movie', movieId)
      .then((res) => {
        if (!active) return;
        setMovie(res.media);
        setRecommendations(res.recommendations);
      })
      .catch(() => {
        // ditangani secara aman tanpa mematahkan pemutar
      });
    return () => {
      active = false;
    };
  }, [movieId]);

  const titleStr = movie ? getMediaTitle(movie.title) : 'Memuat Film...';
  const trailerKey = movie?.trailer?.id || movie?.videos?.[0]?.key;

  useEffect(() => {
    if (!movie) return;
    upsertHistory({
      id: `movie-${movieId}`,
      media_id: String(movieId),
      media_type: 'movie',
      title: titleStr,
      poster: movie.backdropPath || movie.posterPath || '',
      route: `${location.pathname}${location.search}`,
      watched: 60,
      duration: (movie.duration || 120) * 60,
    });
    advanceStatusOnWatch({ ...movie, mediaType: 'movie' }, 1, 1);
  }, [
    movie,
    movieId,
    titleStr,
    location.pathname,
    location.search,
    upsertHistory,
    advanceStatusOnWatch,
  ]);

  const handleServerChange = (srv: StreamServerId) => {
    const next = new URLSearchParams(searchParams);
    next.set('server', srv);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-x-clip bg-[#050507]">
      <MultiServerPlayer
        tmdbId={movieId}
        mediaType="movie"
        title={titleStr}
        subtitle={
          movie?.tagline ||
          (movie?.releaseDate ? `Rilis ${String(movie.releaseDate).slice(0, 4)}` : undefined)
        }
        backdropUrl={movie?.backdropPath || movie?.posterPath}
        trailerKey={trailerKey}
        streamingUrl={movie?.streamingUrl}
        initialServer={serverParam}
        onServerChange={handleServerChange}
      />
      {movie ? (
        <WatchDetail
          media={movie}
          type="movie"
          provider={serverParam || globalDefaultServer || 'artplayer'}
          recommendations={recommendations}
        />
      ) : (
        <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-6 px-3 py-8 sm:px-6 xl:px-8">
          <div className="h-44 w-full animate-pulse rounded-2xl border border-white/[0.08] bg-[#0B0B10]" />
        </div>
      )}
    </div>
  );
};

const SeriesWatchView = ({ type }: { type: 'tv' | 'anime' | 'donghua' }) => {
  const params = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();

  const mediaId =
    type === 'tv'
      ? sanitizeNumericId(params.tvId, '94997')
      : type === 'donghua'
        ? sanitizeNumericId(params.donghuaId, '79481')
        : sanitizeNumericId(params.animeId, '209867');
  const seasonNum = sanitizePositiveInt(params.seasonId, 1);
  const episodeNum = sanitizePositiveInt(params.episodeId, 1);
  const serverParam = searchParams.get('server');
  const globalDefaultServer = useSiteStatusStore((s) => s.defaultServer);

  useHideLegacyGlobalPlayer();
  const upsertHistory = useWatchHistory((s) => s.upsertHistory);
  const countWatchedEpisodes = useWatchHistory((s) => s.countWatchedEpisodes);
  const advanceStatusOnWatch = useWatchlistStore((s) => s.advanceStatusOnWatch);

  const [media, setMedia] = useState<IMedia | null>(null);
  const [episodes, setEpisodes] = useState<IEpisodeItem[]>([]);
  const [recommendations, setRecommendations] = useState<IMedia[]>([]);

  useEffect(() => {
    let active = true;
    setMedia(null);
    setEpisodes([]);
    setRecommendations([]);

    fetchMediaDetail(type, mediaId)
      .then(async (res) => {
        if (!active) return;
        setMedia(res.media);
        setRecommendations(res.recommendations);

        const matchedSeason = res.media.seasons?.find((s) => s.seasonNumber === seasonNum);
        if (matchedSeason?.episodes && matchedSeason.episodes.length > 0) {
          setEpisodes(matchedSeason.episodes);
        } else {
          const eps = await fetchTvSeasonEpisodes(
            mediaId,
            seasonNum,
            res.media.backdropPath || res.media.posterPath,
            res.media.episodes,
            matchedSeason?.episodeCount || res.media.totalEpisodes || 12,
          );
          if (active) setEpisodes(eps);
        }
      })
      .catch(() => {
        // tetap pertahankan UI pemutar agar bebas crash
      });
    return () => {
      active = false;
    };
  }, [type, mediaId, seasonNum]);

  const currentEp = episodes.find((e) => e.episodeNumber === episodeNum);
  const prevEp = episodes.find((e) => e.episodeNumber === episodeNum - 1);
  const nextEp = episodes.find((e) => e.episodeNumber === episodeNum + 1);

  const basePath = type === 'tv' ? 'tv-shows' : type === 'donghua' ? 'donghua' : 'anime';
  const serverSuffix = serverParam ? `?server=${encodeURIComponent(serverParam)}` : '';
  const prevEpisodeUrl = prevEp
    ? `/${basePath}/${mediaId}/season/${seasonNum}/episode/${prevEp.episodeNumber}/watch${serverSuffix}`
    : undefined;
  const nextEpisodeUrl = nextEp
    ? `/${basePath}/${mediaId}/season/${seasonNum}/episode/${nextEp.episodeNumber}/watch${serverSuffix}`
    : undefined;

  const showTitle = media ? getMediaTitle(media.title) : 'Memuat Tayangan...';
  const playerTitle = `${showTitle} — Musim ${seasonNum} · Episode ${episodeNum}`;
  const playerSubtitle = currentEp?.title
    ? `${currentEp.title}${currentEp.runtime ? ` · ${currentEp.runtime} mnt` : ''}`
    : undefined;
  const trailerKey = media?.trailer?.id || media?.videos?.[0]?.key;

  useEffect(() => {
    if (!media) return;
    upsertHistory({
      id: `${type}-${mediaId}-s${seasonNum}-e${episodeNum}`,
      media_id: String(mediaId),
      media_type: type,
      title: showTitle,
      poster: currentEp?.stillPath || media.backdropPath || media.posterPath || '',
      route: `${location.pathname}${location.search}`,
      watched: 60,
      duration: (currentEp?.runtime || media.duration || 24) * 60,
      season: String(seasonNum),
      episode: String(episodeNum),
    });
    const watchedCount = Math.max(1, countWatchedEpisodes(type, mediaId));
    advanceStatusOnWatch(
      { ...media, mediaType: type },
      watchedCount,
      media.totalEpisodes || media.numberOfEpisodes || episodes.length,
    );
  }, [
    type,
    media,
    mediaId,
    seasonNum,
    episodeNum,
    showTitle,
    currentEp,
    episodes.length,
    location.pathname,
    location.search,
    upsertHistory,
    countWatchedEpisodes,
    advanceStatusOnWatch,
  ]);

  const handleServerChange = (srv: StreamServerId) => {
    const next = new URLSearchParams(searchParams);
    next.set('server', srv);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-x-clip bg-[#050507]">
      <MultiServerPlayer
        tmdbId={mediaId}
        mediaType={type}
        title={playerTitle}
        subtitle={playerSubtitle}
        backdropUrl={currentEp?.stillPath || media?.backdropPath || media?.posterPath}
        trailerKey={trailerKey}
        streamingUrl={currentEp?.streamingUrl || media?.streamingUrl}
        season={seasonNum}
        episode={episodeNum}
        initialServer={serverParam}
        prevEpisodeUrl={prevEpisodeUrl}
        nextEpisodeUrl={nextEpisodeUrl}
        onServerChange={handleServerChange}
      />
      {media ? (
        <WatchDetail
          media={media}
          type={type}
          episodes={episodes}
          seasonNumber={seasonNum}
          activeEpisodeNumber={episodeNum}
          provider={serverParam || globalDefaultServer || 'artplayer'}
          recommendations={recommendations}
        />
      ) : (
        <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-6 px-3 py-8 sm:px-6 xl:px-8">
          <div className="h-56 w-full animate-pulse rounded-2xl border border-white/[0.08] bg-[#0B0B10]" />
        </div>
      )}
    </div>
  );
};

export const TvWatchPage = () => <SeriesWatchView type="tv" />;
export const AnimeWatchPage = () => <SeriesWatchView type="anime" />;
export const DonghuaWatchPage = () => <SeriesWatchView type="donghua" />;
