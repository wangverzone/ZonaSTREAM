import type { IMedia } from '@/src/types/media';
import {
  fetchDiscoverAnime,
  fetchDiscoverDonghua,
  fetchDiscoverMovies,
  fetchTrending,
} from '@/src/services/tmdb';

let cachedPool: IMedia[] = [];
let lastFetchedAt = 0;
let lastPickedKey = '';

const CACHE_TTL_MS = 1000 * 60 * 5;

export function getMediaDetailRoute(item: Pick<IMedia, 'id' | 'mediaType'>): string {
  if (item.mediaType === 'movie') return `/movies/${item.id}`;
  if (item.mediaType === 'anime') return `/anime/${item.id}/overview`;
  if (item.mediaType === 'donghua') return `/donghua/${item.id}/overview`;
  return `/tv-shows/${item.id}`;
}

export async function pickRandomTitle(): Promise<{ item: IMedia; route: string } | null> {
  const now = Date.now();
  if (cachedPool.length < 10 || now - lastFetchedAt > CACHE_TTL_MS) {
    const randomPage = Math.floor(Math.random() * 3) + 1;
    const [trendingRes, moviesRes, animeRes, donghuaRes] = await Promise.all([
      fetchTrending('all', 'day', 1),
      fetchDiscoverMovies({ page: randomPage }),
      fetchDiscoverAnime({ page: randomPage }),
      fetchDiscoverDonghua({ page: 1 }),
    ]);

    const combined = [
      ...trendingRes.items,
      ...moviesRes.items,
      ...animeRes.items,
      ...donghuaRes.items,
    ].filter((item) => item.mediaType !== 'people' && (item.posterPath || item.backdropPath));

    const uniqueMap = new Map<string, IMedia>();
    for (const entry of combined) {
      uniqueMap.set(`${entry.mediaType}-${entry.id}`, entry);
    }
    cachedPool = Array.from(uniqueMap.values());
    lastFetchedAt = now;
  }

  if (cachedPool.length === 0) return null;

  let chosen = cachedPool[Math.floor(Math.random() * cachedPool.length)];
  if (cachedPool.length > 1 && `${chosen.mediaType}-${chosen.id}` === lastPickedKey) {
    const idx = (cachedPool.indexOf(chosen) + 1) % cachedPool.length;
    chosen = cachedPool[idx];
  }
  lastPickedKey = `${chosen.mediaType}-${chosen.id}`;

  return {
    item: chosen,
    route: getMediaDetailRoute(chosen),
  };
}
