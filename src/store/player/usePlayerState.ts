import { create } from 'zustand';

export interface IMovieSource {
  url: string;
  quality?: string;
  isM3U8?: boolean;
  isDASH?: boolean;
}

export interface IMovieSubtitle {
  url: string;
  lang: string;
}

export type PlayerData =
  | {
      provider?: string;
      idProvider?: number | string;
      sources: IMovieSource[];
      subtitles?: IMovieSubtitle[];
      hasNextEpisode?: boolean;
      nextEpisodeRoute?: string;
      routePlayer: string;
      titlePlayer: string;
      id: number | string;
      posterPlayer: string;
      typeVideo: 'movie' | 'tv' | 'anime' | 'donghua';
      seasonNumber?: number;
      episodeNumber?: number;
      currentEpisode?: number;
      overview: string;
      highlights?: {
        start: number;
        end: number;
        text: string;
      }[];
    }
  | undefined;

export type QualitySelector = {
  html: string;
  url: string;
  default?: boolean;
}[];

export type SubtitleSelector = {
  html: string;
  url: string;
  type?: string;
  default?: boolean;
}[];

interface PlayerState {
  shouldShowPlayer: boolean;
  toggleShowPlayer: () => void;
  setShouldShowPlayer: (shouldShowPlayer: boolean) => void;
  isMini: boolean;
  toggleMini: () => void;
  setIsMini: (isMini: boolean) => void;
  routePlayer: string;
  setRoutePlayer: (routePlayer: string) => void;
  titlePlayer: string;
  setTitlePlayer: (titlePlayer: string) => void;
  playerData: PlayerData;
  setPlayerData: (playerData: PlayerData) => void;
  qualitySelector: QualitySelector;
  setQualitySelector: (qualitySelector: QualitySelector) => void;
  subtitleSelector: SubtitleSelector;
  setSubtitleSelector: (subtitleSelector: SubtitleSelector) => void;
  updateSubtitleSelector: (subtitles: SubtitleSelector) => void;
}

export const usePlayerState = create<PlayerState>((set) => ({
  shouldShowPlayer: false,
  isMini: false,
  routePlayer: '',
  titlePlayer: '',
  playerData: undefined,
  qualitySelector: [],
  subtitleSelector: [],
  toggleShowPlayer: () => set((state) => ({ shouldShowPlayer: !state.shouldShowPlayer })),
  setShouldShowPlayer: (shouldShowPlayer) => set({ shouldShowPlayer }),
  toggleMini: () => set((state) => ({ isMini: !state.isMini })),
  setIsMini: (isMini) => set({ isMini }),
  setRoutePlayer: (routePlayer) => set({ routePlayer }),
  setTitlePlayer: (titlePlayer) => set({ titlePlayer }),
  setPlayerData: (playerData) => set({ playerData }),
  setQualitySelector: (qualitySelector) => set({ qualitySelector }),
  updateSubtitleSelector: (subtitles) =>
    set((state) => ({ subtitleSelector: [...state.subtitleSelector, ...subtitles] })),
  setSubtitleSelector: (subtitleSelector) => set({ subtitleSelector }),
}));

export default usePlayerState;
