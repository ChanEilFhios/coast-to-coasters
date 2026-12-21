export interface Coordinates {
  latitude: number;
  longitude: number;
}

export type CoasterStatus = 'operating' | 'defunct' | 'sbno' | 'under_retrack' | 'closed_for_season';
export type CoasterTier = 'world_class' | 'standout' | 'solid' | 'filler';
export type CoasterAudience = 'thrill' | 'family' | 'kiddie';
export type TypicalWaitTier = 'high' | 'moderate' | 'low';
export type CapacityTier = 'High' | 'Medium' | 'Low';
export type ShadeRating = 'Excellent' | 'Good' | 'Moderate' | 'Poor' | 'Indoor';
export type ParkTopography = 'Flat' | 'Rolling Hills' | 'Steep / Mountain';
export type LooseArticlePolicy = 'bins' | 'free_lockers' | 'paid_lockers' | 'mixed';
export type CoasterLooseArticlePolicy = 'bins' | 'zipper_pockets' | 'free_lockers' | 'paid_lockers' | 'metal_detector';
export type FlatRideCategory = 'thrill_flat' | 'dark_ride' | 'classic_flat' | 'water_ride' | 'observation';
export type RecommendedVisitDays = 0.5 | 1 | 2 | 3;
export type NightRideTier = 'legendary' | 'great' | 'standard';
export type SimpleVisitDuration = '1/2 Day' | 'Full Day' | '2 Days' | '3 Days';

export interface NotableFlatRide { name: string; category: FlatRideCategory; note: string; }

export interface OperatingCalendar { summary: string; daily_window: string | null; weekend_only_windows: string | null; }
export interface SeasonalEvent { name: string; when: string; description: string; }
export interface ParkDining { overview: string; must_eats: string[]; best_times_and_tips: string; }
export interface ParkFreshness { last_verified_at: string; verification_source: string; status_notes: string; }

export interface Coaster {
  id: string;
  name: string;
  former_names: string[];
  coordinates: Coordinates | null;
  status: CoasterStatus;
  type: string;
  tier: CoasterTier;
  audience: CoasterAudience;
  typical_wait: TypicalWaitTier;
  capacity_tier: CapacityTier;
  min_height_inches?: number | null;
  height_ft?: number | null;
  drop_ft?: number | null;
  speed_mph?: number | null;
  length_ft?: number | null;
  consensus_rating?: number | null;
  thrill_intensity?: number | null;
  manufacturer?: string;
  opened_year?: number | null;
  closed_year?: number | null;
  is_indoor: boolean;
  restraint_type?: string;
  clone_model?: string;
  loose_article_policy?: CoasterLooseArticlePolicy;
  night_ride_tier: NightRideTier;
  ride_profile: string;
  records_and_pedigree: string;
  operations_notes: string;
  status_note: string;
  other_notes: string;
}

export interface Park {
  id: string;
  slug: string;
  name: string;
  former_names: string[];
  city: string;
  state: string;
  country: string;
  timezone: string;
  coordinates: Coordinates;
  chain: string;
  has_water_park: boolean;
  consensus_rating?: number | null;
  website_url: string;
  operating_calendar: OperatingCalendar;
  seasonal_events: SeasonalEvent[];
  skip_the_line_name: string;
  recommended_days: RecommendedVisitDays;
  reliability_and_weather_note: string;
  loose_article_policy: LooseArticlePolicy;
  loose_article_note: string;
  parking_note: string;
  shade_rating?: ShadeRating;
  topography: ParkTopography;
  overview: string;
  beyond_coasters: string[];
  notable_flat_rides: NotableFlatRide[];
  lineup_summary: string;
  rope_drop_strategy: string;
  shade_and_heat_notes: string;
  dining: ParkDining;
  lodging_and_area: string;
  other_notes: string;
  freshness: ParkFreshness;
  coasters: Coaster[];
}

export type TimeOfDay = 'day' | 'night' | 'unspecified';

export interface RideEntry {
  date: string;
  time_of_day: TimeOfDay;
}

export interface CoasterCredit {
  never_again: boolean;
  notes: string;
  rides: RideEntry[];
}

export type MemberCreditsMap = Record<string, CoasterCredit>;
export type HouseholdCreditsMap = Record<string, MemberCreditsMap>;

export interface HouseholdMember {
  uid: string;
  displayName: string;
  email: string;
}

