export interface Title {
  romaji?: string;
  english?: string;
  native?: string;
  userPreferred?: string;
}

export interface IMedia {
  id: number | string;
  title: string | Title;
  overview?: string;
  posterPath?: string;
  backdropPath?: string;
  mediaType?: 'movie' | 'tv' | 'anime' | 'donghua' | 'people';
  releaseDate?: string | number;
  voteAverage?: number;
  popularity?: number;
  genreIds?: number[];
  genres?: string[];
  genresAnime?: string[];
  originalLanguage?: string;
  adult?: boolean;
  color?: string;
  character?: string;
  job?: string;
  department?: string;
  knownFor?: IMedia[];
  trailer?: {
    id?: string;
    site?: string;
    thumbnail?: string;
  };
  episodeNumber?: number;
  episodeId?: string;
  episodeTitle?: string;
  type?: string;
  status?: string;
  totalEpisodes?: number;
  duration?: number;
  season?: string;
  studios?: string[];
  imdbRating?: number;
  tagline?: string;
  budget?: number;
  revenue?: number;
  numberOfSeasons?: number;
  numberOfEpisodes?: number;
  seasons?: ISeasonSummary[];
  cast?: IPersonCredit[];
  crew?: IPersonCredit[];
  videos?: IVideoItem[];
  photos?: { backdrops: string[]; posters: string[] };
  episodes?: IEpisodeItem[];
  recommendations?: (number | string)[];
  similar?: (number | string)[];
  categories?: string[];
  streamingUrl?: string;
}

export interface ISeasonSummary {
  id: number;
  seasonNumber: number;
  name: string;
  overview: string;
  posterPath: string;
  airDate: string;
  episodeCount: number;
  voteAverage: number;
  episodes: IEpisodeItem[];
}

export interface IEpisodeItem {
  id: string;
  episodeNumber: number;
  seasonNumber?: number;
  title: string;
  overview: string;
  stillPath: string;
  airDate: string;
  runtime: number;
  voteAverage?: number;
  streamingUrl?: string;
}

export interface IPersonCredit {
  id: number;
  name: string;
  character?: string;
  job?: string;
  department?: string;
  profilePath: string;
  popularity?: number;
}

export interface IVideoItem {
  id: string;
  key: string;
  name: string;
  type: 'Trailer' | 'Teaser' | 'Clip' | 'Featurette' | 'Behind the Scenes';
  site: 'YouTube';
  official?: boolean;
}

export interface IPersonDetail {
  id: number;
  name: string;
  profilePath: string;
  knownForDepartment: string;
  birthday: string;
  placeOfBirth: string;
  gender: number;
  popularity: number;
  biography: string;
  alsoKnownAs: string[];
  credits: IMedia[];
  photos: string[];
}

export interface IHistoryItem {
  id: string;
  media_id: string;
  media_type: 'movie' | 'tv' | 'anime' | 'donghua';
  title: string;
  poster: string;
  route: string;
  watched: number;
  duration: number;
  season?: string;
  episode?: string;
  updated_at: string;
}

export function getMediaTitle(title: string | Title | undefined): string {
  if (!title) return 'Untitled';
  if (typeof title === 'string') return title;
  return title.userPreferred || title.english || title.romaji || title.native || 'Untitled';
}
