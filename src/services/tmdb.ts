import { toast } from 'sonner';
import type {
  IEpisodeItem,
  IMedia,
  IPersonCredit,
  IPersonDetail,
  ISeasonSummary,
  IVideoItem,
} from '@/src/types/media';
import {
  ALL_TRENDING,
  ANIME_LIST,
  DONGHUA_LIST,
  GENRES_MOVIE,
  GENRES_TV,
  MOVIES,
  PEOPLE_AS_MEDIA,
  TV_SHOWS,
  getMediaById as getFallbackMediaById,
  getPersonById as getFallbackPersonById,
  getRecommendations as getFallbackRecommendations,
} from '@/src/data/catalog';

export const TMDB_POSTER_BASE = 'https://image.tmdb.org/t/p/w500';
export const TMDB_BACKDROP_BASE = 'https://image.tmdb.org/t/p/original';

export function tmdbPoster(path?: string | null): string | undefined {
  if (!path) return undefined;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${TMDB_POSTER_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

export function tmdbBackdrop(path?: string | null): string | undefined {
  if (!path) return undefined;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${TMDB_BACKDROP_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

/* ─── Multi-Server Embed URL Builder + Direct ArtPlayer HD ─────────────────── */
export type StreamServerId = 'artplayer' | 'server1' | 'server2' | 'server3' | 'server4';

export interface StreamServerOption {
  id: StreamServerId;
  label: string;
  tag: string;
  providerName: string;
  description: string;
}

export const STREAM_SERVERS: StreamServerOption[] = [
  {
    id: 'artplayer',
    label: 'Server ArtPlayer HD',
    tag: 'ArtPlayer',
    providerName: 'Direct HLS',
    description: 'Pemutar internal bebas blokir sandbox dengan kontrol gaya & warna subtitle lengkap',
  },
  {
    id: 'server1',
    label: 'Server 1 (Utama)',
    tag: 'Server 1',
    providerName: 'VidSrc SH',
    description: 'Server embed utama untuk film, serial TV, anime, dan donghua (buka di tab penuh)',
  },
  {
    id: 'server2',
    label: 'Server 2 (Cepat)',
    tag: 'Server 2',
    providerName: 'VidLink Pro',
    description: 'Pemutar cepat dengan dukungan subtitle multi-bahasa otomatis',
  },
  {
    id: 'server3',
    label: 'Server 3 (Cadangan)',
    tag: 'Server 3',
    providerName: '2Embed',
    description: 'Server alternatif cadangan apabila server 1 atau 2 sedang sibuk',
  },
  {
    id: 'server4',
    label: 'Server 4 (HD Plus)',
    tag: 'Server 4',
    providerName: 'VidFast Pro',
    description: 'Server streaming adaptif cepat dengan pilihan kualitas HD otomatis',
  },
];

export function buildEmbedUrl({
  server,
  mediaType,
  tmdbId,
  season = 1,
  episode = 1,
}: {
  server: StreamServerId;
  mediaType: 'movie' | 'tv' | 'anime' | 'donghua';
  tmdbId: string | number;
  season?: number;
  episode?: number;
}): string | null {
  if (server === 'artplayer') return null;

  const cleanId = String(tmdbId).replace(/[^\d]/g, '');
  if (!cleanId || Number(cleanId) <= 0) return null;
  const safeSeason = Math.max(1, Math.floor(Number(season) || 1));
  const safeEpisode = Math.max(1, Math.floor(Number(episode) || 1));

  if (mediaType === 'movie') {
    if (server === 'server1') {
      return `https://vidsrc.sh/embed/movie/${cleanId}`;
    }
    if (server === 'server2') {
      return `https://vidlink.pro/movie/${cleanId}`;
    }
    if (server === 'server4') {
      return `https://vidfast.pro/movie/${cleanId}`;
    }
    return `https://www.2embed.cc/embed/${cleanId}`;
  }

  // Serial TV, Anime, dan Donghua menggunakan endpoint TV
  if (server === 'server1') {
    return `https://vidsrc.sh/embed/tv/${cleanId}/${safeSeason}/${safeEpisode}`;
  }
  if (server === 'server2') {
    return `https://vidlink.pro/tv/${cleanId}/${safeSeason}/${safeEpisode}`;
  }
  if (server === 'server4') {
    return `https://vidfast.pro/tv/${cleanId}/${safeSeason}/${safeEpisode}`;
  }
  return `https://www.2embed.cc/embedtv/${cleanId}&s=${safeSeason}&e=${safeEpisode}`;
}

/* ─── Core Proxy Fetcher (Resilient + Graceful Fallback Notice) ──────────── */
let lastFallbackToastAt = 0;

function notifyUnstableConnectionOnce() {
  const now = Date.now();
  if (now - lastFallbackToastAt > 45_000) {
    lastFallbackToastAt = now;
    toast.info('Koneksi sedang tidak stabil, mencoba server cadangan...');
  }
}

async function fetchProxy<T>(
  endpoint: string,
  params: Record<string, string | number | undefined> = {},
): Promise<T | null> {
  const qs = new URLSearchParams();
  qs.set('language', 'id-ID');
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      qs.set(k, String(v));
    }
  }
  const cleanPath = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `/api/tmdb${cleanPath}?${qs.toString()}`;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 9000);
      const res = await fetch(url, { signal: controller.signal });
      window.clearTimeout(timeoutId);

      if (!res.ok) {
        if (attempt === 0 && res.status >= 500) continue;
        return null;
      }
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) return null;
      const parsed = (await res.json()) as Record<string, unknown> | null;
      if (parsed && parsed.fallback === true) return null;
      return parsed as T;
    } catch {
      if (attempt === 0) continue;
      notifyUnstableConnectionOnce();
      return null;
    }
  }
  return null;
}

