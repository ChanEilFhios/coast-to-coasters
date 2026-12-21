import { describe, expect, it } from 'vitest';
import initialCatalog from '../../src/data/initialCatalog.json';
import {
  CreditLogInputSchema,
  DEFAULT_HOUSEHOLD,
  DEFAULT_HOUSEHOLD_SETTINGS,
  HouseholdSchema,
  HouseholdSettingsDocSchema,
  MemberDisplayNameInputSchema,
  MemberRecordSchema,
  ParkSchema,
  SIGNED_OUT_HOUSEHOLD,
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

  it('validates DEFAULT_HOUSEHOLD, SIGNED_OUT_HOUSEHOLD, settings doc, and member record schemas', () => {
    expect(HouseholdSchema.safeParse(DEFAULT_HOUSEHOLD).success).toBe(true);
    expect(HouseholdSchema.safeParse(SIGNED_OUT_HOUSEHOLD).success).toBe(true);
    expect(SIGNED_OUT_HOUSEHOLD.members).toEqual([]);
    expect(HouseholdSettingsDocSchema.safeParse(DEFAULT_HOUSEHOLD_SETTINGS).success).toBe(true);
    expect(
      MemberRecordSchema.safeParse({
        uid: 'uid_1',
        displayName: 'Brendan',
        email: 'member1@example.com',
        credits: {},
      }).success
    ).toBe(true);
    expect(
      MemberDisplayNameInputSchema.safeParse({ memberUid: 'uid_1', displayName: '  Bren  ' })
        .success
    ).toBe(true);
    expect(
      MemberDisplayNameInputSchema.safeParse({ memberUid: 'uid_1', displayName: '   ' }).success
    ).toBe(false);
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

    const unspecifiedCredit = CreditLogInputSchema.safeParse({
      coasterId: 'cst_01',
      memberUids: ['uid_1'],
      date: '2026-06-10',
      timeOfDay: 'unspecified',
    });
    expect(unspecifiedCredit.success).toBe(true);

    const impossibleDate = CreditLogInputSchema.safeParse({
      coasterId: 'cst_01',
      memberUids: ['uid_1'],
      date: '2026-02-31',
      timeOfDay: 'day',
    });
    expect(impossibleDate.success).toBe(false);

    const unsafeUrlPark = ParkSchema.safeParse({
      id: 'prk_xss',
      slug: 'xss',
      name: 'XSS Park',
      city: 'Nowhere',
      state: 'OH',
      country: 'USA',
      timezone: 'America/New_York',
      coordinates: { latitude: 39, longitude: -84 },
      chain: 'Independent',
      has_water_park: false,
      website_url: 'javascript:alert(1)',
      freshness: { last_verified_at: '2026-01-01', verification_source: 't', status_notes: 't' },
      coasters: [],
    });
    expect(unsafeUrlPark.success).toBe(false);
  });
});
