import { describe, expect, it } from 'vitest';
import { DEFAULT_HOUSEHOLD } from '../../src/domain/schemas';
import type { Household, Park, Trip } from '../../src/domain/types';
import {
  createLocalStorageTransport,
  createMemoryStorage,
} from '../../src/services/localStorageTransport';

const TEST_TRIP: Trip = {
  id: 'trp_custom_1',
  household_id: DEFAULT_HOUSEHOLD.id,
  title: 'Indiana Weekend',
  status: 'planning',
  start_date: '2026-06-10',
  end_date: '2026-06-12',
  packing_checklist: [],
  days: [
    {
      day_number: 1,
      date: '2026-06-10',
      drive_legs: [],
      parks: [],
    },
  ],
};

describe('services/localStorageTransport', () => {
  it('hydrates 46 seed parks, DEFAULT_HOUSEHOLD, and empty trips list on subscribe', () => {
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
    expect(trips).toEqual([]);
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

    await transport.saveTrip(TEST_TRIP);
    expect(latestTrips.some((t) => t.id === 'trp_custom_1')).toBe(true);

    await transport.deleteTrip('trp_custom_1');
    expect(latestTrips).toEqual([]);
    unsub();

    // Cold re-hydration after deleting final trip must keep [] (no zombie SAMPLE_TRIP)
    const rehydrated = createLocalStorageTransport(storage);
    let afterDeleteTrips: Trip[] = [TEST_TRIP];
    const unsubRehydrated = rehydrated.subscribe({
      onAuthChange: () => {},
      onParksSnapshot: () => {},
      onHouseholdSnapshot: () => {},
      onTripsSnapshot: (t) => {
        afterDeleteTrips = t;
      },
    });
    expect(afterDeleteTrips).toEqual([]);
    unsubRehydrated();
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
    expect(hydratedTrips).toEqual([]);
    unsub();
  });

  it('persists and cleanly removes Gemini API key in a single key without duplicating inside household JSON', async () => {
    const storage = createMemoryStorage();
    const transport = createLocalStorageTransport(storage);

    await transport.updateHouseholdSettings({ gemini_api_key: 'AIzaTestKey123' });
    expect(storage.getItem('c2c_gemini_api_key')).toBe('AIzaTestKey123');
    const rawBlob = JSON.parse(storage.getItem('c2c_household_doc') ?? '{}') as {
      gemini_api_key?: string;
    };
    expect(rawBlob.gemini_api_key).toBe('');

    await transport.updateHouseholdSettings({ gemini_api_key: '' });
    expect(storage.getItem('c2c_gemini_api_key')).toBeNull();
  });

  it('removes a single matching ride via removeCreditRide while preserving other rides', async () => {
    const storage = createMemoryStorage();
    const transport = createLocalStorageTransport(storage);
    let latestHousehold: Household = DEFAULT_HOUSEHOLD;

    const unsub = transport.subscribe({
      onAuthChange: () => {},
      onParksSnapshot: () => {},
      onHouseholdSnapshot: (h) => {
        latestHousehold = h;
      },
      onTripsSnapshot: () => {},
    });

    const uid = DEFAULT_HOUSEHOLD.members[0]?.uid ?? 'usr_01hk000001';
    await transport.logCredit({
      coasterId: 'cst_01hk010001',
      memberUids: [uid],
      date: '2026-07-01',
      timeOfDay: 'day',
    });
    await transport.logCredit({
      coasterId: 'cst_01hk010001',
      memberUids: [uid],
      date: '2026-07-01',
      timeOfDay: 'night',
    });

    await transport.removeCreditRide({
      coasterId: 'cst_01hk010001',
      memberUid: uid,
      date: '2026-07-01',
      timeOfDay: 'day',
    });

    expect(latestHousehold.credits[uid]?.['cst_01hk010001']?.rides).toEqual([
      { date: '2026-07-01', time_of_day: 'night' },
    ]);
    unsub();
  });

  it('re-emits updated local auth user when primary household member is renamed', async () => {
    const storage = createMemoryStorage();
    const transport = createLocalStorageTransport(storage);
    const seenNames: string[] = [];

    const unsub = transport.subscribe({
      onAuthChange: (user) => {
        if (user) seenNames.push(user.displayName);
      },
      onParksSnapshot: () => {},
      onHouseholdSnapshot: () => {},
      onTripsSnapshot: () => {},
    });

    await transport.updateMemberDisplayName({
      memberUid: 'usr_01hk000001',
      displayName: 'Alex',
    });

    expect(seenNames).toEqual(['Brendan', 'Alex']);
    const signedIn = await transport.signInWithGoogle();
    expect(signedIn?.displayName).toBe('Alex');
    unsub();
  });

  it('ignores explicit undefined fields during partial household updates across cold re-hydration', async () => {
    const storage = createMemoryStorage();
    const transport1 = createLocalStorageTransport(storage);

    await transport1.updateHouseholdSettings({
      name: undefined,
      preferences: {
        max_drive_hours_park_day: 6,
        max_drive_hours_travel_day: undefined,
        sister_park_cluster_radius_miles: undefined,
      },
    });

    const transport2 = createLocalStorageTransport(storage);
    let rehydrated: Household = DEFAULT_HOUSEHOLD;
    const unsub = transport2.subscribe({
      onAuthChange: () => {},
      onParksSnapshot: () => {},
      onHouseholdSnapshot: (h) => {
        rehydrated = h;
      },
      onTripsSnapshot: () => {},
    });

    expect(rehydrated.name).toBe(DEFAULT_HOUSEHOLD.name);
    expect(rehydrated.preferences.max_drive_hours_park_day).toBe(6);
    expect(rehydrated.preferences.max_drive_hours_travel_day).toBe(
      DEFAULT_HOUSEHOLD.preferences.max_drive_hours_travel_day
    );
    expect(rehydrated.preferences.sister_park_cluster_radius_miles).toBe(
      DEFAULT_HOUSEHOLD.preferences.sister_park_cluster_radius_miles
    );
    unsub();
  });

  it('keeps in-memory updates working when storage writes throw QuotaExceededError or SecurityError', async () => {
    const failingStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    };

    const transport = createLocalStorageTransport(failingStorage);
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

    await transport.updateHouseholdSettings({ name: 'In-Memory Crew', gemini_api_key: 'AIzaTemp' });
    expect(latestHousehold.name).toBe('In-Memory Crew');

    await transport.updateHouseholdSettings({ gemini_api_key: '' });
    expect(latestHousehold.gemini_api_key).toBe('');

    await transport.saveTrip({
      id: 'trp_mem_1',
      household_id: DEFAULT_HOUSEHOLD.id,
      title: 'Fallback Trip',
      status: 'planning',
      start_date: '2026-09-01',
      end_date: '2026-09-02',
      packing_checklist: [],
      days: [],
    });
    expect(latestTrips).toHaveLength(1);
    unsub();
  });

  it('recovers gracefully when storage.getItem throws SecurityError at startup', () => {
    const throwingGetStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('SecurityError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    };
    const transport = createLocalStorageTransport(throwingGetStorage);
    const seen: Household[] = [];
    const unsub = transport.subscribe({
      onAuthChange: () => {},
      onParksSnapshot: () => {},
      onHouseholdSnapshot: (h) => seen.push(h),
      onTripsSnapshot: () => {},
    });
    expect(seen.at(-1)?.id).toBe(DEFAULT_HOUSEHOLD.id);
    unsub();
  });
});
