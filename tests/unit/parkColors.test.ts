import { describe, expect, it } from 'vitest';
import {
  buildChainLegend,
  countOperatingCoasters,
  getParkChainColor,
} from '../../src/domain/parkColors';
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
});
