import { describe, expect, it } from 'vitest';
import initialCatalog from '../../src/data/initialCatalog.json';
import {
  formatSimpleVisitDays,
  getCoasterHouseholdSummary,
  getHouseholdRiddenByAllIds,
  parseCoasterProfile,
  parseParkIntel,
  resolveParkIntel,
  sortParkCoasters,
} from '../../src/domain/parkStrategy';
import { DEFAULT_HOUSEHOLD, ParkSchema } from '../../src/domain/schemas';
import type { Household, Park } from '../../src/domain/types';

const PARKS: Park[] = initialCatalog.map((raw) => ParkSchema.parse(raw));
const KINGS_ISLAND = PARKS.find((p) => p.slug === 'kings-island');
const CEDAR_POINT = PARKS.find((p) => p.slug === 'cedar-point');
const HOLIDAY_WORLD = PARKS.find((p) => p.slug === 'holiday-world');
const LAKEMONT_PARK = PARKS.find((p) => p.slug === 'lakemont-park');

describe('domain/parkStrategy', () => {
  it('stores structured first-class park & coaster fields across all 46 catalog parks with no markdown blobs', () => {
    expect(PARKS).toHaveLength(46);

    for (const park of PARKS) {
      expect(park.intelligence_markdown).toBeUndefined();
      expect(park.overview.length).toBeGreaterThan(0);
      expect(Array.isArray(park.beyond_coasters)).toBe(true);
      expect(park.lineup_summary.length).toBeGreaterThan(0);
      expect(park.rope_drop_strategy.length).toBeGreaterThan(0);
      expect(park.shade_and_heat_notes.length).toBeGreaterThan(0);
      expect(park.dining.overview.length).toBeGreaterThan(0);
      expect(park.dining.must_eats.length).toBeGreaterThan(0);
      expect(park.dining.best_times_and_tips.length).toBeGreaterThan(0);
      expect(park.lodging_and_area.length).toBeGreaterThan(0);
      expect(park.operating_calendar.summary.length).toBeGreaterThan(0);
      expect(typeof park.consensus_rating).toBe('number');
      expect(park.skip_the_line_name.length).toBeGreaterThan(0);
      expect(park.parking_note.length).toBeGreaterThan(0);
      expect(park.shade_rating).toBeDefined();
      expect(park.topography).toBeDefined();
      expect(park.website_url).toMatch(/^https:\/\//);

      for (const ev of park.seasonal_events) {
        expect(ev.name.length).toBeGreaterThan(0);
        expect(ev.when.length).toBeGreaterThan(0);
        expect(ev.description.length).toBeGreaterThan(0);
      }

      const resolved = resolveParkIntel(park);
      expect(resolved.vibeMarkdown).toBe(park.overview);
      expect(resolved.lineupSummary).toBe(park.lineup_summary);
      expect(resolved.ropeDropMarkdown).toBe(park.rope_drop_strategy);
      expect(resolved.shadeRatingTier).toBe(park.shade_rating);
      expect(resolved.diningMarkdown).toBe(park.dining.overview);

      for (const coaster of park.coasters) {
        expect(coaster.intelligence_markdown).toBeUndefined();
        expect(coaster.ride_profile.length).toBeGreaterThan(0);
        expect(['world_class', 'standout', 'solid', 'filler']).toContain(coaster.tier);
        expect(['thrill', 'family', 'kiddie']).toContain(coaster.audience);
        expect(['high', 'moderate', 'low']).toContain(coaster.typical_wait);
      }
    }

    const worldsOfFun = PARKS.find((p) => p.slug === 'worlds-of-fun');
    const bgw = PARKS.find((p) => p.slug === 'bgw');
    const knoebels = PARKS.find((p) => p.slug === 'knoebels');
    const sfstl = PARKS.find((p) => p.slug === 'sfstl');
    expect(worldsOfFun?.chain).toBe('Enchanted Parks');
    expect(sfstl?.chain).toBe('Enchanted Parks');
    expect(sfstl?.name).toBe('Mid America Adventure');
    expect(bgw?.chain).toBe('United Parks');
    expect(knoebels?.former_names).toEqual([]);

    expect(KINGS_ISLAND).toBeDefined();
    expect(CEDAR_POINT).toBeDefined();
    expect(HOLIDAY_WORLD).toBeDefined();
    if (!KINGS_ISLAND || !CEDAR_POINT || !HOLIDAY_WORLD) return;

    expect(KINGS_ISLAND.overview).not.toMatch(/backyard/i);
    const columbusZoo = PARKS.find((p) => p.slug === 'columbus-zoo');
    expect(columbusZoo?.overview).toMatch(/zoo/i);
    expect(columbusZoo?.beyond_coasters.length).toBeGreaterThan(0);
    expect(knoebels?.beyond_coasters.length).toBeGreaterThan(0);
    expect(PARKS.find((p) => p.slug === 'silver-dollar-city')?.beyond_coasters.length).toBeGreaterThan(0);
    expect(
      KINGS_ISLAND.coasters.filter((c) => c.status === 'operating' && c.tier === 'world_class')
    ).toHaveLength(5);
    expect(
      CEDAR_POINT.coasters.filter((c) => c.status === 'operating' && c.tier === 'world_class')
    ).toHaveLength(7);
    expect(CEDAR_POINT.coasters.find((c) => c.name === "Siren's Curse")?.tier).toBe('world_class');
    expect(CEDAR_POINT.coasters.find((c) => c.name === 'Magnum XL-200')?.tier).toBe('world_class');
    expect(CEDAR_POINT.coasters.find((c) => c.name === 'Raptor')?.tier).toBe('world_class');
    expect(
      PARKS.find((p) => p.slug === 'canadas-wonderland')?.coasters.filter(
        (c) => c.status === 'operating' && c.tier === 'world_class'
      )
    ).toHaveLength(4);
    expect(
      PARKS.find((p) => p.slug === 'canadas-wonderland')?.coasters.find(
        (c) => c.name === 'AlpenFury'
      )?.tier
    ).toBe('world_class');
    expect(
      HOLIDAY_WORLD.coasters.filter((c) => c.status === 'operating' && c.tier === 'world_class')
    ).toHaveLength(3);
    expect(
      PARKS.find((p) => p.slug === 'dollywood')?.coasters.filter(
        (c) => c.status === 'operating' && c.tier === 'world_class'
      )
    ).toHaveLength(3);
    expect(
      knoebels?.coasters.filter((c) => c.status === 'operating' && c.tier === 'world_class')
    ).toHaveLength(2);
    expect(
      PARKS.find((p) => p.slug === 'indiana-beach')?.coasters.filter(
        (c) => c.status === 'operating' && c.tier === 'world_class'
      )
    ).toHaveLength(1);
    expect(
      PARKS.find((p) => p.slug === 'mt-olympus')?.coasters.filter(
        (c) => c.status === 'operating' && c.tier === 'world_class'
      )
    ).toHaveLength(1);
    expect(
      PARKS.find((p) => p.slug === 'dollywood')?.coasters.find(
        (c) => c.name === 'FireChaser Express'
      )?.tier
    ).toBe('standout');
    expect(
      PARKS.find((p) => p.slug === 'wild-adventures')?.coasters.find(
        (c) => c.name === 'Twisted Typhoon'
      )?.tier
    ).toBe('solid');
    expect(
      PARKS.find((p) => p.slug === 'dorney-park')?.coasters.find((c) => c.name === 'Iron Menace')
        ?.consensus_rating
    ).toBe(4.2);
    expect(
      HOLIDAY_WORLD.coasters.find((c) => c.name === 'The Legend')?.consensus_rating
    ).toBe(4.6);
    expect(KINGS_ISLAND.coasters.find((c) => c.name === 'Orion')?.records_and_pedigree).toContain(
      'three B&M Giga coasters'
    );
    expect(KINGS_ISLAND.seasonal_events.some((e) => e.name === 'WinterFest')).toBe(true);
    expect(KINGS_ISLAND.coasters.find((c) => c.name === 'Flight of Fear')?.is_indoor).toBe(true);
    expect(KINGS_ISLAND.coasters.find((c) => c.name === 'The Beast')?.night_ride_tier).toBe(
      'legendary'
    );
    expect(KINGS_ISLAND.shade_rating).toBe('Moderate');
    expect(CEDAR_POINT.shade_rating).toBe('Poor');
    expect(HOLIDAY_WORLD.dining.must_eats.join(' ')).toContain('Thanksgiving Feast');

    expect(CEDAR_POINT.recommended_days).toBe(3);
    expect(KINGS_ISLAND.recommended_days).toBe(2);
    expect(CEDAR_POINT.reliability_and_weather_note.length).toBeGreaterThan(0);
    expect(KINGS_ISLAND.notable_flat_rides.some((r) => r.name.includes('Phantom Theater'))).toBe(
      true
    );
    expect(
      CEDAR_POINT.coasters.find((c) => c.name === 'Steel Vengeance')?.loose_article_policy
    ).toBe('metal_detector');
    expect(KINGS_ISLAND.coasters.find((c) => c.name === 'Orion')?.loose_article_policy).toBe(
      'paid_lockers'
    );
    const hersheypark = PARKS.find((p) => p.slug === 'hersheypark');
    expect(
      hersheypark?.coasters.find((c) => c.name === "Wildcat's Revenge")?.loose_article_policy
    ).toBe('free_lockers');
  });

  it('keeps legacy intelligence_markdown fallback working cleanly', () => {
    const custom = parseParkIntel(
      '### Overview & Vibe\nFast lines.\n\n### Rope Drop Order\n- Hit **Orion** first.\n\n### Lodging & Nearby Area\nStay in Mason.\n\n### Rainy Day Notes\nDuck into Flight of Fear.'
    );
    expect(custom.vibeMarkdown).toBe('Fast lines.');
    expect(custom.ropeDropMarkdown).toBe('- Hit **Orion** first.');
    expect(custom.lodgingMarkdown).toBe('Stay in Mason.');
    expect(custom.extraSections).toEqual([
      { heading: 'Rainy Day Notes', markdown: 'Duck into Flight of Fear.' },
    ]);

    const plain = parseParkIntel('Simple unformatted park note.');
    expect(plain.vibeMarkdown).toBe('Simple unformatted park note.');
    expect(plain.shadeMarkdown).toBe('');
  });

  it('extracts structured coaster profiles including night rides, SBNO, and defunct status', () => {
    expect(KINGS_ISLAND).toBeDefined();
    expect(LAKEMONT_PARK).toBeDefined();
    if (!KINGS_ISLAND || !LAKEMONT_PARK) return;

    const theBeast = KINGS_ISLAND.coasters.find((c) => c.name === 'The Beast');
    expect(theBeast).toBeDefined();
    if (theBeast) {
      const profile = parseCoasterProfile(theBeast);
      expect(profile.isNightRideNotable).toBe(true);
      expect(profile.highlight).toContain('double helix');
      expect(profile.pedigree).toContain('Longest wooden roller coaster');
      expect(profile.historicalStatus).toBeNull();
    }

    const sonOfBeast = KINGS_ISLAND.coasters.find((c) => c.name === 'Son of Beast');
    expect(sonOfBeast).toBeDefined();
    if (sonOfBeast) {
      const profile = parseCoasterProfile(sonOfBeast);
      expect(profile.historicalStatus).toContain('2009');
    }

    const sortedLakemont = sortParkCoasters(LAKEMONT_PARK.coasters);
    expect(sortedLakemont.operating).toHaveLength(0);
    expect(sortedLakemont.defunct).toHaveLength(0);
    expect(sortedLakemont.temporarilyClosed.map((c) => c.name).sort()).toEqual([
      'Leap-The-Dips',
      'Skyliner',
    ]);
  });

  it('sorts operating, temporarilyClosed, and defunct coasters with matched coasters first', () => {
    expect(KINGS_ISLAND).toBeDefined();
    if (!KINGS_ISLAND) return;

    const racer = KINGS_ISLAND.coasters.find((c) => c.name === 'The Racer');
    expect(racer).toBeDefined();
    if (!racer) return;

    const { operating, temporarilyClosed, defunct } = sortParkCoasters(
      KINGS_ISLAND.coasters,
      new Set([racer.id])
    );
    expect(operating[0]?.id).toBe(racer.id);
    expect(operating.every((c) => c.status === 'operating')).toBe(true);
    expect(temporarilyClosed).toHaveLength(0);
    expect(defunct.every((c) => c.status === 'defunct')).toBe(true);
    expect(defunct.length).toBeGreaterThan(0);

    const unpinned = sortParkCoasters(KINGS_ISLAND.coasters);
    expect(unpinned.operating[0]?.tier).toBe('world_class');
  });

  it('computes read-only household ridden sets and per-coaster credit summaries', () => {
    expect(KINGS_ISLAND).toBeDefined();
    if (!KINGS_ISLAND) return;

    const beast = KINGS_ISLAND.coasters.find((c) => c.name === 'The Beast');
    const orion = KINGS_ISLAND.coasters.find((c) => c.name === 'Orion');
    expect(beast).toBeDefined();
    expect(orion).toBeDefined();
    if (!beast || !orion) return;

    const uid1 = DEFAULT_HOUSEHOLD.members[0]?.uid ?? '';
    const uid2 = DEFAULT_HOUSEHOLD.members[1]?.uid ?? '';

    const household: Household = {
      ...DEFAULT_HOUSEHOLD,
      credits: {
        [uid1]: {
          [beast.id]: {
            never_again: false,
            notes: 'Back row at midnight!',
            rides: [{ date: '2026-06-15', time_of_day: 'night' }],
          },
          [orion.id]: {
            never_again: false,
            notes: '',
            rides: [{ date: '2026-06-15', time_of_day: 'day' }],
          },
        },
        [uid2]: {
          [beast.id]: {
            never_again: false,
            notes: '',
            rides: [{ date: '2026-06-15', time_of_day: 'night' }],
          },
        },
      },
    };

    const riddenByAll = getHouseholdRiddenByAllIds(household);
    expect(riddenByAll.has(beast.id)).toBe(true);
    expect(riddenByAll.has(orion.id)).toBe(false);

    const beastSummary = getCoasterHouseholdSummary(beast.id, household);
    expect(beastSummary.bothRidden).toBe(true);
    expect(beastSummary.hasAnyNotes).toBe(true);
    expect(beastSummary.members[0]?.hasNightRide).toBe(true);

    const orionSummary = getCoasterHouseholdSummary(orion.id, household);
    expect(orionSummary.bothRidden).toBe(false);
    expect(orionSummary.anyRidden).toBe(true);
    expect(orionSummary.anyNeverAgain).toBe(false);

    const vortex = KINGS_ISLAND.coasters.find((c) => c.name === 'Vortex');
    if (vortex) {
      const singleNeverAgain: Household = {
        ...household,
        credits: {
          ...household.credits,
          [uid2]: {
            ...household.credits[uid2],
            [vortex.id]: { never_again: true, notes: '', rides: [] },
          },
        },
      };
      const vortexSummary = getCoasterHouseholdSummary(vortex.id, singleNeverAgain);
      expect(vortexSummary.anyNeverAgain).toBe(true);
      expect(vortexSummary.allNeverAgain).toBe(false);
    }
  });

  it('formats visit duration into simple day buckets', () => {
    expect(formatSimpleVisitDays(3.0)).toBe('1/2 Day');
    expect(formatSimpleVisitDays(4.5)).toBe('1/2 Day');
    expect(formatSimpleVisitDays(8.5)).toBe('Full Day');
    expect(formatSimpleVisitDays(12.0)).toBe('Full Day');
    expect(formatSimpleVisitDays(14.0)).toBe('2 Days');
    expect(formatSimpleVisitDays(20.0)).toBe('2 Days');
    expect(formatSimpleVisitDays(22.0)).toBe('3 Days');
  });
});