/* ─── Raw TMDB Types ──────────────────────────────────────────────────────── */
interface TmdbRawItem {
  id: number;
  media_type?: 'movie' | 'tv' | 'person';
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  overview?: string;
  tagline?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  profile_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
  vote_count?: number;
  popularity?: number;
  genre_ids?: number[];
  genres?: { id: number; name: string }[];
  origin_country?: string[];
  original_language?: string;
  runtime?: number;
  episode_run_time?: number[];
  budget?: number;
  revenue?: number;
  status?: string;
  number_of_seasons?: number;
  number_of_episodes?: number;
  production_companies?: { id: number; name: string }[];
  seasons?: TmdbRawSeason[];
  credits?: {
    cast?: {
      id: number;
      name: string;
      character?: string;
      profile_path?: string | null;
      popularity?: number;
    }[];
    crew?: {
      id: number;
      name: string;
      job?: string;
      department?: string;
      profile_path?: string | null;
    }[];
  };
  videos?: {
    results?: {
      id: string;
      key: string;
      name: string;
      type: string;
      site: string;
      official?: boolean;
    }[];
  };
  images?: {
    backdrops?: { file_path: string }[];
    posters?: { file_path: string }[];
    profiles?: { file_path: string }[];
  };
  recommendations?: { results?: TmdbRawItem[] };
  similar?: { results?: TmdbRawItem[] };
  known_for_department?: string;
  gender?: number;
  birthday?: string;
  place_of_birth?: string;
  also_known_as?: string[];
  biography?: string;
  combined_credits?: { cast?: TmdbRawItem[] };
}

interface TmdbRawSeason {
  id: number;
  season_number: number;
  name: string;
  overview?: string;
  poster_path?: string | null;
  air_date?: string;
  episode_count?: number;
  vote_average?: number;
  episodes?: TmdbRawEpisode[];
}

interface TmdbRawEpisode {
  id: number;
  episode_number: number;
  season_number: number;
  name: string;
  overview?: string;
  still_path?: string | null;
  air_date?: string;
  runtime?: number;
  vote_average?: number;
}

interface TmdbListResponse {
  page: number;
  total_pages: number;
  total_results: number;
  results: TmdbRawItem[];
}

