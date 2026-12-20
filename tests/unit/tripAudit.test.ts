import { describe, expect, it } from 'vitest';
import initialCatalog from '../../src/data/initialCatalog.json';
import { calculateParkBaselineHours } from '../../src/domain/pacingMath';
import { DEFAULT_HOUSEHOLD, ParkSchema } from '../../src/domain/schemas';
import { auditTrip } from '../../src/domain/tripAudit';
import type { Park, Trip } from '../../src/domain/types';

const PARKS: Park[] = initialCatalog.map((raw) => ParkSchema.parse(raw));
const PARKS_BY_ID: Record<string, Park> = Object.fromEntries(PARKS.map((p) => [p.id, p]));
const KINGS_ISLAND = PARKS.find((p) => p.slug === 'kings-island');
const CEDAR_POINT = PARKS.find((p) => p.slug === 'cedar-point');
const HERSHEYPARK = PARKS.find((p) => p.slug === 'hersheypark');

describe('domain/tripAudit', () => {
  it('passes a clean park day without warnings or errors', () => {
    expect(KINGS_ISLAND).toBeDefined();
    if (!KINGS_ISLAND) return;

    const trip: Trip = {
      id: 'trp_clean',
      household_id: DEFAULT_HOUSEHOLD.id,
      title: 'Local KI Day',
      status: 'planning',
      start_date: '2026-06-15',
      end_date: '2026-06-15',
      packing_checklist: [],
      days: [
        {
          day_number: 1,
          date: '2026-06-15',
          drive_legs: [{ from_name: 'Mason, OH', to_name: 'Kings Island', duration_hours: 0.3 }],
          parks: [
            {
              park_id: KINGS_ISLAND.id,
              calculated_duration_hours: 8.0,
              calendar_source: 'official',
              target_coaster_ids: [],
            },
          ],
        },
      ],
    };

    const result = auditTrip(trip, DEFAULT_HOUSEHOLD, PARKS_BY_ID);
    expect(result.isValid).toBe(true);
    expect(result.warnings).toHaveLength(0);
  });

  it('flags drive ceiling, combined fatigue, double-header overload/transit, extrapolated calendars, and blacklisted brands', () => {
    expect(CEDAR_POINT).toBeDefined();
    expect(HERSHEYPARK).toBeDefined();
    if (!CEDAR_POINT || !HERSHEYPARK) return;

    const trip: Trip = {
      id: 'trp_violations',
      household_id: DEFAULT_HOUSEHOLD.id,
      title: 'Overstuffed Marathon',
      status: 'planning',
      start_date: '2026-07-04',
      end_date: '2026-07-04',
      packing_checklist: [],
      days: [
        {
          day_number: 1,
          date: '2026-07-04',
          drive_legs: [
            {
              from_name: 'Mason, OH',
              to_name: 'Cedar Point',
              duration_hours: 6.0,
              road_strip_markdown: "Quick stop at Buc-ee's on exit 10.",
            },
          ],
          parks: [
            {
              park_id: CEDAR_POINT.id,
              calculated_duration_hours: 8.5,
              calendar_source: 'extrapolated',
              target_coaster_ids: [],
            },
            {
              park_id: HERSHEYPARK.id,
              calculated_duration_hours: 7.0,
              calendar_source: 'official',
              target_coaster_ids: [],
            },
          ],
        },
      ],
    };

    const result = auditTrip(trip, DEFAULT_HOUSEHOLD, PARKS_BY_ID);
    const types = new Set(result.warnings.map((w) => w.type));

    expect(result.isValid).toBe(false);
    expect(types.has('DRIVE_CEILING_EXCEEDED')).toBe(true);
    expect(types.has('COMBINED_FATIGUE_EXCEEDED')).toBe(true);
    expect(types.has('EXTRAPOLATED_CALENDAR')).toBe(true);
    expect(types.has('DOUBLE_HEADER_OVERLOAD')).toBe(true);
    expect(types.has('DOUBLE_HEADER_TRANSIT_EXCEEDED')).toBe(true);
    expect(types.has('BLACKLISTED_BRAND_DETECTED')).toBe(true);
  });

  it('checks 3-park transit pairs beyond the first two and honors never_again', () => {
    const strickersGrove = PARKS.find((p) => p.slug === 'strickers-grove');
    expect(KINGS_ISLAND).toBeDefined();
    expect(strickersGrove).toBeDefined();
    expect(HERSHEYPARK).toBeDefined();
    if (!KINGS_ISLAND || !strickersGrove || !HERSHEYPARK) return;

    const uid1 = DEFAULT_HOUSEHOLD.members[0]?.uid ?? 'usr_01hk000001';
    const uid2 = DEFAULT_HOUSEHOLD.members[1]?.uid ?? 'usr_01hk000002';
    const anchorId = KINGS_ISLAND.coasters[0]?.id ?? '';

    const householdWithSkip: typeof DEFAULT_HOUSEHOLD = {
      ...DEFAULT_HOUSEHOLD,
      credits: {
        [uid1]: { [anchorId]: { never_again: true, notes: '', rides: [] } },
        [uid2]: { [anchorId]: { never_again: true, notes: '', rides: [] } },
      },
    };

    const threeParkTrip: Trip = {
      id: 'trp_three_parks',
      household_id: DEFAULT_HOUSEHOLD.id,
      title: 'Three Park Check',
      status: 'planning',
      start_date: '2026-08-01',
      end_date: '2026-08-01',
      packing_checklist: [],
      days: [
        {
          day_number: 1,
          date: '2026-08-01',
          drive_legs: [],
          parks: [
            { park_id: KINGS_ISLAND.id, target_coaster_ids: [] },
            { park_id: strickersGrove.id, target_coaster_ids: [] },
            { park_id: HERSHEYPARK.id, target_coaster_ids: [] },
          ],
        },
      ],
    };

    const result = auditTrip(threeParkTrip, householdWithSkip, PARKS_BY_ID);
    expect(result.warnings.some((w) => w.type === 'DOUBLE_HEADER_TRANSIT_EXCEEDED')).toBe(true);
    const fullStandbyHours = calculateParkBaselineHours(KINGS_ISLAND, {
      touringStyle: DEFAULT_HOUSEHOLD.preferences.default_pacing_style,
      partyPace: DEFAULT_HOUSEHOLD.preferences.party_transit_pace,
    }).durationHours;
    const kiMetric = result.dayMetrics[0]?.parkClassifications[0];
    expect(kiMetric?.durationHours).toBeGreaterThan(0);
    expect(kiMetric?.durationHours).toBeLessThan(fullStandbyHours);

    const overloadedThreePark: Trip = {
      ...threeParkTrip,
      id: 'trp_three_overload',
      days: [
        {
          day_number: 1,
          date: '2026-08-01',
          drive_legs: [{ from_name: 'Mason, OH', to_name: "Buc-ee's Express", duration_hours: 0.5 }],
          parks: [
            { park_id: KINGS_ISLAND.id, calculated_duration_hours: 5.0, target_coaster_ids: [] },
            { park_id: HERSHEYPARK.id, calculated_duration_hours: 5.0, target_coaster_ids: [] },
            { park_id: strickersGrove.id, calculated_duration_hours: 2.0, target_coaster_ids: [] },
          ],
        },
      ],
    };
    const overloadedAudit = auditTrip(overloadedThreePark, DEFAULT_HOUSEHOLD, PARKS_BY_ID);
    const overloadedTypes = new Set(overloadedAudit.warnings.map((w) => w.type));
    expect(overloadedTypes.has('DOUBLE_HEADER_OVERLOAD')).toBe(true);
    expect(overloadedTypes.has('BLACKLISTED_BRAND_DETECTED')).toBe(true);
  });
});
