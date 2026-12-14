import { create } from 'zustand';

export type GlobalServerChoice = 'server1' | 'server2' | 'server3' | 'server4' | 'artplayer';

export interface SiteControlPayload {
  announcement?: string;
  maintenanceMode?: boolean;
  csStatus?: 'online' | 'busy';
  defaultServer?: GlobalServerChoice;
  liveChatEnabled?: boolean;
  registrationOpen?: boolean;
  autoFallbackServer?: boolean;
}

export interface SiteStatusState {
  announcement: string;
  maintenanceMode: boolean;
  csStatus: 'online' | 'busy';
  defaultServer: GlobalServerChoice;
  liveChatEnabled: boolean;
  registrationOpen: boolean;
  autoFallbackServer: boolean;
  dismissedAnnouncement: string;
  setSiteStatus: (payload: SiteControlPayload) => void;
  dismissAnnouncement: (text: string) => void;
}

function isValidServerChoice(v: unknown): v is GlobalServerChoice {
  return (
    v === 'server1' ||
    v === 'server2' ||
    v === 'server3' ||
    v === 'server4' ||
    v === 'artplayer'
  );
}

export const useSiteStatusStore = create<SiteStatusState>((set) => ({
  announcement: '',
  maintenanceMode: false,
  csStatus: 'online',
  defaultServer: 'artplayer',
  liveChatEnabled: true,
  registrationOpen: true,
  autoFallbackServer: true,
  dismissedAnnouncement: '',
  setSiteStatus: (payload) =>
    set((state) => ({
      announcement:
        typeof payload.announcement === 'string' ? payload.announcement : state.announcement,
      maintenanceMode:
        typeof payload.maintenanceMode === 'boolean'
          ? payload.maintenanceMode
          : state.maintenanceMode,
      csStatus:
        payload.csStatus === 'busy' || payload.csStatus === 'online'
          ? payload.csStatus
          : state.csStatus,
      defaultServer: isValidServerChoice(payload.defaultServer)
        ? payload.defaultServer
        : state.defaultServer,
      liveChatEnabled:
        typeof payload.liveChatEnabled === 'boolean'
          ? payload.liveChatEnabled
          : state.liveChatEnabled,
      registrationOpen:
        typeof payload.registrationOpen === 'boolean'
          ? payload.registrationOpen
          : state.registrationOpen,
      autoFallbackServer:
        typeof payload.autoFallbackServer === 'boolean'
          ? payload.autoFallbackServer
          : state.autoFallbackServer,
    })),
  dismissAnnouncement: (text) => set({ dismissedAnnouncement: text }),
}));
