import { createSelector, createSlice } from '@reduxjs/toolkit';

const GEMINI_KEY_STORAGE_KEY = 'c2c_gemini_api_key';

export const DEFAULT_HOUSEHOLD = {
  id: 'hsh_01hk000001',
  name: 'Brien Household',
  gemini_api_key:
    typeof window !== 'undefined'
      ? window.localStorage.getItem(GEMINI_KEY_STORAGE_KEY) || ''
      : '',
  members: [
    { uid: 'usr_01hk000001', displayName: 'Bob', email: '' },
    { uid: 'usr_01hk000002', displayName: 'Wife', email: '' },
  ],
  home_base: {
    city: 'Mason',
    state: 'OH',
    coordinates: { latitude: 39.3601, longitude: -84.3099 },
  },
  active_season_passes: [
    {
      chain: 'Six Flags',
      pass_tier: 'Prestige + All-Park Passport',
      valid_year: 2026,
      includes_parking: true,
      includes_all_park_dining: true,
      dining_excluded_park_ids: [],
      includes_all_park_fastlane: true,
      fastlane_excluded_park_ids: [],
      holders: ['usr_01hk000001', 'usr_01hk000002'],
    },
  ],
  preferences: {
    max_drive_hours_park_day: 4.5,
    max_drive_hours_travel_day: 7.5,
    sister_park_cluster_radius_miles: 85,
    max_en_route_detour_minutes: 35,
    default_pacing_style: 'balanced',
    party_transit_pace: 'agile_adults',
    max_combined_day_hours: 12.5,
    brand_blacklist: ["Buc-ee's"],
    default_stay_until_close: true,
    include_water_parks: false,
    include_roadside_oddities: false,
    avoid_tolls: true,
    min_weeks_between_trips: 2,
    max_vacation_days_per_month: 3,
  },
  credits: {
    usr_01hk000001: {},
    usr_01hk000002: {},
  },
};

const initialState = {
  user: null,
  household: DEFAULT_HOUSEHOLD,
  isAuthReady: false,
};

const householdSlice = createSlice({
  name: 'household',
  initialState,
  reducers: {
    setAuthUser(state, action) {
      state.user = action.payload;
      state.isAuthReady = true;
    },
    setHouseholdDoc(state, action) {
      if (!action.payload) return;
      state.household = {
        ...DEFAULT_HOUSEHOLD,
        ...action.payload,
        preferences: {
          ...DEFAULT_HOUSEHOLD.preferences,
          ...(action.payload.preferences || {}),
        },
        credits: action.payload.credits || DEFAULT_HOUSEHOLD.credits,
      };
      if (
        typeof window !== 'undefined' &&
        action.payload.gemini_api_key
      ) {
        window.localStorage.setItem(
          GEMINI_KEY_STORAGE_KEY,
          action.payload.gemini_api_key
        );
      }
    },
  },
});

export const { setAuthUser, setHouseholdDoc } = householdSlice.actions;

export const selectHousehold = (state) => state.household.household;
export const selectAuthUser = (state) => state.household.user;
export const selectHouseholdCredits = (state) =>
  state.household.household?.credits || {};
export const selectHouseholdPreferences = (state) =>
  state.household.household?.preferences || DEFAULT_HOUSEHOLD.preferences;
export const selectGeminiApiKey = (state) => {
  const docKey = state.household.household?.gemini_api_key;
  if (docKey) return docKey;
  if (typeof window !== 'undefined') {
    return window.localStorage.getItem(GEMINI_KEY_STORAGE_KEY) || '';
  }
  return '';
};

export const selectCreditStats = createSelector(
  [
    (state) => state.catalog.parksById,
    (state) => state.catalog.parkIds,
    selectHousehold,
  ],
  (parksById, parkIds, household) => {
    const members = household?.members || DEFAULT_HOUSEHOLD.members;
    const credits = household?.credits || {};

    const memberCounts = {};
    for (const m of members) {
      memberCounts[m.uid] = 0;
    }

    let bothCount = 0;
    let totalOperatingCoasters = 0;
    const parkCompletionById = {};

    for (const parkId of parkIds) {
      const park = parksById[parkId];
      if (!park || !Array.isArray(park.coasters)) continue;

      const operatingCoasters = park.coasters.filter(
        (c) => c.status === 'operating'
      );
      totalOperatingCoasters += operatingCoasters.length;

      let parkBothRidden = 0;
      const parkMemberRidden = {};
      for (const m of members) {
        parkMemberRidden[m.uid] = 0;
      }

      for (const coaster of operatingCoasters) {
        let riddenByAllMembers = members.length > 0;
        for (const m of members) {
          const entry = credits?.[m.uid]?.[coaster.id];
          const hasRidden =
            Array.isArray(entry?.rides) && entry.rides.length > 0;
          if (hasRidden) {
            memberCounts[m.uid] += 1;
            parkMemberRidden[m.uid] += 1;
          } else {
            riddenByAllMembers = false;
          }
        }
        if (riddenByAllMembers) {
          bothCount += 1;
          parkBothRidden += 1;
        }
      }

      parkCompletionById[parkId] = {
        operatingCount: operatingCoasters.length,
        bothRiddenCount: parkBothRidden,
        memberRiddenCounts: parkMemberRidden,
        completionPct:
          operatingCoasters.length > 0
            ? Math.round((parkBothRidden / operatingCoasters.length) * 100)
            : 0,
      };
    }

    const primaryUid = members[0]?.uid || 'usr_01hk000001';
    const partnerUid = members[1]?.uid || 'usr_01hk000002';

    return {
      userCount: memberCounts[primaryUid] || 0,
      wifeCount: memberCounts[partnerUid] || 0,
      bothCount,
      memberCounts,
      totalOperatingCoasters,
      parkCompletionById,
    };
  }
);

export default householdSlice.reducer;

