import { create } from 'zustand';
import { toast } from 'sonner';
import { getMediaTitle, type IMedia } from '@/src/types/media';

const STORAGE_KEY = 'zonastream_watchlist_v1';

export type ListStatus =
  | 'CURRENT'
  | 'PLANNING'
  | 'COMPLETED'
  | 'REPEATING'
  | 'PAUSED'
  | 'DROPPED';

export interface ListStatusMeta {
  value: ListStatus;
  label: string;
  shortLabel: string;
  dotColor: string;
  accentClass: string;
}

export const LIST_STATUSES: ListStatusMeta[] = [
  {
    value: 'CURRENT',
    label: 'Sedang Ditonton',
    shortLabel: 'Ditonton',
    dotColor: '#E11D48',
    accentClass: 'text-rose-400 border-rose-500/40 bg-rose-500/10',
  },
  {
    value: 'PLANNING',
    label: 'Ingin Ditonton',
    shortLabel: 'Rencana',
    dotColor: '#F97316',
    accentClass: 'text-orange-400 border-orange-500/40 bg-orange-500/10',
  },
  {
    value: 'COMPLETED',
    label: 'Selesai',
    shortLabel: 'Selesai',
    dotColor: '#10B981',
    accentClass: 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10',
  },
  {
    value: 'REPEATING',
    label: 'Tonton Ulang',
    shortLabel: 'Ulang',
    dotColor: '#38BDF8',
    accentClass: 'text-sky-400 border-sky-500/40 bg-sky-500/10',
  },
  {
    value: 'PAUSED',
    label: 'Dijeda',
    shortLabel: 'Dijeda',
    dotColor: '#F59E0B',
    accentClass: 'text-amber-400 border-amber-500/40 bg-amber-500/10',
  },
  {
    value: 'DROPPED',
    label: 'Dihentikan',
    shortLabel: 'Berhenti',
    dotColor: '#71717A',
    accentClass: 'text-zinc-400 border-zinc-600/50 bg-zinc-800/60',
  },
];

export function getListStatusMeta(status?: ListStatus | null): ListStatusMeta {
  return LIST_STATUSES.find((s) => s.value === status) || LIST_STATUSES[1];
}

export interface WatchlistItem extends IMedia {
  listStatus: ListStatus;
  addedAt: string;
  updatedAt: string;
  watchedEpisodes?: number;
}

function loadWatchlist(): WatchlistItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const now = new Date().toISOString();
    return parsed.map((item: Partial<WatchlistItem>) => ({
      ...(item as IMedia),
      listStatus: item.listStatus && LIST_STATUSES.some((s) => s.value === item.listStatus)
        ? item.listStatus
        : 'PLANNING',
      addedAt: item.addedAt || now,
      updatedAt: item.updatedAt || now,
      watchedEpisodes: typeof item.watchedEpisodes === 'number' ? item.watchedEpisodes : 0,
    }));
  } catch {
    return [];
  }
}

function saveWatchlist(items: WatchlistItem[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 120)));
  } catch {
    // abaikan jika penyimpanan penuh
  }
}

export function getWatchlistKey(item: Pick<IMedia, 'id' | 'mediaType'>): string {
  return `${item.mediaType || 'movie'}-${item.id}`;
}

function buildCompactEntry(
  item: IMedia,
  status: ListStatus,
  existing?: WatchlistItem,
): WatchlistItem {
  const now = new Date().toISOString();
  return {
    id: item.id,
    title: item.title,
    posterPath: item.posterPath || existing?.posterPath,
    backdropPath: item.backdropPath || existing?.backdropPath,
    mediaType: item.mediaType || existing?.mediaType || 'movie',
    releaseDate: item.releaseDate || existing?.releaseDate,
    voteAverage: item.voteAverage ?? existing?.voteAverage,
    overview: item.overview || existing?.overview,
    genreIds: item.genreIds || existing?.genreIds,
    genres: item.genres || existing?.genres,
    genresAnime: item.genresAnime || existing?.genresAnime,
    totalEpisodes: item.totalEpisodes ?? item.numberOfEpisodes ?? existing?.totalEpisodes,
    numberOfEpisodes: item.numberOfEpisodes ?? existing?.numberOfEpisodes,
    listStatus: status,
    addedAt: existing?.addedAt || now,
    updatedAt: now,
    watchedEpisodes: existing?.watchedEpisodes ?? 0,
  };
}

