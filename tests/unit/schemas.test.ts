import { describe, expect, it } from 'vitest';
import initialCatalog from '../../src/data/initialCatalog.json';
import {
  CreditLogInputSchema,
  DEFAULT_HOUSEHOLD,
  HouseholdSchema,
  ParkSchema,
} from '../../src/domain/schemas';

describe('domain/schemas', () => {
  it('validates all 46 parks in initialCatalog.json without error', () => {
    expect(Array.isArray(initialCatalog)).toBe(true);
    expect(initialCatalog.length).toBe(46);

    for (const rawPark of initialCatalog) {
      const parsed = ParkSchema.safeParse(rawPark);
      if (!parsed.success) {
        throw new Error(`Park ${rawPark.id} failed schema validation: ${parsed.error.message}`);
      }
      expect(parsed.data.coasters.length).toBeGreaterThan(0);
    }
  });

  it('validates DEFAULT_HOUSEHOLD against HouseholdSchema', () => {
    const parsed = HouseholdSchema.safeParse(DEFAULT_HOUSEHOLD);
    expect(parsed.success).toBe(true);
  });

  it('rejects malformed park coordinates and invalid credit inputs', () => {
    const badPark = ParkSchema.safeParse({
      id: 'prk_bad',
      slug: 'bad',
      name: 'Bad Park',
      city: 'Nowhere',
      state: 'OH',
      country: 'USA',
      timezone: 'America/New_York',
      coordinates: { latitude: 145, longitude: -84 },
      chain: 'Independent',
      has_water_park: false,
      freshness: {
        last_verified_at: '2026-01-01',
        verification_source: 'test',
        status_notes: 'test',
      },
      coasters: [],
    });
    expect(badPark.success).toBe(false);

    const badCredit = CreditLogInputSchema.safeParse({
      coasterId: 'cst_01',
      memberUids: [],
      date: '06-10-2026',
      timeOfDay: 'afternoon',
    });
    expect(badCredit.success).toBe(false);
  });
});
