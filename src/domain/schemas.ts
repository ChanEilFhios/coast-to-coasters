import { z } from 'zod';
export {
  DEFAULT_HOUSEHOLD,
  DEFAULT_HOUSEHOLD_SETTINGS,
  SIGNED_OUT_HOUSEHOLD,
} from './defaults';

export function isValidCalendarDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const parts = iso.split('-').map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];
  if (year === undefined || month === undefined || day === undefined) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

const CalendarDateSchema = z.string().refine(isValidCalendarDate, 'Enter a valid YYYY-MM-DD date.');
const SafeHttpUrlSchema = z
  .string()
  .refine((val) => val === '' || /^https?:\/\//i.test(val), 'URL must start with http:// or https://.');

export const CoordinatesSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

const ShadeRatingSchema = z.enum(['Excellent', 'Good', 'Moderate', 'Poor', 'Indoor']);
const ParkTopographySchema = z.enum(['Flat', 'Rolling Hills', 'Steep / Mountain']);
const LooseArticlePolicySchema = z.enum(['bins', 'free_lockers', 'paid_lockers', 'mixed']);
const CoasterLooseArticlePolicySchema = z.enum(['bins', 'zipper_pockets', 'free_lockers', 'paid_lockers', 'metal_detector']);
const FlatRideCategorySchema = z.enum(['thrill_flat', 'dark_ride', 'classic_flat', 'water_ride', 'observation']);
const RecommendedVisitDaysSchema = z.union([z.literal(0.5), z.literal(1), z.literal(2), z.literal(3)]);
const NotableFlatRideSchema = z.object({ name: z.string().min(1), category: FlatRideCategorySchema, note: z.string().min(1) });
const NightRideTierSchema = z.enum(['legendary', 'great', 'standard']);
const OperatingCalendarSchema = z.object({ summary: z.string().default(''), daily_window: z.string().nullable().default(null), weekend_only_windows: z.string().nullable().default(null) });
const SeasonalEventSchema = z.object({ name: z.string().min(1), when: z.string().min(1), description: z.string().min(1) });

const CoasterTierSchema = z.enum(['world_class', 'standout', 'solid', 'filler']);
const CoasterAudienceSchema = z.enum(['thrill', 'family', 'kiddie']);
const TypicalWaitTierSchema = z.enum(['high', 'moderate', 'low']);
const ParkDiningSchema = z.object({ overview: z.string().default(''), must_eats: z.array(z.string()).default([]), best_times_and_tips: z.string().default('') });

const CoasterSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  former_names: z.array(z.string()).default([]),
  coordinates: CoordinatesSchema.nullable().default(null),
  status: z.enum(['operating', 'defunct', 'sbno', 'under_retrack', 'closed_for_season']),
  type: z.string().min(1),
  tier: CoasterTierSchema.default('solid'),
  audience: CoasterAudienceSchema.default('thrill'),
  typical_wait: TypicalWaitTierSchema.default('moderate'),
  capacity_tier: z.enum(['High', 'Medium', 'Low']),
  min_height_inches: z.number().nonnegative().nullable().optional(),
  height_ft: z.number().nonnegative().nullable().optional(),
  drop_ft: z.number().nonnegative().nullable().optional(),
  speed_mph: z.number().nonnegative().nullable().optional(),
  length_ft: z.number().nonnegative().nullable().optional(),
  consensus_rating: z.number().min(0).max(5).nullable().optional(),
  thrill_intensity: z.number().min(1).max(5).nullable().optional(),
  manufacturer: z.string().min(1).optional(),
  opened_year: z.number().int().min(1880).max(2035).nullable().optional(),
  closed_year: z.number().int().min(1880).max(2035).nullable().optional(),
  is_indoor: z.boolean().default(false),
  restraint_type: z.string().min(1).optional(),
  clone_model: z.string().min(1).optional(),
  loose_article_policy: CoasterLooseArticlePolicySchema.optional(),
  night_ride_tier: NightRideTierSchema.default('standard'),
  ride_profile: z.string().default(''),
  records_and_pedigree: z.string().default(''),
  operations_notes: z.string().default(''),
  status_note: z.string().default(''),
  other_notes: z.string().default(''),
});

