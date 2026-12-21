import type { Household, HouseholdSettingsDoc } from './types';

export const DEFAULT_HOUSEHOLD: Household = {
  id: 'hsh_01hk000001',
  name: 'Brien Household',
  gemini_api_key: '',
  members: [
    { uid: 'usr_01hk000001', displayName: 'Brendan', email: '' },
    { uid: 'usr_01hk000002', displayName: 'Wife', email: '' },
  ],
  home_base: {
    city: 'Mason',
    state: 'OH',
    coordinates: { latitude: 39.3601, longitude: -84.3099 },
  },
  preferences: {
    max_drive_hours_park_day: 4.5,
    max_drive_hours_travel_day: 7.5,
    sister_park_cluster_radius_miles: 85,
    max_en_route_detour_minutes: 35,
    default_pacing_style: 'balanced',
    party_transit_pace: 'relaxed_cruisers',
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

export const DEFAULT_HOUSEHOLD_SETTINGS: HouseholdSettingsDoc = {
  id: DEFAULT_HOUSEHOLD.id,
  name: DEFAULT_HOUSEHOLD.name,
  gemini_api_key: DEFAULT_HOUSEHOLD.gemini_api_key,
  home_base: DEFAULT_HOUSEHOLD.home_base,
  preferences: DEFAULT_HOUSEHOLD.preferences,
};

export const SIGNED_OUT_HOUSEHOLD: Household = {
  ...DEFAULT_HOUSEHOLD_SETTINGS,
  members: [],
  credits: {},
};
