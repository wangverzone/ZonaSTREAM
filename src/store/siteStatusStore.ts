import { create } from 'zustand';

export interface SiteStatusState {
  announcement: string;
  maintenanceMode: boolean;
  csStatus: 'online' | 'busy';
  dismissedAnnouncement: string;
  setSiteStatus: (payload: {
    announcement?: string;
    maintenanceMode?: boolean;
    csStatus?: 'online' | 'busy';
  }) => void;
  dismissAnnouncement: (text: string) => void;
}

export const useSiteStatusStore = create<SiteStatusState>((set) => ({
  announcement: '',
  maintenanceMode: false,
  csStatus: 'online',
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
    })),
  dismissAnnouncement: (text) => set({ dismissedAnnouncement: text }),
}));