/* ─── Media Type Classification & Mapping ─────────────────────────────────── */
export function classifyTmdbMediaType(
  raw: TmdbRawItem,
  forcedType?: 'movie' | 'tv' | 'anime' | 'donghua' | 'people',
): 'movie' | 'tv' | 'anime' | 'donghua' | 'people' {
  if (forcedType) return forcedType;
  if (raw.media_type === 'person') return 'people';
  if (raw.media_type === 'movie' || (raw.title && !raw.name)) return 'movie';

  const genreIds = raw.genre_ids || raw.genres?.map((g) => g.id) || [];
  const countries = raw.origin_country || [];
  const isAnimation = genreIds.includes(16);

  if (isAnimation) {
    if (countries.includes('CN') || raw.original_language === 'zh') return 'donghua';
    if (countries.includes('JP') || raw.original_language === 'ja') return 'anime';
  }
  return 'tv';
}

export function mapTmdbItem(
  raw: TmdbRawItem,
  forcedType?: 'movie' | 'tv' | 'anime' | 'donghua' | 'people',
): IMedia {
  const mediaType = classifyTmdbMediaType(raw, forcedType);
  const isPerson = mediaType === 'people';

  const title = raw.title || raw.name || raw.original_title || raw.original_name || 'Tanpa Judul';
  const genreIds = raw.genre_ids || raw.genres?.map((g) => g.id) || [];
  const genreNames =
    raw.genres?.map((g) => g.name) ||
    genreIds
      .map((id) => (mediaType === 'movie' ? GENRES_MOVIE[id] : GENRES_TV[id]))
      .filter(Boolean);

  const ytTrailer = raw.videos?.results?.find(
    (v) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser'),
  );

  const videos: IVideoItem[] | undefined = raw.videos?.results
    ?.filter((v) => v.site === 'YouTube')
    .slice(0, 8)
    .map((v) => ({
      id: v.id,
      key: v.key,
      name: v.name,
      type:
        v.type === 'Trailer' || v.type === 'Teaser' || v.type === 'Clip' || v.type === 'Featurette'
          ? v.type
          : 'Trailer',
      site: 'YouTube',
      official: v.official,
    }));

  const cast: IPersonCredit[] | undefined = raw.credits?.cast?.slice(0, 18).map((c) => ({
    id: c.id,
    name: c.name,
    character: c.character,
    profilePath: tmdbPoster(c.profile_path) || '',
    popularity: c.popularity,
  }));

  const crew: IPersonCredit[] | undefined = raw.credits?.crew?.slice(0, 12).map((c) => ({
    id: c.id,
    name: c.name,
    job: c.job,
    department: c.department,
    profilePath: tmdbPoster(c.profile_path) || '',
  }));

  const seasons: ISeasonSummary[] | undefined = raw.seasons
    ?.filter((s) => s.episode_count && s.episode_count > 0)
    .map((s) => ({
      id: s.id,
      seasonNumber: s.season_number,
      name: s.name || `Musim ${s.season_number}`,
      overview: s.overview || '',
      posterPath: tmdbPoster(s.poster_path) || tmdbPoster(raw.poster_path) || '',
      airDate: s.air_date || '',
      episodeCount: s.episode_count || 0,
      voteAverage: s.vote_average ?? 0,
      episodes: [],
    }));

  const poster = isPerson ? tmdbPoster(raw.profile_path) : tmdbPoster(raw.poster_path);
  const backdrop = tmdbBackdrop(raw.backdrop_path) || poster;

  return {
    id: raw.id,
    title,
    overview: raw.overview || '',
    tagline: raw.tagline || '',
    posterPath: poster,
    backdropPath: backdrop,
    mediaType,
    releaseDate: raw.release_date || raw.first_air_date || '',
    voteAverage: raw.vote_average ? Number(raw.vote_average.toFixed(1)) : undefined,
    popularity: raw.popularity,
    genreIds,
    genres: genreNames,
    genresAnime: mediaType === 'anime' || mediaType === 'donghua' ? genreNames : undefined,
    originalLanguage: raw.original_language,
    duration: raw.runtime || raw.episode_run_time?.[0] || undefined,
    budget: raw.budget || undefined,
    revenue: raw.revenue || undefined,
    status: raw.status || undefined,
    numberOfSeasons: raw.number_of_seasons,
    numberOfEpisodes: raw.number_of_episodes,
    totalEpisodes: raw.number_of_episodes,
    studios: raw.production_companies?.map((p) => p.name).slice(0, 4),
    trailer: ytTrailer ? { id: ytTrailer.key, site: 'YouTube' } : undefined,
    videos,
    cast,
    crew,
    seasons,
    photos:
      raw.images && (raw.images.backdrops?.length || raw.images.posters?.length)
        ? {
            backdrops: (raw.images.backdrops || [])
              .slice(0, 9)
              .map((b) => tmdbBackdrop(b.file_path) || '')
              .filter(Boolean),
            posters: (raw.images.posters || [])
              .slice(0, 6)
              .map((p) => tmdbPoster(p.file_path) || '')
              .filter(Boolean),
          }
        : undefined,
  };
}

