import { describe, expect, it } from 'vitest';
import initialCatalog from '../../src/data/initialCatalog.json';
import {
  calculateParkBaselineHours,
  calculateUnriddenYield,
  classifyVisitDuration,
  computeCreditStats,
  formatVisitDaysLabel,
  getHouseholdNeverAgainIds,
  resolveEffectiveVisitDays,
  visitDaysToFilterTier,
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

  it('computes Time-to-Conquer with touring style, never_again exclusion, and rider swap', () => {
    expect(KINGS_ISLAND).toBeDefined();
    if (!KINGS_ISLAND) return;

    const creditRun = calculateParkBaselineHours(KINGS_ISLAND, {
      touringStyle: 'credit_run',
      partyPace: 'agile_adults',
    });
    const standby = calculateParkBaselineHours(KINGS_ISLAND, {
      touringStyle: 'balanced',
      partyPace: 'agile_adults',
    });
    const completionist = calculateParkBaselineHours(KINGS_ISLAND, {
      touringStyle: 'completionist',
      partyPace: 'agile_adults',
    });
    expect(creditRun.durationMinutes).toBeLessThan(standby.durationMinutes);
    expect(standby.durationMinutes).toBeLessThan(completionist.durationMinutes);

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

  it('tracks unridden yield and household credit stats accurately', () => {
    expect(KINGS_ISLAND).toBeDefined();
    if (!KINGS_ISLAND) return;

    const anchorCoaster = KINGS_ISLAND.coasters.find(
      (c) => c.status === 'operating' && c.tier === 'world_class'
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
    expect(afterRideYield.unriddenWorldClass).toBe(fullYield.unriddenWorldClass - 1);

    const stats = computeCreditStats([KINGS_ISLAND], household);
    expect(stats.memberCounts[uid1]).toBe(1);
    expect(stats.memberCounts[uid2]).toBe(1);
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
      expect(defunctStats.memberCounts[uid1]).toBe(2);
      expect(defunctStats.memberCounts[uid2]).toBe(2);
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

  it('models crowdLevel multipliers and unridden_only credit scope', () => {
    expect(KINGS_ISLAND).toBeDefined();
    if (!KINGS_ISLAND) return;

    const weekday = calculateParkBaselineHours(KINGS_ISLAND, {
      crowdLevel: 'weekday_offpeak',
    });
    const weekend = calculateParkBaselineHours(KINGS_ISLAND, {
      crowdLevel: 'typical_weekend',
    });
    const peak = calculateParkBaselineHours(KINGS_ISLAND, {
      crowdLevel: 'peak_saturday',
    });

    expect(weekday.durationMinutes).toBeLessThan(weekend.durationMinutes);
    expect(weekend.durationMinutes).toBeLessThan(peak.durationMinutes);
    expect(weekday.visitClassification).not.toBe(peak.visitClassification);

    const operatingIds = KINGS_ISLAND.coasters
      .filter((c) => c.status === 'operating')
      .map((c) => c.id);
    const partialRidden = new Set(operatingIds.slice(0, 5));

    const unriddenOnly = calculateParkBaselineHours(KINGS_ISLAND, {
      creditScope: 'unridden_only',
      riddenCoasterIds: partialRidden,
    });
    expect(unriddenOnly.activeCoasterCount).toBe(operatingIds.length - 5);
    expect(unriddenOnly.durationMinutes).toBeLessThan(weekend.durationMinutes);

    const allRidden = calculateParkBaselineHours(KINGS_ISLAND, {
      creditScope: 'unridden_only',
      riddenCoasterIds: new Set(operatingIds),
    });
    expect(allRidden.activeCoasterCount).toBe(0);
    expect(allRidden.durationHours).toBe(0);
  });

  it('derives wait time from typical_wait independently of coaster tier', () => {
    expect(KINGS_ISLAND).toBeDefined();
    if (!KINGS_ISLAND) return;
    const sample = KINGS_ISLAND.coasters.find((c) => c.status === 'operating');
    expect(sample).toBeDefined();
    if (!sample) return;

    const worldClassLowWait: Park = {
      ...KINGS_ISLAND,
      coasters: [{ ...sample, tier: 'world_class', typical_wait: 'low' }],
    };
    const fillerHighWait: Park = {
      ...KINGS_ISLAND,
      coasters: [{ ...sample, tier: 'filler', typical_wait: 'high' }],
    };

    const wcResult = calculateParkBaselineHours(worldClassLowWait);
    const fillerResult = calculateParkBaselineHours(fillerHighWait);
    expect(wcResult.durationMinutes).toBeLessThan(fillerResult.durationMinutes);
  });

  it('shifts recommended_days across touring styles and maps labels and filter tiers', () => {
    expect(resolveEffectiveVisitDays(3, 'credit_run')).toBe(2);
    expect(resolveEffectiveVisitDays(2, 'credit_run')).toBe(1);
    expect(resolveEffectiveVisitDays(1, 'credit_run')).toBe(1);
    expect(resolveEffectiveVisitDays(0.5, 'credit_run')).toBe(0.5);

    expect(resolveEffectiveVisitDays(3, 'balanced')).toBe(3);
    expect(resolveEffectiveVisitDays(2, 'balanced')).toBe(2);
    expect(resolveEffectiveVisitDays(1, 'balanced')).toBe(1);
    expect(resolveEffectiveVisitDays(0.5, 'balanced')).toBe(0.5);

    expect(resolveEffectiveVisitDays(0.5, 'completionist')).toBe(1);
    expect(resolveEffectiveVisitDays(1, 'completionist')).toBe(2);
    expect(resolveEffectiveVisitDays(2, 'completionist')).toBe(3);
    expect(resolveEffectiveVisitDays(3, 'completionist')).toBe(3);

    expect(formatVisitDaysLabel(0.5)).toBe('1/2 Day');
    expect(formatVisitDaysLabel(1)).toBe('Full Day');
    expect(formatVisitDaysLabel(2)).toBe('2 Days');
    expect(formatVisitDaysLabel(3)).toBe('3 Days');

    expect(visitDaysToFilterTier(0.5)).toBe('half_day');
    expect(visitDaysToFilterTier(1)).toBe('full_day');
    expect(visitDaysToFilterTier(2)).toBe('two_days');
    expect(visitDaysToFilterTier(3)).toBe('three_days');
  });
});
