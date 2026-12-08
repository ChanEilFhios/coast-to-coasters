import { describe, expect, it } from 'vitest';
import initialCatalog from '../../src/data/initialCatalog.json';
import {
  calculateParkBaselineHours,
  calculateUnriddenYield,
  classifyVisitDuration,
  computeCreditStats,
  evaluatePassPrivilegesForPark,
  getHouseholdNeverAgainIds,
} from '../../src/domain/pacingMath';
import { DEFAULT_HOUSEHOLD, ParkSchema } from '../../src/domain/schemas';
import type { Household, Park } from '../../src/domain/types';

const PARKS: Park[] = initialCatalog.map((raw) => ParkSchema.parse(raw));
const KINGS_ISLAND = PARKS.find((p) => p.slug === 'kings-island');

describe('domain/pacingMath', () => {
  it('classifies visit durations accurately at every boundary', () => {
    expect(classifyVisitDuration(4.5)).toBe('Half-Day Squeeze (≤ 4.5h)');
    expect(classifyVisitDuration(5.0)).toBe('Solid Single Day (5–8.5h)');
    expect(classifyVisitDuration(8.5)).toBe('Solid Single Day (5–8.5h)');
    expect(classifyVisitDuration(9.0)).toBe('Full-Throttle Day (9–12h)');
    expect(classifyVisitDuration(12.0)).toBe('Full-Throttle Day (9–12h)');
    expect(classifyVisitDuration(12.5)).toBe('Mandatory Multi-Day Anchor (12h+)');
  });

  it('computes Time-to-Conquer with Fast Lane, never_again exclusion, and rider swap', () => {
    expect(KINGS_ISLAND).toBeDefined();
    if (!KINGS_ISLAND) return;

    const standby = calculateParkBaselineHours(KINGS_ISLAND, {
      touringStyle: 'balanced',
      partyPace: 'agile_adults',
      fastpassStrategy: 'standby',
    });
    const express = calculateParkBaselineHours(KINGS_ISLAND, {
      touringStyle: 'balanced',
      partyPace: 'agile_adults',
      fastpassStrategy: 'express',
    });
    expect(express.durationMinutes).toBeLessThan(standby.durationMinutes);

    const beastId = KINGS_ISLAND.coasters[0]?.id ?? '';
    const excluded = calculateParkBaselineHours(KINGS_ISLAND, {
      neverAgainCoasterIds: new Set([beastId]),
    });
    expect(excluded.activeCoasterCount).toBe(standby.activeCoasterCount - 1);

    const familySwap = calculateParkBaselineHours(KINGS_ISLAND, {
      partyComposition: {
        adults: 2,
        children: 1,
        min_child_height_inches: 40,
        rider_swap_enabled: true,
      },
    });
    expect(familySwap.riderSwapCoasterCount).toBeGreaterThan(0);
    expect(familySwap.durationMinutes).toBeGreaterThan(standby.durationMinutes);
  });

  it('evaluates active pass privileges and per-park exclusions', () => {
    expect(KINGS_ISLAND).toBeDefined();
    if (!KINGS_ISLAND) return;

    const covered = evaluatePassPrivilegesForPark(
      KINGS_ISLAND,
      DEFAULT_HOUSEHOLD.active_season_passes
    );
    expect(covered.hasPassAdmission).toBe(true);
    expect(covered.includesDining).toBe(true);
    expect(covered.includesFastLane).toBe(true);

    const basePass = DEFAULT_HOUSEHOLD.active_season_passes[0];
    expect(basePass).toBeDefined();
    if (!basePass) return;

    const excluded = evaluatePassPrivilegesForPark(KINGS_ISLAND, [
      { ...basePass, dining_excluded_park_ids: [KINGS_ISLAND.id] },
    ]);
    expect(excluded.diningExcluded).toBe(true);
    expect(excluded.includesDining).toBe(false);

    const paddedMultiPass = evaluatePassPrivilegesForPark(KINGS_ISLAND, [
      {
        ...basePass,
        chain: '  six flags ',
        valid_year: 2025,
        includes_all_park_fastlane: false,
        includes_all_park_dining: false,
      },
      { ...basePass, chain: 'Six Flags', valid_year: 2026 },
    ]);
    expect(paddedMultiPass.includesFastLane).toBe(true);
    expect(paddedMultiPass.includesDining).toBe(true);
  });

  it('tracks unridden yield and household credit stats accurately', () => {
    expect(KINGS_ISLAND).toBeDefined();
    if (!KINGS_ISLAND) return;

    const anchorCoaster = KINGS_ISLAND.coasters.find(
      (c) => c.status === 'operating' && c.prestige_tier === 'anchor'
    );
    expect(anchorCoaster).toBeDefined();
    if (!anchorCoaster) return;

    const uid1 = DEFAULT_HOUSEHOLD.members[0]?.uid ?? '';
    const uid2 = DEFAULT_HOUSEHOLD.members[1]?.uid ?? '';

    const household: Household = {
      ...DEFAULT_HOUSEHOLD,
      credits: {
        [uid1]: {
          [anchorCoaster.id]: {
            never_again: false,
            notes: 'Amazing at night',
            rides: [{ date: '2026-06-01', time_of_day: 'night' }],
          },
        },
        [uid2]: {
          [anchorCoaster.id]: {
            never_again: false,
            notes: '',
            rides: [{ date: '2026-06-01', time_of_day: 'night' }],
          },
        },
      },
    };

    const fullYield = calculateUnriddenYield(KINGS_ISLAND, {}, [uid1, uid2]);
    const afterRideYield = calculateUnriddenYield(KINGS_ISLAND, household.credits, [uid1, uid2]);
    expect(afterRideYield.unriddenTotal).toBe(fullYield.unriddenTotal - 1);
    expect(afterRideYield.unriddenAnchors).toBe(fullYield.unriddenAnchors - 1);

    const stats = computeCreditStats([KINGS_ISLAND], household);
    expect(stats.userCount).toBe(1);
    expect(stats.wifeCount).toBe(1);
    expect(stats.bothCount).toBe(1);
    expect(stats.parkCompletionById[KINGS_ISLAND.id]?.bothRiddenCount).toBe(1);

    const defunctCoaster = KINGS_ISLAND.coasters.find((c) => c.status === 'defunct');
    if (defunctCoaster) {
      const withDefunct: Household = {
        ...household,
        credits: {
          [uid1]: {
            ...household.credits[uid1],
            [defunctCoaster.id]: {
              never_again: false,
              notes: 'Classic ride',
              rides: [{ date: '2019-07-01', time_of_day: 'day' }],
            },
          },
          [uid2]: {
            ...household.credits[uid2],
            [defunctCoaster.id]: {
              never_again: false,
              notes: '',
              rides: [{ date: '2019-07-01', time_of_day: 'day' }],
            },
          },
        },
      };
      const defunctStats = computeCreditStats([KINGS_ISLAND], withDefunct);
      expect(defunctStats.userCount).toBe(2);
      expect(defunctStats.wifeCount).toBe(2);
      expect(defunctStats.bothCount).toBe(2);
      expect(defunctStats.parkCompletionById[KINGS_ISLAND.id]?.bothRiddenCount).toBe(1);

      const skipSet = getHouseholdNeverAgainIds({
        ...withDefunct,
        credits: {
          [uid1]: {
            [defunctCoaster.id]: { never_again: true, notes: '', rides: [] },
            [anchorCoaster.id]: { never_again: true, notes: '', rides: [] },
          },
          [uid2]: {
            [defunctCoaster.id]: { never_again: true, notes: '', rides: [] },
            [anchorCoaster.id]: { never_again: false, notes: '', rides: [] },
          },
        },
      });
      expect(skipSet.has(defunctCoaster.id)).toBe(true);
      expect(skipSet.has(anchorCoaster.id)).toBe(false);
    }
  });
});
