import { MotionValue } from 'framer-motion';
import { create } from 'zustand';
import type { RefObject } from 'react';

export interface LayoutState {
  viewportRef: RefObject<HTMLDivElement | null>;
  setViewportRef: (viewportRef: RefObject<HTMLDivElement | null>) => void;
  scrollY: MotionValue<number>;
  setScrollY: (scrollY: MotionValue<number>) => void;
  scrollYProgress: MotionValue<number>;
  setScrollYProgress: (scrollYProgress: MotionValue<number>) => void;
  scrollDirection: 'down' | 'up' | undefined;
  setScrollDirection: (scrollDirection: 'down' | 'up' | undefined) => void;
  isShowOverlay: boolean;
  setIsShowOverlay: (isShowOverlay: boolean) => void;
}

export const useLayout = create<LayoutState>((set) => ({
  viewportRef: { current: null },
  scrollY: new MotionValue(0),
  scrollYProgress: new MotionValue(0),
  scrollDirection: undefined,
  isShowOverlay: false,
  setScrollDirection: (scrollDirection) => set({ scrollDirection }),
  setViewportRef: (viewportRef) => set({ viewportRef }),
  setScrollY: (scrollY) => set({ scrollY }),
  setScrollYProgress: (scrollYProgress) => set({ scrollYProgress }),
  setIsShowOverlay: (isShowOverlay) => set({ isShowOverlay }),
}));

export interface HeaderStyleState {
  backgroundColor: string;
  setBackgroundColor: (backgroundColor: string) => void;
  startChangeScrollPosition: number;
  setStartChangeScrollPosition: (startChangeScrollPosition: number) => void;
  miniTitle?: { title: string; subtitle?: string; showImage?: boolean; imageUrl?: string };
  setMiniTitle: (miniTitle?: { title: string; subtitle?: string; showImage?: boolean; imageUrl?: string }) => void;
}

export const useHeaderStyle = create<HeaderStyleState>((set) => ({
  backgroundColor: '',
  startChangeScrollPosition: 0,
  miniTitle: undefined,
  setBackgroundColor: (backgroundColor) => set({ backgroundColor }),
  setStartChangeScrollPosition: (startChangeScrollPosition) => set({ startChangeScrollPosition }),
  setMiniTitle: (miniTitle) => set({ miniTitle }),
}));

export interface HistoryStackState {
  historyBack: string[];
  historyForward: string[];
  setHistoryBack: (historyBack: string[]) => void;
  setHistoryForward: (historyForward: string[]) => void;
}

export const useHistoryStack = create<HistoryStackState>((set) => ({
  historyBack: [],
  historyForward: [],
  setHistoryBack: (historyBack) => set({ historyBack }),
  setHistoryForward: (historyForward) => set({ historyForward }),
}));

export interface CardHoverState {
  isCardPlaying: boolean;
  toggleCardPlaying: () => void;
  setIsCardPlaying: (isCardPlaying: boolean) => void;
}

export const useCardHoverStore = create<CardHoverState>((set) => ({
  isCardPlaying: false,
  toggleCardPlaying: () => set((state) => ({ isCardPlaying: !state.isCardPlaying })),
  setIsCardPlaying: (isCardPlaying) => set({ isCardPlaying }),
}));

export interface SoraUser {
  id: string;
  email: string;
  name: string;
  photoURL?: string | null;
  emailVerified?: boolean;
  provider?: 'password' | 'google';
  createdAt?: string;
}

interface AuthStore {
  user: SoraUser | null;
  authReady: boolean;
  isAuthModalOpen: boolean;
  authModalTab: 'sign-in' | 'sign-up';
  setUser: (user: SoraUser | null) => void;
  setAuthReady: (ready: boolean) => void;
  openAuthModal: (tab?: 'sign-in' | 'sign-up') => void;
  closeAuthModal: () => void;
  signIn: (email: string, name?: string) => void;
  signOut: () => void;
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  authReady: false,
  isAuthModalOpen: false,
  authModalTab: 'sign-in',
  setUser: (user) => set({ user }),
  setAuthReady: (authReady) => set({ authReady }),
  openAuthModal: (tab = 'sign-in') => set({ isAuthModalOpen: true, authModalTab: tab }),
  closeAuthModal: () => set({ isAuthModalOpen: false }),
  signIn: (email: string, name?: string) => {
    const user: SoraUser = {
      id: `user-${Date.now()}`,
      email,
      name: name || email.split('@')[0] || 'Penonton ZonaSTREAM',
      emailVerified: true,
      provider: 'password',
      createdAt: new Date().toISOString(),
    };
    set({ user });
  },
  signOut: () => set({ user: null }),
}));
