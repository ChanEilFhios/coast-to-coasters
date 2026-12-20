import { describe, expect, it } from 'vitest';
import initialCatalog from '../../src/data/initialCatalog.json';
import {
  getCoasterHouseholdSummary,
  getHouseholdRiddenByAllIds,
  parseCoasterProfile,
  parseParkIntel,
  sortParkCoasters,
} from '../../src/domain/parkStrategy';
import { DEFAULT_HOUSEHOLD, ParkSchema } from '../../src/domain/schemas';
import type { Household, Park } from '../../src/domain/types';

const PARKS: Park[] = initialCatalog.map((raw) => ParkSchema.parse(raw));
const KINGS_ISLAND = PARKS.find((p) => p.slug === 'kings-island');
const CEDAR_POINT = PARKS.find((p) => p.slug === 'cedar-point');
const HOLIDAY_WORLD = PARKS.find((p) => p.slug === 'holiday-world');

describe('domain/parkStrategy', () => {
  it('parses vibe, shade tier, dining, and strips static Visit Classification across all 46 catalog parks', () => {
    expect(PARKS).toHaveLength(46);

    for (const park of PARKS) {
      const intel = parseParkIntel(park.intelligence_markdown);
      expect(intel.vibeMarkdown.length).toBeGreaterThan(0);
      expect(intel.ropeDropMarkdown.length).toBeGreaterThan(0);
      expect(intel.shadeMarkdown.length).toBeGreaterThan(0);
      expect(intel.shadeRatingTier).not.toBeNull();
      expect(intel.diningMarkdown.length).toBeGreaterThan(0);
      expect(intel.lodgingMarkdown.length).toBeGreaterThan(0);
      expect(intel.shadeMarkdown).not.toMatch(/Visit Classification/i);
      expect(intel.catalogClassification).not.toBeNull();

      expect(park.operating_season.length).toBeGreaterThan(0);
      expect(park.skip_the_line_name.length).toBeGreaterThan(0);
      expect(park.parking_note.length).toBeGreaterThan(0);
      expect(park.shade_rating).toBeDefined();
      expect(park.topography).toBeDefined();
      expect(park.website_url).toMatch(/^https:\/\//);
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

    expect(KINGS_ISLAND.seasonal_events).toContain('WinterFest');
    expect(KINGS_ISLAND.coasters.find((c) => c.name === 'Flight of Fear')?.is_indoor).toBe(true);
    expect(KINGS_ISLAND.coasters.find((c) => c.name === 'The Beast')?.night_ride_tier).toBe('legendary');
    expect(parseParkIntel(KINGS_ISLAND.intelligence_markdown).shadeRatingTier).toBe('Moderate');
    expect(parseParkIntel(CEDAR_POINT.intelligence_markdown).shadeRatingTier).toBe('Poor');
    expect(parseParkIntel(HOLIDAY_WORLD.intelligence_markdown).diningMarkdown).toContain(
      'Thanksgiving Feast'
    );
  });

  it('preserves rope-drop, lodging, extra ### sections, and plain-text markdown fallbacks', () => {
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

  it('extracts experience-first coaster profiles including night rides and defunct status', () => {
    expect(KINGS_ISLAND).toBeDefined();
    if (!KINGS_ISLAND) return;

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
  });

  it('sorts operating vs inactive coasters with matched coasters first, then prestige and rating', () => {
    expect(KINGS_ISLAND).toBeDefined();
    if (!KINGS_ISLAND) return;

    const racer = KINGS_ISLAND.coasters.find((c) => c.name === 'The Racer');
    expect(racer).toBeDefined();
    if (!racer) return;

    const { operating, inactive } = sortParkCoasters(
      KINGS_ISLAND.coasters,
      new Set([racer.id])
    );
    expect(operating[0]?.id).toBe(racer.id);
    expect(operating.every((c) => c.status === 'operating')).toBe(true);
    expect(inactive.every((c) => c.status !== 'operating')).toBe(true);
    expect(inactive.length).toBeGreaterThan(0);

    const unpinned = sortParkCoasters(KINGS_ISLAND.coasters);
    expect(unpinned.operating[0]?.prestige_tier).toBe('anchor');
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
});