interface WatchlistState {
  items: WatchlistItem[];
  isInWatchlist: (id: number | string, mediaType?: IMedia['mediaType']) => boolean;
  getItemStatus: (id: number | string, mediaType?: IMedia['mediaType']) => ListStatus | null;
  setItemStatus: (item: IMedia, status: ListStatus, silent?: boolean) => void;
  toggleWatchlist: (item: IMedia) => void;
  removeWatchlist: (id: number | string, mediaType?: IMedia['mediaType'], silent?: boolean) => void;
  advanceStatusOnWatch: (
    item: IMedia,
    watchedCount: number,
    totalEpisodes?: number,
  ) => void;
}

export const useWatchlistStore = create<WatchlistState>((set, get) => ({
  items: loadWatchlist(),

  isInWatchlist: (id, mediaType) => {
    const targetKey = getWatchlistKey({ id, mediaType });
    return get().items.some((x) => getWatchlistKey(x) === targetKey);
  },

  getItemStatus: (id, mediaType) => {
    const targetKey = getWatchlistKey({ id, mediaType });
    const found = get().items.find((x) => getWatchlistKey(x) === targetKey);
    return found ? found.listStatus : null;
  },

  setItemStatus: (item, status, silent = false) => {
    const key = getWatchlistKey(item);
    const current = get().items;
    const existing = current.find((x) => getWatchlistKey(x) === key);
    const entry = buildCompactEntry(item, status, existing);
    const next = [entry, ...current.filter((x) => getWatchlistKey(x) !== key)];
    saveWatchlist(next);
    set({ items: next });
    if (!silent) {
      const title = getMediaTitle(item.title);
      const meta = getListStatusMeta(status);
      toast.success(`"${title}" ditandai sebagai ${meta.label}.`);
    }
  },

  toggleWatchlist: (item) => {
    const key = getWatchlistKey(item);
    const current = get().items;
    const exists = current.some((x) => getWatchlistKey(x) === key);
    const title = getMediaTitle(item.title);
    if (exists) {
      const next = current.filter((x) => getWatchlistKey(x) !== key);
      saveWatchlist(next);
      set({ items: next });
      toast.info(`"${title}" dihapus dari Daftar Saya.`);
    } else {
      const entry = buildCompactEntry(item, 'PLANNING');
      const next = [entry, ...current];
      saveWatchlist(next);
      set({ items: next });
      toast.success(`"${title}" ditambahkan ke Daftar Saya!`);
    }
  },

  removeWatchlist: (id, mediaType, silent = false) => {
    const key = getWatchlistKey({ id, mediaType });
    const existing = get().items.find((x) => getWatchlistKey(x) === key);
    const next = get().items.filter((x) => getWatchlistKey(x) !== key);
    saveWatchlist(next);
    set({ items: next });
    if (!silent && existing) {
      toast.info(`"${getMediaTitle(existing.title)}" dihapus dari Daftar Saya.`);
    }
  },

  advanceStatusOnWatch: (item, watchedCount, totalEpisodes) => {
    const key = getWatchlistKey(item);
    const current = get().items;
    const existing = current.find((x) => getWatchlistKey(x) === key);
    if (!existing) return;

    let nextStatus: ListStatus = existing.listStatus;
    const total = totalEpisodes || existing.totalEpisodes || existing.numberOfEpisodes || 0;

    if (item.mediaType === 'movie') {
      if (existing.listStatus === 'PLANNING' || existing.listStatus === 'PAUSED') {
        nextStatus = 'CURRENT';
      }
    } else {
      if (total > 0 && watchedCount >= total && existing.listStatus !== 'REPEATING') {
        nextStatus = 'COMPLETED';
      } else if (existing.listStatus === 'PLANNING' || existing.listStatus === 'PAUSED') {
        nextStatus = 'CURRENT';
      }
    }

    const updated: WatchlistItem = {
      ...existing,
      listStatus: nextStatus,
      watchedEpisodes: Math.max(existing.watchedEpisodes || 0, watchedCount),
      totalEpisodes: total || existing.totalEpisodes,
      updatedAt: new Date().toISOString(),
    };

    const next = [updated, ...current.filter((x) => getWatchlistKey(x) !== key)];
    saveWatchlist(next);
    set({ items: next });
  },
}));