const ParkFreshnessSchema = z.object({ last_verified_at: z.string(), verification_source: z.string(), status_notes: z.string() });

export const ParkSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  name: z.string().min(1),
  former_names: z.array(z.string()).default([]),
  city: z.string().min(1),
  state: z.string().min(1),
  country: z.string().min(1),
  timezone: z.string().min(1),
  coordinates: CoordinatesSchema,
  chain: z.string().min(1),
  has_water_park: z.boolean(),
  consensus_rating: z.number().min(0).max(5).nullable().optional(),
  website_url: SafeHttpUrlSchema.default(''),
  operating_calendar: OperatingCalendarSchema.default({ summary: '', daily_window: null, weekend_only_windows: null }),
  seasonal_events: z.array(SeasonalEventSchema).default([]),
  skip_the_line_name: z.string().default(''),
  recommended_days: RecommendedVisitDaysSchema.default(1),
  reliability_and_weather_note: z.string().default(''),
  loose_article_policy: LooseArticlePolicySchema.default('mixed'),
  loose_article_note: z.string().default(''),
  parking_note: z.string().default(''),
  shade_rating: ShadeRatingSchema.optional(),
  topography: ParkTopographySchema.default('Rolling Hills'),
  overview: z.string().default(''),
  beyond_coasters: z.array(z.string()).default([]),
  notable_flat_rides: z.array(NotableFlatRideSchema).default([]),
  lineup_summary: z.string().default(''),
  rope_drop_strategy: z.string().default(''),
  shade_and_heat_notes: z.string().default(''),
  dining: ParkDiningSchema.default({ overview: '', must_eats: [], best_times_and_tips: '' }),
  lodging_and_area: z.string().default(''),
  other_notes: z.string().default(''),
  freshness: ParkFreshnessSchema,
  coasters: z.array(CoasterSchema),
});

const RideEntrySchema = z.object({
  date: CalendarDateSchema,
  time_of_day: z.enum(['day', 'night', 'unspecified']),
});

const CoasterCreditSchema = z.object({
  never_again: z.boolean().default(false),
  notes: z.string().default(''),
  rides: z.array(RideEntrySchema).default([]),
});

const HouseholdMemberSchema = z.object({
  uid: z.string().min(1),
  displayName: z.string().trim().min(1),
  email: z.string().default(''),
});

const HouseholdPreferencesSchema = z.object({
  max_drive_hours_park_day: z.number().positive(),
  max_drive_hours_travel_day: z.number().positive(),
  sister_park_cluster_radius_miles: z.number().positive(),
  max_en_route_detour_minutes: z.number().positive(),
  default_pacing_style: z.enum(['credit_run', 'balanced', 'completionist']),
  party_transit_pace: z.enum(['agile_adults', 'relaxed_cruisers', 'stroller_family']),
  max_combined_day_hours: z.number().positive(),
  brand_blacklist: z.array(z.string().trim().min(1)),
  default_stay_until_close: z.boolean(),
  include_water_parks: z.boolean(),
  include_roadside_oddities: z.boolean(),
  avoid_tolls: z.boolean(),
  min_weeks_between_trips: z.number().nonnegative(),
  max_vacation_days_per_month: z.number().nonnegative(),
});

export const HouseholdSettingsDocSchema = z.object({
  id: z.string().min(1),
  name: z.string().default('Household'),
  gemini_api_key: z.string().default(''),
  home_base: z.object({
    city: z.string().trim().min(1),
    state: z.string().trim().min(1),
    coordinates: CoordinatesSchema,
  }),
  preferences: HouseholdPreferencesSchema,
});

export const MemberRecordSchema = z.object({
  uid: z.string().min(1),
  displayName: z.string().min(1),
  email: z.string().default(''),
  credits: z.record(z.string(), CoasterCreditSchema).default({}),
});

