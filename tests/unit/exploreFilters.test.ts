import { describe, expect, it } from 'vitest';
import {
  buildExploreParkItems,
  filterExploreParkItems,
  getAvailableChains,
  resolveOverlapCycleTarget,
  resolveSelectedParkItem,
} from '../../src/domain/exploreFilters';
import { DEFAULT_HOUSEHOLD } from '../../src/domain/schemas';
import { loadSeedCatalog } from '../../src/domain/seedCatalog';

describe('domain/exploreFilters', () => {
  const parks = loadSeedCatalog();
  const items = buildExploreParkItems(parks, DEFAULT_HOUSEHOLD);

  it('builds 46 items sorted closest-first from Home Base', () => {
    expect(items).toHaveLength(46);
    expect(items[0]?.park.slug).toBe('kings-island');
    for (let i = 1; i < items.length; i += 1) {
      const prev = items[i - 1];
      const curr = items[i];
      if (prev && curr) {
        expect(curr.drive.driveMinutes).toBeGreaterThanOrEqual(prev.drive.driveMinutes);
      }
    }
  });

  it('matches coasters and former coaster names in unified search', () => {
    const maverickHits = filterExploreParkItems(items, { q: 'Maverick' });
    expect(maverickHits).toHaveLength(1);
    expect(maverickHits[0]?.park.slug).toBe('cedar-point');
    expect(maverickHits[0]?.matchedCoasters.some((hit) => hit.coaster.name === 'Maverick')).toBe(
      true
    );

    const syntheticFormer = items.map((item) =>
      item.park.slug === 'kings-island'
        ? {
            ...item,
            park: {
              ...item.park,
              coasters: item.park.coasters.map((c, idx) =>
                idx === 0 ? { ...c, former_names: ['Top Gun Legacy'] } : c
              ),
            },
          }
        : item
    );
    const formerHits = filterExploreParkItems(syntheticFormer, { q: 'Top Gun Legacy' });
    expect(formerHits).toHaveLength(1);
    expect(formerHits[0]?.matchedCoasters[0]?.matchedFormerName).toBe('Top Gun Legacy');
  });

  it('filters cleanly by chain, maxDriveHours, visitLength, and combined constraints', () => {
    const herschend = filterExploreParkItems(items, { chain: 'herschend' });
    expect(herschend.length).toBe(8);
    expect(herschend.every((item) => item.park.chain === 'Herschend')).toBe(true);

    const withinFive = filterExploreParkItems(items, { maxDriveHours: 5 });
    expect(withinFive.length).toBeGreaterThan(0);
    expect(withinFive.every((item) => item.drive.driveHours <= 5)).toBe(true);

    const halfDay = filterExploreParkItems(items, { visitLength: 'half_day' });
    expect(halfDay.length).toBeGreaterThan(0);
    expect(halfDay.every((item) => item.visitTier === 'half_day')).toBe(true);

    const none = filterExploreParkItems(items, { q: 'NonexistentCoasterXYZ' });
    expect(none).toEqual([]);
  });

  it('lists chains sorted by frequency and matches cloned coaster models in search', () => {
    const chains = getAvailableChains(parks);
    expect(chains[0]).toBe('Independent');
    expect(chains).toContain('Six Flags');
    expect(chains).toContain('Herschend');
    expect(chains).toContain('IB Parks');

    const slcHits = filterExploreParkItems(items, { q: 'SLC' });
    expect(slcHits.some((h) => h.park.slug === 'wild-adventures')).toBe(true);
    expect(slcHits.some((h) => h.park.slug === 'canadas-wonderland')).toBe(true);

    const boomerangHits = filterExploreParkItems(items, { q: 'Vekoma Boomerang' });
    expect(boomerangHits.some((h) => h.park.slug === 'carowinds')).toBe(true);
    expect(boomerangHits.some((h) => h.park.slug === 'hersheypark')).toBe(true);
  });

  it('cycles deterministically through overlapping park pins only', () => {
    expect(resolveOverlapCycleTarget(['kings-island'], 'kings-island', undefined)).toBe('kings-island');

    const twoParks = ['kings-island', 'strickers-grove'];
    expect(resolveOverlapCycleTarget(twoParks, 'kings-island', undefined)).toBe('kings-island');
    expect(resolveOverlapCycleTarget(twoParks, 'kings-island', 'kings-island')).toBe('strickers-grove');
    expect(resolveOverlapCycleTarget(twoParks, 'kings-island', 'strickers-grove')).toBe('kings-island');

    const threeParks = ['dorney-park', 'hersheypark', 'knoebels'];
    expect(resolveOverlapCycleTarget(threeParks, 'hersheypark', undefined)).toBe('hersheypark');
    expect(resolveOverlapCycleTarget(threeParks, 'hersheypark', 'hersheypark')).toBe('knoebels');
    expect(resolveOverlapCycleTarget(threeParks, 'hersheypark', 'knoebels')).toBe('dorney-park');
    expect(resolveOverlapCycleTarget(threeParks, 'hersheypark', 'dorney-park')).toBe('hersheypark');
  });

  it('resolves selected parks across active filter matches, outside-filter fallbacks, and unknown slugs', () => {
    const sixFlagsOnly = filterExploreParkItems(items, { chain: 'Six Flags' });

    expect(resolveSelectedParkItem(sixFlagsOnly, items, undefined)).toEqual({
      item: undefined,
      isOutsideFilter: false,
    });

    const inFilter = resolveSelectedParkItem(sixFlagsOnly, items, 'kings-island');
    expect(inFilter.item?.park.slug).toBe('kings-island');
    expect(inFilter.isOutsideFilter).toBe(false);

    const outsideFilter = resolveSelectedParkItem(sixFlagsOnly, items, 'strickers-grove');
    expect(outsideFilter.item?.park.slug).toBe('strickers-grove');
    expect(outsideFilter.isOutsideFilter).toBe(true);

    expect(resolveSelectedParkItem(sixFlagsOnly, items, 'does-not-exist')).toEqual({
      item: undefined,
      isOutsideFilter: false,
    });
  });
});