export function mapTmdbSeasonEpisodes(
  seasonData: TmdbRawSeason,
  fallbackBackdrop?: string,
): IEpisodeItem[] {
  return (seasonData.episodes || []).map((ep) => ({
    id: `tmdb-ep-${ep.id}`,
    episodeNumber: ep.episode_number,
    seasonNumber: ep.season_number,
    title: ep.name || `Episode ${ep.episode_number}`,
    overview: ep.overview || 'Sinopsis episode belum tersedia.',
    stillPath: tmdbPoster(ep.still_path) || fallbackBackdrop || '',
    airDate: ep.air_date || '',
    runtime: ep.runtime || 24,
    voteAverage: ep.vote_average ? Number(ep.vote_average.toFixed(1)) : undefined,
  }));
}

/* ─── Public Catalog Fetchers (Live TMDB + Graceful Fallback) ─────────────── */
export interface TmdbListResult {
  items: IMedia[];
  page: number;
  totalPages: number;
  source: 'tmdb' | 'fallback';
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function isReleasedMedia(raw: TmdbRawItem): boolean {
  const dateStr = raw.release_date || raw.first_air_date;
  if (!dateStr) return true;
  return dateStr <= getTodayIso();
}

export async function fetchTrending(
  mediaType: 'all' | 'movie' | 'tv' | 'person' = 'all',
  timeWindow: 'day' | 'week' = 'day',
  page = 1,
): Promise<TmdbListResult> {
  const data = await fetchProxy<TmdbListResponse>(`/trending/${mediaType}/${timeWindow}`, { page });
  if (data?.results?.length) {
    const forced =
      mediaType === 'person'
        ? 'people'
        : mediaType === 'movie'
          ? 'movie'
          : undefined;
    const filtered = data.results.filter((r) => {
      if (r.media_type === 'person' && mediaType !== 'person') return false;
      if (mediaType !== 'person' && (!r.poster_path && !r.backdrop_path)) return false;
      if (mediaType !== 'person' && !isReleasedMedia(r)) return false;
      return true;
    });
    const list = (filtered.length > 0 ? filtered : data.results.filter((r) => r.media_type !== 'person' || mediaType === 'person')).map(
      (r) => mapTmdbItem(r, forced),
    );
    return {
      items: list,
      page: data.page || page,
      totalPages: Math.min(data.total_pages || 1, 50),
      source: 'tmdb',
    };
  }
  const fallback =
    mediaType === 'movie'
      ? MOVIES
      : mediaType === 'tv'
        ? TV_SHOWS
        : mediaType === 'person'
          ? PEOPLE_AS_MEDIA
          : ALL_TRENDING;
  return { items: fallback, page: 1, totalPages: 1, source: 'fallback' };
}

export async function fetchDiscoverMovies(
  params: Record<string, string | number | undefined> = {},
): Promise<TmdbListResult> {
  const data = await fetchProxy<TmdbListResponse>('/discover/movie', {
    sort_by: 'popularity.desc',
    'primary_release_date.lte': getTodayIso(),
    'vote_count.gte': 30,
    ...params,
  });
  if (data?.results?.length) {
    return {
      items: data.results
        .filter((r) => r.poster_path || r.backdrop_path)
        .map((r) => mapTmdbItem(r, 'movie')),
      page: data.page || 1,
      totalPages: Math.min(data.total_pages || 1, 50),
      source: 'tmdb',
    };
  }
  return { items: MOVIES, page: 1, totalPages: 1, source: 'fallback' };
}

export async function fetchDiscoverTv(
  params: Record<string, string | number | undefined> = {},
): Promise<TmdbListResult> {
  const data = await fetchProxy<TmdbListResponse>('/discover/tv', {
    sort_by: 'popularity.desc',
    'first_air_date.lte': getTodayIso(),
    'vote_count.gte': 25,
    ...params,
  });
  if (data?.results?.length) {
    return {
      items: data.results
        .filter((r) => r.poster_path || r.backdrop_path)
        .map((r) => mapTmdbItem(r, 'tv')),
      page: data.page || 1,
      totalPages: Math.min(data.total_pages || 1, 50),
      source: 'tmdb',
    };
  }
  return { items: TV_SHOWS, page: 1, totalPages: 1, source: 'fallback' };
}

export async function fetchDiscoverAnime(
  params: Record<string, string | number | undefined> = {},
): Promise<TmdbListResult> {
  const extraGenres = params.with_genres ? String(params.with_genres) : '';
  const mergedGenres = extraGenres
    ? Array.from(new Set(['16', ...extraGenres.split(',').filter(Boolean)])).join(',')
    : '16';

  const data = await fetchProxy<TmdbListResponse>('/discover/tv', {
    sort_by: 'popularity.desc',
    'first_air_date.lte': getTodayIso(),
    'vote_count.gte': 40,
    without_genres: '10762',
    ...params,
    with_genres: mergedGenres,
    with_origin_country: 'JP',
  });
  if (data?.results?.length) {
    return {
      items: data.results
        .filter((r) => r.poster_path || r.backdrop_path)
        .map((r) => mapTmdbItem(r, 'anime')),
      page: data.page || 1,
      totalPages: Math.min(data.total_pages || 1, 50),
      source: 'tmdb',
    };
  }
  return { items: ANIME_LIST, page: 1, totalPages: 1, source: 'fallback' };
}

export async function fetchDiscoverDonghua(
  params: Record<string, string | number | undefined> = {},
): Promise<TmdbListResult> {
  const extraGenres = params.with_genres ? String(params.with_genres) : '';
  const mergedGenres = extraGenres
    ? Array.from(new Set(['16', ...extraGenres.split(',').filter(Boolean)])).join(',')
    : '16';

  const data = await fetchProxy<TmdbListResponse>('/discover/tv', {
    sort_by: 'popularity.desc',
    'first_air_date.lte': getTodayIso(),
    'vote_count.gte': 5,
    without_genres: '10762',
    ...params,
    with_genres: mergedGenres,
    with_origin_country: 'CN',
  });
  if (data?.results?.length) {
    return {
      items: data.results
        .filter((r) => r.poster_path || r.backdrop_path)
        .map((r) => mapTmdbItem(r, 'donghua')),
      page: data.page || 1,
      totalPages: Math.min(data.total_pages || 1, 50),
      source: 'tmdb',
    };
  }
  return { items: DONGHUA_LIST, page: 1, totalPages: 1, source: 'fallback' };
}

export async function fetchMovieCategory(
  category: 'popular' | 'now-playing' | 'upcoming' | 'top-rated',
  page = 1,
): Promise<TmdbListResult> {
  const endpointMap = {
    popular: '/movie/popular',
    'now-playing': '/movie/now_playing',
    upcoming: '/movie/upcoming',
    'top-rated': '/movie/top_rated',
  };
  const data = await fetchProxy<TmdbListResponse>(endpointMap[category], { page });
  if (data?.results?.length) {
    return {
      items: data.results.map((r) => mapTmdbItem(r, 'movie')),
      page: data.page || page,
      totalPages: Math.min(data.total_pages || 1, 50),
      source: 'tmdb',
    };
  }
  const filtered = MOVIES.filter((m) => m.categories?.includes(category));
  return { items: filtered.length ? filtered : MOVIES, page: 1, totalPages: 1, source: 'fallback' };
}

export async function fetchTvCategory(
  category: 'popular' | 'airing-today' | 'on-the-air' | 'top-rated',
  page = 1,
): Promise<TmdbListResult> {
  const endpointMap = {
    popular: '/tv/popular',
    'airing-today': '/tv/airing_today',
    'on-the-air': '/tv/on_the_air',
    'top-rated': '/tv/top_rated',
  };
  const data = await fetchProxy<TmdbListResponse>(endpointMap[category], { page });
  if (data?.results?.length) {
    return {
      items: data.results.map((r) => mapTmdbItem(r, 'tv')),
      page: data.page || page,
      totalPages: Math.min(data.total_pages || 1, 50),
      source: 'tmdb',
    };
  }
  const filtered = TV_SHOWS.filter((s) => s.categories?.includes(category));
  return { items: filtered.length ? filtered : TV_SHOWS, page: 1, totalPages: 1, source: 'fallback' };
}

export async function fetchPopularPeople(page = 1): Promise<TmdbListResult> {
  const data = await fetchProxy<TmdbListResponse>('/person/popular', { page });
  if (data?.results?.length) {
    return {
      items: data.results.map((r) => mapTmdbItem(r, 'people')),
      page: data.page || page,
      totalPages: Math.min(data.total_pages || 1, 50),
      source: 'tmdb',
    };
  }
  return { items: PEOPLE_AS_MEDIA, page: 1, totalPages: 1, source: 'fallback' };
}

export interface MediaDetailResult {
  media: IMedia;
  recommendations: IMedia[];
  similar: IMedia[];
  source: 'tmdb' | 'fallback';
}

export async function fetchMediaDetail(
  type: 'movie' | 'tv' | 'anime' | 'donghua',
  id: string | number,
): Promise<MediaDetailResult> {
  const numericId = String(id).replace(/[^\d]/g, '');
  if (numericId) {
    const endpoint = type === 'movie' ? `/movie/${numericId}` : `/tv/${numericId}`;
    const raw = await fetchProxy<TmdbRawItem>(endpoint, {
      append_to_response: 'credits,videos,images,recommendations,similar',
    });

    if (raw && raw.id) {
      const media = mapTmdbItem(raw, type);
      const recs = (raw.recommendations?.results || []).map((r) =>
        mapTmdbItem(r, type === 'movie' ? 'movie' : undefined),
      );
      const sims = (raw.similar?.results || []).map((r) =>
        mapTmdbItem(r, type === 'movie' ? 'movie' : undefined),
      );

      // Tarik episode musim pertama (atau musim aktif pertama) otomatis untuk TV / Anime / Donghua
      if (type !== 'movie') {
        if (media.seasons && media.seasons.length > 0) {
          const defaultSeason =
            media.seasons.find((s) => s.seasonNumber >= 1) || media.seasons[0];
          const eps = await fetchTvSeasonEpisodes(
            numericId,
            defaultSeason.seasonNumber,
            media.backdropPath || media.posterPath,
            undefined,
            defaultSeason.episodeCount || media.totalEpisodes || 12,
          );
          media.episodes = eps;
          media.seasons = media.seasons.map((s) =>
            s.seasonNumber === defaultSeason.seasonNumber ? { ...s, episodes: eps } : s,
          );
        } else {
          const fallbackEps = await fetchTvSeasonEpisodes(
            numericId,
            1,
            media.backdropPath || media.posterPath,
            undefined,
            media.totalEpisodes || media.numberOfEpisodes || 12,
          );
          media.episodes = fallbackEps;
          media.seasons = [
            {
              id: Number(numericId) * 100 + 1,
              seasonNumber: 1,
              name: 'Musim 1',
              overview: media.overview || '',
              posterPath: media.posterPath || '',
              airDate: typeof media.releaseDate === 'string' ? media.releaseDate : '',
              episodeCount: fallbackEps.length,
              voteAverage: media.voteAverage || 0,
              episodes: fallbackEps,
            },
          ];
        }
      }

      return {
        media,
        recommendations: recs.length ? recs : getFallbackRecommendations(type, id),
        similar: sims.length ? sims : getFallbackRecommendations(type, id).reverse(),
        source: 'tmdb',
      };
    }
  }

  const fallbackMedia = getFallbackMediaById(type, id)!;
  const fallbackRecs = getFallbackRecommendations(type, id);
  return {
    media: fallbackMedia,
    recommendations: fallbackRecs,
    similar: [...fallbackRecs].reverse(),
    source: 'fallback',
  };
}

export async function fetchTvSeasonEpisodes(
  tvId: string | number,
  seasonNumber: number,
  fallbackBackdrop?: string,
  fallbackEpisodes?: IEpisodeItem[],
  episodeCountHint = 12,
): Promise<IEpisodeItem[]> {
  const numericId = String(tvId).replace(/[^\d]/g, '');
  if (numericId) {
    const raw = await fetchProxy<TmdbRawSeason>(`/tv/${numericId}/season/${seasonNumber}`);
    if (raw?.episodes?.length) {
      return mapTmdbSeasonEpisodes(raw, fallbackBackdrop);
    }
  }
  if (fallbackEpisodes && fallbackEpisodes.length > 0) return fallbackEpisodes;

  // Bangun daftar episode fallback berdasarkan jumlah episode musim agar semua episode selalu dapat diputar
  const totalCount = Math.min(Math.max(Math.floor(episodeCountHint) || 12, 1), 100);
  return Array.from({ length: totalCount }, (_, idx) => ({
    id: `ep-${tvId}-s${seasonNumber}-${idx + 1}`,
    episodeNumber: idx + 1,
    seasonNumber,
    title: `Episode ${idx + 1}`,
    overview: 'Saksikan kelanjutan kisah seru pada episode ini di ZonaSTREAM.',
    stillPath: fallbackBackdrop || '',
    airDate: '',
    runtime: 24,
  }));
}

export async function fetchPersonDetail(personId: string | number): Promise<IPersonDetail> {
  const numericId = String(personId).replace(/[^\d]/g, '');
  if (numericId) {
    const raw = await fetchProxy<TmdbRawItem>(`/person/${numericId}`, {
      append_to_response: 'combined_credits,images',
    });
    if (raw && raw.id) {
      const credits = (raw.combined_credits?.cast || [])
        .filter((c) => c.poster_path || c.backdrop_path)
        .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
        .slice(0, 18)
        .map((c) => mapTmdbItem(c));

      const photos = (raw.images?.profiles || [])
        .slice(0, 9)
        .map((p) => tmdbPoster(p.file_path) || '')
        .filter(Boolean);

      return {
        id: raw.id,
        name: raw.name || 'Pemeran',
        biography: raw.biography || 'Biografi belum tersedia.',
        birthday: raw.birthday || '-',
        placeOfBirth: raw.place_of_birth || '-',
        knownForDepartment: raw.known_for_department || 'Akting',
        gender: raw.gender ?? 2,
        popularity: raw.popularity ?? 0,
        alsoKnownAs: raw.also_known_as || [],
        profilePath: tmdbPoster(raw.profile_path) || '',
        credits,
        photos: photos.length ? photos : raw.profile_path ? [tmdbPoster(raw.profile_path)!] : [],
      };
    }
  }
  return getFallbackPersonById(personId);
}

/* ─── Real-Time Multi Search (/search/multi) ──────────────────────────────── */
export async function searchMultiTmdb(
  query: string,
  page = 1,
): Promise<TmdbListResult> {
  const clean = query.trim();
  if (!clean) {
    return fetchTrending('all', 'day', 1);
  }

  const data = await fetchProxy<TmdbListResponse>('/search/multi', {
    query: clean,
    page,
  });

  if (data?.results) {
    return {
      items: data.results
        .filter((r) => r.media_type === 'movie' || r.media_type === 'tv' || r.media_type === 'person')
        .map((r) => mapTmdbItem(r)),
      page: data.page || page,
      totalPages: Math.min(data.total_pages || 1, 50),
      source: 'tmdb',
    };
  }

  // Fallback pencarian lokal jika server TMDB belum dikonfigurasi
  const q = clean.toLowerCase();
  const pool: IMedia[] = [...MOVIES, ...TV_SHOWS, ...ANIME_LIST, ...DONGHUA_LIST, ...PEOPLE_AS_MEDIA];
  const matched = pool.filter((item) => {
    const t = typeof item.title === 'string' ? item.title : item.title.english || item.title.romaji || '';
    return (
      t.toLowerCase().includes(q) ||
      (item.overview || '').toLowerCase().includes(q) ||
      [...(item.genres || []), ...(item.genresAnime || [])].join(' ').toLowerCase().includes(q)
    );
  });
  return { items: matched, page: 1, totalPages: 1, source: 'fallback' };
}
