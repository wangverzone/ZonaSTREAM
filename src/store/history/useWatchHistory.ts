import { create } from 'zustand';
import type { IHistoryItem } from '@/src/types/media';

const STORAGE_KEY = 'zonastream_watch_history_v2';
const LEGACY_STORAGE_KEY = 'sora_watch_history_v1';
const PAUSED_KEY = 'zonastream_history_paused_v1';

function isValidEntry(item: unknown): item is IHistoryItem {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Partial<IHistoryItem>;
  if (!candidate.id || !candidate.media_id || !candidate.title || !candidate.route) return false;
  // Bersihkan entri lawas dengan parameter provider lama atau poster pihak ketiga tidak valid
  if (candidate.route.includes('?provider=')) return false;
  if (candidate.poster && candidate.poster.includes('anilist')) return false;
  return true;
}

function loadHistory(): IHistoryItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter(isValidEntry) : [];
    }
    // Migrasi bersih dari penyimpanan lama (hanya entri valid tanpa tautan usang)
    const legacyRaw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw);
      const migrated = Array.isArray(parsed) ? parsed.filter(isValidEntry) : [];
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
      return migrated;
    }
    return [];
  } catch {
    return [];
  }
}

function loadPaused(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(PAUSED_KEY) === 'true';
  } catch {
    return false;
  }
}

function persistHistory(items: IHistoryItem[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 100)));
  } catch {
    // abaikan jika penyimpanan penuh
  }
}

interface WatchHistoryStore {
  items: IHistoryItem[];
  historyPaused: boolean;
  setHistoryPaused: (paused: boolean) => void;
  upsertHistory: (item: Omit<IHistoryItem, 'updated_at'>) => void;
  removeHistory: (id: string) => void;
  removeMany: (ids: string[]) => void;
  clearHistory: () => void;
  restoreItems: (snapshot: IHistoryItem[]) => void;
  isEpisodeWatched: (
    mediaType: string,
    mediaId: string | number,
    season?: number | string,
    episode?: number | string,
  ) => boolean;
  countWatchedEpisodes: (mediaType: string, mediaId: string | number) => number;
}

export const useWatchHistory = create<WatchHistoryStore>((set, get) => ({
  items: loadHistory(),
  historyPaused: loadPaused(),

  setHistoryPaused: (paused) => {
    try {
      window.localStorage.setItem(PAUSED_KEY, String(paused));
    } catch {
      // abaikan
    }
    set({ historyPaused: paused });
  },

  upsertHistory: (item) =>
    set((state) => {
      if (state.historyPaused) return state;
      const entry: IHistoryItem = { ...item, updated_at: new Date().toISOString() };
      const filtered = state.items.filter((i) => i.id !== item.id);
      const next = [entry, ...filtered].slice(0, 100);
      persistHistory(next);
      return { items: next };
    }),

  removeHistory: (id) =>
    set((state) => {
      const next = state.items.filter((i) => i.id !== id);
      persistHistory(next);
      return { items: next };
    }),

  removeMany: (ids) =>
    set((state) => {
      const idSet = new Set(ids);
      const next = state.items.filter((i) => !idSet.has(i.id));
      persistHistory(next);
      return { items: next };
    }),

  clearHistory: () => {
    persistHistory([]);
    set({ items: [] });
  },

  restoreItems: (snapshot) => {
    const clean = snapshot.filter(isValidEntry).slice(0, 100);
    persistHistory(clean);
    set({ items: clean });
  },

  isEpisodeWatched: (mediaType, mediaId, season, episode) => {
    const idStr = String(mediaId);
    const sStr = season !== undefined ? String(season) : undefined;
    const eStr = episode !== undefined ? String(episode) : undefined;
    return get().items.some((entry) => {
      if (String(entry.media_id) !== idStr) return false;
      if (entry.media_type !== mediaType && !(mediaType !== 'movie' && entry.media_type !== 'movie')) {
        return false;
      }
      if (eStr && String(entry.episode || '') !== eStr) return false;
      if (sStr && entry.season && String(entry.season) !== sStr) return false;
      return true;
    });
  },

  countWatchedEpisodes: (mediaType, mediaId) => {
    const idStr = String(mediaId);
    const uniqueEps = new Set<string>();
    for (const entry of get().items) {
      if (String(entry.media_id) === idStr && (entry.media_type === mediaType || mediaType !== 'movie')) {
        if (entry.episode) {
          uniqueEps.add(`${entry.season || '1'}-${entry.episode}`);
        }
      }
    }
    return uniqueEps.size;
  },
}));
