import { describe, expect, it } from 'vitest';
import {
  buildChainLegend,
  buildMapLegend,
  countOperatingCoasters,
  getParkChainColor,
  resolveParkPinColor,
} from '../../src/domain/parkColors';
import { buildExploreParkItems } from '../../src/domain/exploreFilters';
import { DEFAULT_HOUSEHOLD } from '../../src/domain/schemas';
import { loadSeedCatalog } from '../../src/domain/seedCatalog';

describe('parkColors', () => {
  it('maps known chains with case/whitespace normalization and no emerald tones', () => {
    const sf = getParkChainColor('  six flags ');
    const herschend = getParkChainColor('HERSCHEND');
    const ib = getParkChainColor('IB Parks');
    const ind = getParkChainColor('independent');

    expect(sf).toEqual({
      chain: 'Six Flags',
      label: 'Six Flags',
      fill: '#2563eb',
      stroke: '#93c5fd',
    });
    expect(herschend.fill).toBe('#f59e0b');
    expect(ib.fill).toBe('#a855f7');
    expect(ind.fill).toBe('#f43f5e');

    const fills = new Set([sf.fill, herschend.fill, ib.fill, ind.fill]);
    expect(fills.size).toBe(4);
  });

  it('falls back cleanly for unknown or empty chains', () => {
    expect(getParkChainColor('SeaWorld Parks')).toEqual({
      chain: 'SeaWorld Parks',
      label: 'SeaWorld Parks',
      fill: '#38bdf8',
      stroke: '#bae6fd',
    });

    expect(getParkChainColor('   ')).toEqual({
      chain: 'Other',
      label: 'Other',
      fill: '#38bdf8',
      stroke: '#bae6fd',
    });
  });

  it('builds sorted chain legend across all 46 seed catalog parks', () => {
    const parks = loadSeedCatalog();
    const legend = buildChainLegend(parks);

    expect(legend.map((entry) => ({ label: entry.label, count: entry.count }))).toEqual([
      { label: 'Independent', count: 23 },
      { label: 'Six Flags', count: 13 },
      { label: 'Herschend', count: 8 },
      { label: 'IB Parks', count: 2 },
    ]);

    const total = legend.reduce((sum, entry) => sum + entry.count, 0);
    expect(total).toBe(46);
  });

  it('counts only operating coasters for a park', () => {
    const parks = loadSeedCatalog();
    const kingsIsland = parks.find((park) => park.slug === 'kings-island');
    expect(kingsIsland).toBeDefined();
    if (!kingsIsland) return;

    const synthetic = {
      ...kingsIsland,
      coasters: kingsIsland.coasters.map((coaster, index) =>
        index === 0 ? { ...coaster, status: 'defunct' as const } : coaster
      ),
    };

    expect(countOperatingCoasters(synthetic)).toBe(
      countOperatingCoasters(kingsIsland) - 1
    );
  });

  it('resolves pin colors and legends across chain, duration, pass, and visited modes', () => {
    const parks = loadSeedCatalog();
    const uid = DEFAULT_HOUSEHOLD.members[0]?.uid ?? 'usr_01hk000001';
    const uid2 = DEFAULT_HOUSEHOLD.members[1]?.uid ?? 'usr_01hk000002';
    const strickers = parks.find((p) => p.slug === 'strickers-grove');
    const kingsIsland = parks.find((p) => p.slug === 'kings-island');
    expect(strickers).toBeDefined();
    expect(kingsIsland).toBeDefined();
    if (!strickers || !kingsIsland) return;

    const strickersOperating = strickers.coasters.filter((c) => c.status === 'operating');
    const kiFirst = kingsIsland.coasters[0];
    const household = {
      ...DEFAULT_HOUSEHOLD,
      credits: {
        [uid]: {
          ...Object.fromEntries(
            strickersOperating.map((c) => [
              c.id,
              { never_again: false, notes: '', rides: [{ date: '2026-06-01', time_of_day: 'day' as const }] },
            ])
          ),
          ...(kiFirst
            ? {
                [kiFirst.id]: {
                  never_again: false,
                  notes: '',
                  rides: [{ date: '2026-06-02', time_of_day: 'night' as const }],
                },
              }
            : {}),
        },
        [uid2]: Object.fromEntries(
          strickersOperating.map((c) => [
            c.id,
            { never_again: false, notes: '', rides: [{ date: '2026-06-01', time_of_day: 'day' as const }] },
          ])
        ),
      },
    };

    const items = buildExploreParkItems(parks, household);
    const kiItem = items.find((i) => i.park.slug === 'kings-island');
    const strickersItem = items.find((i) => i.park.slug === 'strickers-grove');
    expect(kiItem).toBeDefined();
    expect(strickersItem).toBeDefined();
    if (!kiItem || !strickersItem) return;

    expect(resolveParkPinColor(kiItem, 'pass').label).toBe('Pass + Fast Lane');
    expect(resolveParkPinColor(strickersItem, 'pass').label).toBe('Separate Ticket');
    expect(resolveParkPinColor(strickersItem, 'visited').label).toBe('100% Coasters');
    expect(resolveParkPinColor(kiItem, 'visited').label).toBe('Visited');

    for (const mode of ['chain', 'duration', 'pass', 'visited'] as const) {
      const legend = buildMapLegend(items, mode);
      expect(legend.length).toBeGreaterThan(0);
      expect(legend.reduce((sum, e) => sum + e.count, 0)).toBe(46);
    }
  });
});
