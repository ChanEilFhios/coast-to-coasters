import { describe, expect, it } from 'vitest';
import {
  buildChainLegend,
  buildMapLegend,
  countOperatingCoasters,
  deriveChainMonogram,
  getParkChainColor,
  getParkChainMonogram,
  resolveParkPinColor,
} from '../../src/domain/parkColors';
import { buildExploreParkItems } from '../../src/domain/exploreFilters';
import { DEFAULT_HOUSEHOLD } from '../../src/domain/schemas';
import { loadSeedCatalog } from '../../src/domain/seedCatalog';

describe('parkColors', () => {
  it('maps known North American chains with monograms and high-contrast text colors', () => {
    const sf = getParkChainColor('  six flags ');
    const ep = getParkChainColor('Enchanted Parks');
    const herschend = getParkChainColor('HERSCHEND');
    const ib = getParkChainColor('IB Parks');
    const up = getParkChainColor('SeaWorld Parks');
    const disney = getParkChainColor('Disney');
    const universal = getParkChainColor('Universal');
    const legoland = getParkChainColor('LEGOLAND');
    const ind = getParkChainColor('independent');

    expect(sf).toEqual({
      chain: 'Six Flags',
      label: 'Six Flags',
      monogram: 'SF',
      fill: '#2563eb',
      stroke: '#93c5fd',
      textColor: '#ffffff',
    });
    expect(ep.monogram).toBe('EP');
    expect(ep.textColor).toBe('#ffffff');
    expect(herschend.monogram).toBe('H');
    expect(herschend.fill).toBe('#f59e0b');
    expect(herschend.textColor).toBe('#0f172a');
    expect(ib.monogram).toBe('IB');
    expect(ib.fill).toBe('#a855f7');
    expect(up).toMatchObject({ chain: 'United Parks', monogram: 'UP' });
    expect(disney.monogram).toBe('D');
    expect(universal.monogram).toBe('U');
    expect(legoland.monogram).toBe('LL');
    expect(ind.monogram).toBe('');
    expect(ind.fill).toBe('#f43f5e');

    const fills = new Set([sf.fill, ep.fill, herschend.fill, ib.fill, ind.fill]);
    expect(fills.size).toBe(5);
    expect(getParkChainMonogram('Enchanted Parks')).toBe('EP');
    expect(getParkChainMonogram('Independent')).toBe('');
  });

  it('derives deterministic monograms and colors for unknown or empty chains', () => {
    expect(deriveChainMonogram('Grupo Ventura')).toBe('GV');
    expect(deriveChainMonogram('Palace')).toBe('PA');
    expect(deriveChainMonogram('Independent')).toBe('');
    expect(deriveChainMonogram('   ')).toBe('');

    const grupo1 = getParkChainColor('Grupo Ventura');
    const grupo2 = getParkChainColor('grupo ventura');
    expect(grupo1).toEqual({ ...grupo2, chain: 'Grupo Ventura', label: 'Grupo Ventura' });
    expect(grupo1.monogram).toBe('GV');
    expect(grupo1.textColor).toBe('#ffffff');

    const parques = getParkChainColor('Parques Reunidos');
    expect(parques.monogram).toBe('PR');

    const empty = getParkChainColor('   ');
    expect(empty.chain).toBe('Other');
    expect(empty.monogram).toBe('');
  });

  it('builds sorted chain legend across all 46 seed catalog parks', () => {
    const parks = loadSeedCatalog();
    const legend = buildChainLegend(parks);

    expect(legend.map((entry) => ({ label: entry.label, count: entry.count }))).toEqual([
      { label: 'Independent', count: 22 },
      { label: 'Six Flags', count: 10 },
      { label: 'Herschend', count: 8 },
      { label: 'Enchanted Parks', count: 3 },
      { label: 'IB Parks', count: 2 },
      { label: 'United Parks', count: 1 },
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

    expect(resolveParkPinColor(kiItem, 'pass')).toMatchObject({
      label: 'Pass + Fast Lane',
      textColor: '#0f172a',
    });
    expect(resolveParkPinColor(strickersItem, 'pass')).toMatchObject({
      label: 'Separate Ticket',
      textColor: '#ffffff',
    });
    expect(resolveParkPinColor(strickersItem, 'visited')).toMatchObject({
      label: '100% Coasters',
      textColor: '#0f172a',
    });
    expect(resolveParkPinColor(kiItem, 'visited')).toMatchObject({
      label: 'Visited',
      textColor: '#ffffff',
    });
    expect(resolveParkPinColor(kiItem, 'duration').textColor).toBe('#0f172a');

    for (const mode of ['chain', 'duration', 'pass', 'visited'] as const) {
      const legend = buildMapLegend(items, mode);
      expect(legend.length).toBeGreaterThan(0);
      expect(legend.reduce((sum, e) => sum + e.count, 0)).toBe(46);
      if (mode === 'chain') {
        expect(legend.some((e) => e.monogram === 'SF')).toBe(true);
      } else {
        expect(legend.every((e) => e.monogram === undefined)).toBe(true);
      }
    }
  });
});
