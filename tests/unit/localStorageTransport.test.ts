import { describe, expect, it } from 'vitest';
import { SAMPLE_TRIP } from '../../src/domain/sampleData';
import { DEFAULT_HOUSEHOLD } from '../../src/domain/schemas';
import type { Household, Park, Trip } from '../../src/domain/types';
import {
  createLocalStorageTransport,
  createMemoryStorage,
} from '../../src/services/localStorageTransport';

describe('services/localStorageTransport', () => {
  it('hydrates 46 seed parks, DEFAULT_HOUSEHOLD, and SAMPLE_TRIP on subscribe', () => {
    const storage = createMemoryStorage();
    const transport = createLocalStorageTransport(storage);

    let parks: Park[] = [];
    const households: Household[] = [];
    let trips: Trip[] = [];

    const unsub = transport.subscribe({
      onAuthChange: () => {},
      onParksSnapshot: (p) => {
        parks = p;
      },
      onHouseholdSnapshot: (h) => {
        households.push(h);
      },
      onTripsSnapshot: (t) => {
        trips = t;
      },
    });

    expect(parks).toHaveLength(46);
    expect(households.at(-1)?.id).toBe(DEFAULT_HOUSEHOLD.id);
    expect(trips).toHaveLength(1);
    expect(trips[0]?.id).toBe(SAMPLE_TRIP.id);
    unsub();
  });

  it('logs and deduplicates identical coaster rides and persists across transport instances', async () => {
    const storage = createMemoryStorage();
    const transportA = createLocalStorageTransport(storage);
    let latestHousehold: Household = DEFAULT_HOUSEHOLD;

    const unsub = transportA.subscribe({
      onAuthChange: () => {},
      onParksSnapshot: () => {},
      onHouseholdSnapshot: (h) => {
        latestHousehold = h;
      },
      onTripsSnapshot: () => {},
    });

    const uid = DEFAULT_HOUSEHOLD.members[0]?.uid ?? 'usr_01hk000001';
    await transportA.logCredit({
      coasterId: 'cst_01hk010001',
      memberUids: [uid],
      date: '2026-07-10',
      timeOfDay: 'night',
      notes: 'Back row beast!',
    });
    // Duplicate same date + time_of_day should not append a second entry
    await transportA.logCredit({
      coasterId: 'cst_01hk010001',
      memberUids: [uid],
      date: '2026-07-10',
      timeOfDay: 'night',
    });

    expect(latestHousehold.credits[uid]?.['cst_01hk010001']?.rides).toHaveLength(1);
    expect(latestHousehold.credits[uid]?.['cst_01hk010001']?.notes).toBe('Back row beast!');
    unsub();

    // Verify cold re-hydration from storage
    const transportB = createLocalStorageTransport(storage);
    let rehydrated: Household = DEFAULT_HOUSEHOLD;
    const unsubB = transportB.subscribe({
      onAuthChange: () => {},
      onParksSnapshot: () => {},
      onHouseholdSnapshot: (h) => {
        rehydrated = h;
      },
      onTripsSnapshot: () => {},
    });
    expect(rehydrated.credits[uid]?.['cst_01hk010001']?.rides).toHaveLength(1);
    unsubB();
  });

  it('updates credit metadata without adding rides and saves/deletes trips', async () => {
    const storage = createMemoryStorage();
    const transport = createLocalStorageTransport(storage);
    let latestHousehold: Household = DEFAULT_HOUSEHOLD;
    let latestTrips: Trip[] = [];

    const unsub = transport.subscribe({
      onAuthChange: () => {},
      onParksSnapshot: () => {},
      onHouseholdSnapshot: (h) => {
        latestHousehold = h;
      },
      onTripsSnapshot: (t) => {
        latestTrips = t;
      },
    });

    const uid = DEFAULT_HOUSEHOLD.members[0]?.uid ?? 'usr_01hk000001';
    await transport.updateCreditMeta({
      coasterId: 'cst_01hk010006',
      memberUid: uid,
      neverAgain: true,
      notes: 'Too jarring',
    });

    const metaEntry = latestHousehold.credits[uid]?.['cst_01hk010006'];
    expect(metaEntry?.rides).toHaveLength(0);
    expect(metaEntry?.never_again).toBe(true);
    expect(metaEntry?.notes).toBe('Too jarring');

    const newTrip: Trip = {
      ...SAMPLE_TRIP,
      id: 'trp_custom_1',
      title: 'Indiana Weekend',
    };
    await transport.saveTrip(newTrip);
    expect(latestTrips.some((t) => t.id === 'trp_custom_1')).toBe(true);

    await transport.deleteTrip('trp_custom_1');
    expect(latestTrips.some((t) => t.id === 'trp_custom_1')).toBe(false);
    unsub();
  });

  it('recovers gracefully from corrupt JSON in storage', () => {
    const storage = createMemoryStorage();
    storage.setItem('c2c_household_doc', '{not valid json');
    storage.setItem('c2c_trips_list', '{"bad":"shape"}');

    const transport = createLocalStorageTransport(storage);
    const households: Household[] = [];
    let hydratedTrips: Trip[] = [];

    const unsub = transport.subscribe({
      onAuthChange: () => {},
      onParksSnapshot: () => {},
      onHouseholdSnapshot: (h) => {
        households.push(h);
      },
      onTripsSnapshot: (t) => {
        hydratedTrips = t;
      },
    });

    expect(households.at(-1)?.id).toBe(DEFAULT_HOUSEHOLD.id);
    expect(hydratedTrips).toHaveLength(1);
    expect(hydratedTrips[0]?.id).toBe(SAMPLE_TRIP.id);
    unsub();
  });

  it('persists and cleanly removes Gemini API key when cleared', async () => {
    const storage = createMemoryStorage();
    const transport = createLocalStorageTransport(storage);

    await transport.updateHouseholdSettings({ gemini_api_key: 'AIzaTestKey123' });
    expect(storage.getItem('c2c_gemini_api_key')).toBe('AIzaTestKey123');

    await transport.updateHouseholdSettings({ gemini_api_key: '' });
    expect(storage.getItem('c2c_gemini_api_key')).toBeNull();
  });
});