export interface HomeBase {
  city: string;
  state: string;
  coordinates: Coordinates;
}

export type TouringStyle = 'credit_run' | 'balanced' | 'completionist';
export type PartyPace = 'agile_adults' | 'relaxed_cruisers' | 'stroller_family';
export type CrowdLevel = 'weekday_offpeak' | 'typical_weekend' | 'peak_saturday';
export type CreditScope = 'all_operating' | 'unridden_only';

export interface HouseholdPreferences {
  max_drive_hours_park_day: number;
  max_drive_hours_travel_day: number;
  sister_park_cluster_radius_miles: number;
  max_en_route_detour_minutes: number;
  default_pacing_style: TouringStyle;
  party_transit_pace: PartyPace;
  max_combined_day_hours: number;
  brand_blacklist: string[];
  default_stay_until_close: boolean;
  include_water_parks: boolean;
  include_roadside_oddities: boolean;
  avoid_tolls: boolean;
  min_weeks_between_trips: number;
  max_vacation_days_per_month: number;
}

export interface HouseholdSettingsDoc {
  id: string;
  name: string;
  gemini_api_key: string;
  home_base: HomeBase;
  preferences: HouseholdPreferences;
}

export interface MemberRecord extends HouseholdMember {
  credits: MemberCreditsMap;
}

export interface Household extends HouseholdSettingsDoc {
  members: HouseholdMember[];
  credits: HouseholdCreditsMap;
}

export interface AuthUser {
  uid: string;
  displayName: string;
  email?: string;
  isLocalMode?: boolean;
}

export interface DriveLeg {
  from_name: string;
  from_coords?: Coordinates;
  to_name: string;
  to_coords?: Coordinates;
  duration_hours?: number;
  distance_miles?: number;
  road_strip_markdown?: string;
}

export interface TripParkStop {
  park_id: string;
  calculated_duration_hours?: number;
  calendar_source?: 'official' | 'extrapolated';
  target_coaster_ids: string[];
  park_strip_markdown?: string;
}

export interface TripDay {
  day_number: number;
  date: string;
  drive_legs: DriveLeg[];
  parks: TripParkStop[];
  evening_strip_markdown?: string;
}

export type TripStatus = 'planning' | 'active' | 'completed';

export interface PartyComposition {
  adults: number;
  children: number;
  min_child_height_inches: number;
  rider_swap_enabled: boolean;
}

export interface PaceSettings {
  touring_style: TouringStyle;
  party_pace: PartyPace;
}

export interface PackingChecklistItem {
  item: string;
  checked: boolean;
}

export interface Trip {
  id: string;
  household_id: string;
  title: string;
  status: TripStatus;
  start_date: string;
  end_date: string;
  party_composition?: PartyComposition;
  pace_settings?: PaceSettings;
  packing_checklist: PackingChecklistItem[];
  days: TripDay[];
}

export type AppRoute = 'explore' | 'trips' | 'log' | 'ai' | 'settings';
export type MapColorMode = 'chain' | 'duration' | 'visited';
export type VisitLengthFilter = 'half_day' | 'full_day' | 'two_days' | 'three_days';

export interface UrlState {
  route: AppRoute;
  park?: string;
  trip?: string;
  chain?: string;
  q?: string;
  maxDrive?: number;
  visitLength?: VisitLengthFilter;
  colorBy?: MapColorMode;
}

export interface CreditLogInput {
  coasterId: string;
  memberUids: string[];
  date: string;
  timeOfDay: TimeOfDay;
  notes?: string;
  neverAgain?: boolean;
}

export interface CreditMetaUpdateInput {
  coasterId: string;
  memberUid: string;
  neverAgain?: boolean;
  notes?: string;
}

export interface CreditRemoveInput {
  coasterId: string;
  memberUid: string;
  date: string;
  timeOfDay: TimeOfDay;
}

export interface MemberDisplayNameInput {
  memberUid: string;
  displayName: string;
}

export interface HouseholdSettingsPatch {
  name?: string;
  gemini_api_key?: string;
  members?: HouseholdMember[];
  home_base?: HomeBase;
  preferences?: Partial<HouseholdPreferences>;
}

export interface PendingApproval {
  id: string;
  patch_type: 'catalog_update' | 'bulk_credit_backfill';
  summary: string;
  source_url?: string;
  createdAt: string;
  payload: Record<string, unknown>;
}
