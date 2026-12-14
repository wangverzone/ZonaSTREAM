import { create } from 'zustand';

const STORAGE_KEY = 'zonastream_episode_ratings_v1';

export interface RatingEntry {
  score: number; // 1..10
  updatedAt: string;
}

type RatingsMap = Record<string, RatingEntry>;

function loadRatings(): RatingsMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as RatingsMap) : {};
  } catch {
    return {};
  }
}

function saveRatings(ratings: RatingsMap) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ratings));
  } catch {
    // abaikan
  }
}

export function buildRatingKey(
  mediaType: string,
  mediaId: string | number,
  season?: number,
  episode?: number,
): string {
  if (mediaType === 'movie') return `movie-${mediaId}`;
  return `${mediaType}-${mediaId}-s${season || 1}-e${episode || 1}`;
}

export function getSeriesPrefix(mediaType: string, mediaId: string | number): string {
  return `${mediaType}-${mediaId}-`;
}

interface EpisodeRatingsState {
  ratings: RatingsMap;
  setRating: (
    mediaType: string,
    mediaId: string | number,
    score: number,
    season?: number,
    episode?: number,
  ) => void;
  clearRating: (
    mediaType: string,
    mediaId: string | number,
    season?: number,
    episode?: number,
  ) => void;
  getRating: (
    mediaType: string,
    mediaId: string | number,
    season?: number,
    episode?: number,
  ) => number | null;
  getSeriesStats: (
    mediaType: string,
    mediaId: string | number,
  ) => { average: number | null; count: number };
}

export const useEpisodeRatingsStore = create<EpisodeRatingsState>((set, get) => ({
  ratings: loadRatings(),

  setRating: (mediaType, mediaId, score, season, episode) => {
    const clamped = Math.max(1, Math.min(10, Math.round(score)));
    const key = buildRatingKey(mediaType, mediaId, season, episode);
    const next: RatingsMap = {
      ...get().ratings,
      [key]: { score: clamped, updatedAt: new Date().toISOString() },
    };
    saveRatings(next);
    set({ ratings: next });
  },

  clearRating: (mediaType, mediaId, season, episode) => {
    const key = buildRatingKey(mediaType, mediaId, season, episode);
    const next = { ...get().ratings };
    delete next[key];
    saveRatings(next);
    set({ ratings: next });
  },

  getRating: (mediaType, mediaId, season, episode) => {
    const key = buildRatingKey(mediaType, mediaId, season, episode);
    return get().ratings[key]?.score ?? null;
  },

  getSeriesStats: (mediaType, mediaId) => {
    const map = get().ratings;
    if (mediaType === 'movie') {
      const score = map[buildRatingKey('movie', mediaId)]?.score ?? null;
      return { average: score, count: score ? 1 : 0 };
    }
    const prefix = getSeriesPrefix(mediaType, mediaId);
    const scores = Object.entries(map)
      .filter(([k]) => k.startsWith(prefix))
      .map(([, v]) => v.score);
    if (scores.length === 0) return { average: null, count: 0 };
    const sum = scores.reduce((acc, s) => acc + s, 0);
    return {
      average: Number((sum / scores.length).toFixed(1)),
      count: scores.length,
    };
  },
}));
