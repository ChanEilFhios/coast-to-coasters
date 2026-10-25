import { createSlice } from '@reduxjs/toolkit';

const HIGH_CONTRAST_STORAGE_KEY = 'c2c_outdoor_high_contrast';

const initialState = {
  outdoorHighContrast:
    typeof window !== 'undefined'
      ? window.localStorage.getItem(HIGH_CONTRAST_STORAGE_KEY) === 'true'
      : false,
  activeParkGeofenceId: null,
  nearbyCoasterId: null,
  pendingApprovals: [],
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleOutdoorHighContrast(state) {
      state.outdoorHighContrast = !state.outdoorHighContrast;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(
          HIGH_CONTRAST_STORAGE_KEY,
          String(state.outdoorHighContrast)
        );
      }
    },
    setGeofenceState(state, action) {
      const { activeParkGeofenceId = null, nearbyCoasterId = null } =
        action.payload || {};
      state.activeParkGeofenceId = activeParkGeofenceId;
      state.nearbyCoasterId = nearbyCoasterId;
    },
    stagePendingApproval(state, action) {
      const proposal = action.payload;
      if (!proposal) return;
      const patchId =
        proposal.id ||
        `patch_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      state.pendingApprovals.push({
        ...proposal,
        id: patchId,
        createdAt: proposal.createdAt || new Date().toISOString(),
      });
    },
    resolvePendingApproval(state, action) {
      const patchId = action.payload;
      state.pendingApprovals = state.pendingApprovals.filter(
        (item) => item.id !== patchId
      );
    },
  },
});

export const {
  toggleOutdoorHighContrast,
  setGeofenceState,
  stagePendingApproval,
  resolvePendingApproval,
} = uiSlice.actions;

export const selectOutdoorHighContrast = (state) =>
  state.ui.outdoorHighContrast;
export const selectActiveParkGeofenceId = (state) =>
  state.ui.activeParkGeofenceId;
export const selectNearbyCoasterId = (state) => state.ui.nearbyCoasterId;
export const selectPendingApprovals = (state) => state.ui.pendingApprovals;

export default uiSlice.reducer;

