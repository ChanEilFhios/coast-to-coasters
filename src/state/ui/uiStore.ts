import { create } from 'zustand';
import type { HomeBase, PendingApproval } from '../../domain/types';

export type MobileExploreMode = 'map' | 'list';
export type GpsPermissionState = 'prompt' | 'granted' | 'denied';

export interface UiState {
  aiPanelOpen: boolean;
  mobileExploreMode: MobileExploreMode;
  inParkModeOverride: boolean | null;
  activeParkGeofenceId: string | null;
  nearbyCoasterId: string | null;
  currentLocationLabel: string | null;
  isLocating: boolean;
  gpsPermissionState: GpsPermissionState;
  gpsBannerDismissed: boolean;
  showDriveRings: boolean;
  sisterRadiusMilesOverride: number | null;
  homeBaseLookupResult: { seq: number; homeBase: HomeBase } | null;
  pendingApprovals: PendingApproval[];
  toggleAiPanel: () => void;
  setAiPanelOpen: (open: boolean) => void;
  setMobileExploreMode: (mode: MobileExploreMode) => void;
  setInParkModeOverride: (override: boolean | null) => void;
  setGeofenceState: (parkId: string | null, coasterId?: string | null) => void;
  setLocationStatus: (label: string | null, isLocating: boolean) => void;
  setGpsPermissionState: (state: GpsPermissionState) => void;
  dismissGpsBanner: () => void;
  toggleDriveRings: () => void;
  setSisterRadiusMilesOverride: (miles: number | null) => void;
  setHomeBaseLookupResult: (homeBase: HomeBase) => void;
  clearHomeBaseLookupResult: () => void;
  stagePendingApproval: (
    proposal: Omit<PendingApproval, 'id' | 'createdAt'> & { id?: string; createdAt?: string }
  ) => void;
  resolvePendingApproval: (patchId: string) => void;
  resetUiStore: () => void;
}

const DEFAULT_UI_VALUES = {
  aiPanelOpen: false,
  mobileExploreMode: 'map' as MobileExploreMode,
  inParkModeOverride: null as boolean | null,
  activeParkGeofenceId: null as string | null,
  nearbyCoasterId: null as string | null,
  currentLocationLabel: null as string | null,
  isLocating: false,
  gpsPermissionState: 'prompt' as GpsPermissionState,
  gpsBannerDismissed: false,
  showDriveRings: true,
  sisterRadiusMilesOverride: null as number | null,
  homeBaseLookupResult: null as { seq: number; homeBase: HomeBase } | null,
  pendingApprovals: [] as PendingApproval[],
};

let nextHomeBaseLookupSeq = 0;

export const useUiStore = create<UiState>((set) => ({
  ...DEFAULT_UI_VALUES,
  toggleAiPanel: () => set((s) => ({ aiPanelOpen: !s.aiPanelOpen })),
  setAiPanelOpen: (open) => set({ aiPanelOpen: open }),
  setMobileExploreMode: (mode) => set({ mobileExploreMode: mode }),
  setInParkModeOverride: (override) => set({ inParkModeOverride: override }),
  setGeofenceState: (parkId, coasterId = null) =>
    set({ activeParkGeofenceId: parkId, nearbyCoasterId: coasterId }),
  setLocationStatus: (label, isLocating) =>
    set({ currentLocationLabel: label, isLocating }),
  setGpsPermissionState: (gpsPermissionState) => set({ gpsPermissionState }),
  dismissGpsBanner: () => set({ gpsBannerDismissed: true }),
  toggleDriveRings: () => set((s) => ({ showDriveRings: !s.showDriveRings })),
  setSisterRadiusMilesOverride: (sisterRadiusMilesOverride) => set({ sisterRadiusMilesOverride }),
  setHomeBaseLookupResult: (homeBase) =>
    set(() => ({
      homeBaseLookupResult: {
        seq: ++nextHomeBaseLookupSeq,
        homeBase,
      },
    })),
  clearHomeBaseLookupResult: () => set({ homeBaseLookupResult: null }),
  stagePendingApproval: (proposal) =>
    set((s) => ({
      pendingApprovals: [
        ...s.pendingApprovals,
        {
          ...proposal,
          id:
            proposal.id ??
            `patch_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          createdAt: proposal.createdAt ?? new Date().toISOString(),
        },
      ],
    })),
  resolvePendingApproval: (patchId) =>
    set((s) => ({
      pendingApprovals: s.pendingApprovals.filter((item) => item.id !== patchId),
    })),
  resetUiStore: () => set({ ...DEFAULT_UI_VALUES }),
}));