export const HouseholdSchema = HouseholdSettingsDocSchema.extend({
  members: z.array(HouseholdMemberSchema).default([]),
  credits: z.record(z.string(), z.record(z.string(), CoasterCreditSchema)).default({}),
});

const DriveLegSchema = z.object({
  from_name: z.string().min(1),
  from_coords: CoordinatesSchema.optional(),
  to_name: z.string().min(1),
  to_coords: CoordinatesSchema.optional(),
  duration_hours: z.number().nonnegative().optional(),
  distance_miles: z.number().nonnegative().optional(),
  road_strip_markdown: z.string().optional(),
});

const TripParkStopSchema = z.object({
  park_id: z.string().min(1),
  calculated_duration_hours: z.number().nonnegative().optional(),
  calendar_source: z.enum(['official', 'extrapolated']).optional(),
  target_coaster_ids: z.array(z.string()).default([]),
  park_strip_markdown: z.string().optional(),
});

const TripDaySchema = z.object({
  day_number: z.number().int().positive(),
  date: z.string(),
  drive_legs: z.array(DriveLegSchema).default([]),
  parks: z.array(TripParkStopSchema).default([]),
  evening_strip_markdown: z.string().optional(),
});

export const TripSchema = z.object({
  id: z.string().min(1),
  household_id: z.string().min(1),
  title: z.string().trim().min(1),
  status: z.enum(['planning', 'active', 'completed']).default('planning'),
  start_date: z.string(),
  end_date: z.string(),
  party_composition: z
    .object({
      adults: z.number().int().nonnegative(),
      children: z.number().int().nonnegative(),
      min_child_height_inches: z.number().nonnegative(),
      rider_swap_enabled: z.boolean(),
    })
    .optional(),
  pace_settings: z
    .object({
      touring_style: z.enum(['credit_run', 'balanced', 'completionist']),
      party_pace: z.enum(['agile_adults', 'relaxed_cruisers', 'stroller_family']),
    })
    .optional(),
  packing_checklist: z
    .array(z.object({ item: z.string(), checked: z.boolean() }))
    .default([]),
  days: z.array(TripDaySchema).default([]),
});

export const CreditLogInputSchema = z.object({
  coasterId: z.string().min(1),
  memberUids: z.array(z.string().min(1)).min(1),
  date: CalendarDateSchema,
  timeOfDay: z.enum(['day', 'night', 'unspecified']),
  notes: z.string().optional(),
  neverAgain: z.boolean().optional(),
});

export const CreditMetaUpdateInputSchema = z.object({
  coasterId: z.string().min(1),
  memberUid: z.string().min(1),
  neverAgain: z.boolean().optional(),
  notes: z.string().optional(),
});

export const CreditRemoveInputSchema = z.object({
  coasterId: z.string().min(1),
  memberUid: z.string().min(1),
  date: CalendarDateSchema,
  timeOfDay: z.enum(['day', 'night', 'unspecified']),
});

export const RideDateToggleInputSchema = z.object({
  coasterId: z.string().min(1),
  memberUid: z.string().min(1),
  date: CalendarDateSchema,
  add: z.array(z.enum(['day', 'night', 'unspecified'])).default([]),
  remove: z.array(z.enum(['day', 'night', 'unspecified'])).default([]),
});

export const MemberDisplayNameInputSchema = z.object({
  memberUid: z.string().min(1),
  displayName: z.string().trim().min(1, 'Display name is required.').max(40, 'Display name must be 40 characters or fewer.'),
});

export const HouseholdSettingsPatchSchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    gemini_api_key: z.string().optional(),
    home_base: z
      .object({
        city: z.string().trim().min(1),
        state: z.string().trim().min(1),
        coordinates: CoordinatesSchema,
      })
      .optional(),
    preferences: HouseholdPreferencesSchema.partial().optional(),
  })
  .strict();
