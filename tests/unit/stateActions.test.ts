import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_HOUSEHOLD } from '../../src/domain/schemas';
import type { DataTransport } from '../../src/services/dataTransport';
import {
  createLocalStorageTransport,
  createMemoryStorage,
} from '../../src/services/localStorageTransport';
import { resetDataTransport, setDataTransport } from '../../src/services/transportRegistry';
import {
  actionStatusInternal,
  getActionStatusSnapshot,
} from '../../src/state/actions/actionStatusStore';
import {
  clearActionErrorCommand,
  logCreditCommand,
  removeCreditRideCommand,
  toggleRideDateCommand,
  updateCreditMetaCommand,
  updateHouseholdSettingsCommand,
  updateMemberDisplayNameCommand,
} from '../../src/state/actions/domainActions';
import { startDataSync } from '../../src/state/actions/syncBootstrap';
import { getHouseholdSnapshot, syncInternal } from '../../src/state/sync/syncStores';
import { useUiStore } from '../../src/state/ui/uiStore';

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

describe('state/actions & store isolation', () => {
  let stopSync: () => void = () => {};

  beforeEach(() => {
    syncInternal.resetSyncStores();
    actionStatusInternal.reset();
    useUiStore.getState().resetUiStore();
    setDataTransport(createLocalStorageTransport(createMemoryStorage()));
    stopSync = startDataSync();
  });

  afterEach(() => {
    stopSync();
    resetDataTransport();
  });

  it('syncs logCreditCommand end-to-end through transport into read-only household store', async () => {
    const uid = DEFAULT_HOUSEHOLD.members[0]?.uid ?? 'usr_01hk000001';
    logCreditCommand({
      coasterId: 'cst_01hk010002',
      memberUids: [uid],
      date: '2026-08-01',
      timeOfDay: 'day',
    });

    await flushMicrotasks();

    const rides = getHouseholdSnapshot().household.credits[uid]?.['cst_01hk010002']?.rides;
    expect(rides).toEqual([{ date: '2026-08-01', time_of_day: 'day' }]);
    expect(getActionStatusSnapshot().lastError).toBeNull();
  });

  it('sets synchronous validation error on invalid input without calling transport', () => {
    let transportCalled = false;
    const base = createLocalStorageTransport(createMemoryStorage());
    const spyTransport: DataTransport = {
      ...base,
      async logCredit(input) {
        transportCalled = true;
        return base.logCredit(input);
      },
    };
    stopSync();
    setDataTransport(spyTransport);
    stopSync = startDataSync();

    logCreditCommand({
      coasterId: 'cst_01hk010002',
      memberUids: [],
      date: 'bad-date',
      timeOfDay: 'day',
    });

    expect(transportCalled).toBe(false);
    expect(getActionStatusSnapshot().lastError).toBeTruthy();
    clearActionErrorCommand();
    expect(getActionStatusSnapshot().lastError).toBeNull();
  });

  it('blocks double-taps while pending and clears pendingKeys on transport rejection', async () => {
    let calls = 0;
    let rejectPending: (err: Error) => void = () => {};
    const base = createLocalStorageTransport(createMemoryStorage());

    const failingTransport: DataTransport = {
      ...base,
      logCredit() {
        calls += 1;
        return new Promise<void>((_, reject) => {
          rejectPending = reject;
        });
      },
    };
    stopSync();
    setDataTransport(failingTransport);
    stopSync = startDataSync();

    const uid = DEFAULT_HOUSEHOLD.members[0]?.uid ?? 'usr_01hk000001';
    const payload = {
      coasterId: 'cst_01hk010003',
      memberUids: [uid],
      date: '2026-08-01',
      timeOfDay: 'day' as const,
    };

    logCreditCommand(payload);
    logCreditCommand(payload);

    expect(calls).toBe(1);
    expect(
      getActionStatusSnapshot().pendingKeys[`credit:cst_01hk010003:${uid}:2026-08-01:day`]
    ).toBe(true);

    rejectPending(new Error('Network write failed'));
    await flushMicrotasks();

    expect(
      getActionStatusSnapshot().pendingKeys[`credit:cst_01hk010003:${uid}:2026-08-01:day`]
    ).toBeUndefined();
    expect(getActionStatusSnapshot().lastError).toBe('Network write failed');
  });

  it('allows concurrent day and night ride toggles on the same date', () => {
    const seen: string[] = [];
    const base = createLocalStorageTransport(createMemoryStorage());
    const slowTransport: DataTransport = {
      ...base,
      logCredit(input) {
        seen.push(`add:${input.date}:${input.timeOfDay}`);
        return new Promise<void>(() => {});
      },
      removeCreditRide(input) {
        seen.push(`rm:${input.date}:${input.timeOfDay}`);
        return new Promise<void>(() => {});
      },
    };
    stopSync();
    setDataTransport(slowTransport);
    stopSync = startDataSync();

    const uid = DEFAULT_HOUSEHOLD.members[0]?.uid ?? 'usr_01hk000001';
    logCreditCommand({
      coasterId: 'cst_01hk010003',
      memberUids: [uid],
      date: '2026-08-01',
      timeOfDay: 'day',
    });
    logCreditCommand({
      coasterId: 'cst_01hk010003',
      memberUids: [uid],
      date: '2026-08-01',
      timeOfDay: 'night',
    });
    removeCreditRideCommand({
      coasterId: 'cst_01hk010003',
      memberUid: uid,
      date: '2026-08-01',
      timeOfDay: 'day',
    });
    removeCreditRideCommand({
      coasterId: 'cst_01hk010003',
      memberUid: uid,
      date: '2026-08-01',
      timeOfDay: 'night',
    });

    expect(seen).toEqual([
      'add:2026-08-01:day',
      'add:2026-08-01:night',
      'rm:2026-08-01:day',
      'rm:2026-08-01:night',
    ]);
  });

  it('allows concurrent writes for different members on the same coaster and different settings fields', async () => {
    const loggedMembers: string[] = [];
    const patchedKeys: string[] = [];
    const base = createLocalStorageTransport(createMemoryStorage());

    const slowTransport: DataTransport = {
      ...base,
      logCredit(input) {
        loggedMembers.push(...input.memberUids);
        return new Promise<void>(() => {});
      },
      updateHouseholdSettings(partial) {
        patchedKeys.push(...Object.keys(partial.preferences ?? {}));
        return new Promise<void>(() => {});
      },
    };
    stopSync();
    setDataTransport(slowTransport);
    stopSync = startDataSync();

    const uid1 = DEFAULT_HOUSEHOLD.members[0]?.uid ?? 'usr_01hk000001';
    const uid2 = DEFAULT_HOUSEHOLD.members[1]?.uid ?? 'usr_01hk000002';

    logCreditCommand({
      coasterId: 'cst_01hk010003',
      memberUids: [uid1],
      date: '2026-08-01',
      timeOfDay: 'day',
    });
    logCreditCommand({
      coasterId: 'cst_01hk010003',
      memberUids: [uid2],
      date: '2026-08-01',
      timeOfDay: 'day',
    });
    expect(loggedMembers).toEqual([uid1, uid2]);

    updateHouseholdSettingsCommand({ preferences: { avoid_tolls: false } });
    updateHouseholdSettingsCommand({ preferences: { include_water_parks: true } });
    expect(patchedKeys).toEqual(['avoid_tolls', 'include_water_parks']);
  });

  it('keeps ephemeral UI store toggles isolated from domain stores', () => {
    const beforeHousehold = getHouseholdSnapshot().household;
    useUiStore.getState().toggleAiPanel();
    useUiStore.getState().setMobileExploreMode('list');
    useUiStore.getState().toggleDriveRings();
    useUiStore.getState().setSisterRadiusMilesOverride(120);

    expect(useUiStore.getState().aiPanelOpen).toBe(true);
    expect(useUiStore.getState().mobileExploreMode).toBe('list');
    expect(useUiStore.getState().showDriveRings).toBe(false);
    expect(useUiStore.getState().sisterRadiusMilesOverride).toBe(120);
    expect(getHouseholdSnapshot().household).toBe(beforeHousehold);
  });

  it('undoes a logged ride via removeCreditRideCommand and validates settings patches synchronously', async () => {
    const uid = DEFAULT_HOUSEHOLD.members[0]?.uid ?? 'usr_01hk000001';
    logCreditCommand({
      coasterId: 'cst_01hk010004',
      memberUids: [uid],
      date: '2026-08-05',
      timeOfDay: 'night',
    });
    await flushMicrotasks();

    expect(getHouseholdSnapshot().household.credits[uid]?.['cst_01hk010004']?.rides).toHaveLength(1);

    removeCreditRideCommand({
      coasterId: 'cst_01hk010004',
      memberUid: uid,
      date: '2026-08-05',
      timeOfDay: 'night',
    });
    await flushMicrotasks();

    expect(getHouseholdSnapshot().household.credits[uid]?.['cst_01hk010004']?.rides).toEqual([]);

    updateHouseholdSettingsCommand({
      preferences: { max_drive_hours_park_day: -2 },
    });
    expect(getActionStatusSnapshot().lastError).toBeTruthy();
    expect(getHouseholdSnapshot().household.preferences.max_drive_hours_park_day).toBe(4.5);
  });

  it('keeps an action error visible across unrelated commands until retried or dismissed', async () => {
    const base = createLocalStorageTransport(createMemoryStorage());
    const flakyTransport: DataTransport = {
      ...base,
      async saveTrip() {
        throw new Error('Trip save timed out');
      },
    };
    stopSync();
    setDataTransport(flakyTransport);
    stopSync = startDataSync();

    const { saveTripCommand } = await import('../../src/state/actions/domainActions');
    saveTripCommand({
      id: 'trp_err_1',
      household_id: DEFAULT_HOUSEHOLD.id,
      title: 'Test Trip',
      status: 'planning',
      start_date: '2026-09-01',
      end_date: '2026-09-02',
      packing_checklist: [],
      days: [],
    });
    await flushMicrotasks();

    expect(getActionStatusSnapshot().lastError).toBe('Trip save timed out');

    const uid = DEFAULT_HOUSEHOLD.members[0]?.uid ?? 'usr_01hk000001';
    logCreditCommand({
      coasterId: 'cst_01hk010005',
      memberUids: [uid],
      date: '2026-09-01',
      timeOfDay: 'day',
    });
    await flushMicrotasks();
    expect(getActionStatusSnapshot().lastError).toBe('Trip save timed out');

    stopSync();
    setDataTransport(base);
    stopSync = startDataSync();
    saveTripCommand({
      id: 'trp_err_1',
      household_id: DEFAULT_HOUSEHOLD.id,
      title: 'Test Trip',
      status: 'planning',
      start_date: '2026-09-01',
      end_date: '2026-09-02',
      packing_checklist: [],
      days: [],
    });
    await flushMicrotasks();
    expect(getActionStatusSnapshot().lastError).toBeNull();
  });

  it('clears a validation error only when retrying the same command family with valid input', async () => {
    const uid = DEFAULT_HOUSEHOLD.members[0]?.uid ?? 'usr_01hk000001';

    logCreditCommand({
      coasterId: '',
      memberUids: [uid],
      date: '2026-09-05',
      timeOfDay: 'day',
    });
    expect(getActionStatusSnapshot().lastError).toBeTruthy();

    updateHouseholdSettingsCommand({
      preferences: { max_drive_hours_park_day: 5 },
    });
    await flushMicrotasks();
    expect(getActionStatusSnapshot().lastError).toBeTruthy();

    logCreditCommand({
      coasterId: 'cst_01hk010006',
      memberUids: [uid],
      date: '2026-09-05',
      timeOfDay: 'day',
    });
    await flushMicrotasks();
    expect(getActionStatusSnapshot().lastError).toBeNull();

    updateHouseholdSettingsCommand({
      preferences: { max_drive_hours_park_day: -3 },
    });
    expect(getActionStatusSnapshot().lastError).toBeTruthy();

    updateHouseholdSettingsCommand({
      preferences: { max_drive_hours_park_day: 6 },
    });
    await flushMicrotasks();
    expect(getActionStatusSnapshot().lastError).toBeNull();
  });

  it('validates and updates member display name via updateMemberDisplayNameCommand', async () => {
    const uid = DEFAULT_HOUSEHOLD.members[0]?.uid ?? 'usr_01hk000001';
    updateMemberDisplayNameCommand({ memberUid: uid, displayName: '   ' });
    expect(getActionStatusSnapshot().lastError).toContain('Display name');

    updateMemberDisplayNameCommand({ memberUid: uid, displayName: '  Bren  ' });
    await flushMicrotasks();
    expect(getActionStatusSnapshot().lastError).toBeNull();
    expect(getHouseholdSnapshot().household.members[0]?.displayName).toBe('Bren');
  });

  it('allows concurrent note and neverAgain updates, executes toggleRideDate sequentially, and uses monotonic lookup seq', async () => {
    const uid = DEFAULT_HOUSEHOLD.members[0]?.uid ?? 'usr_01hk000001';
    const order: string[] = [];
    const base = createLocalStorageTransport(createMemoryStorage());
    const spyTransport: DataTransport = {
      ...base,
      async updateCreditMeta(input) {
        order.push(typeof input.notes === 'string' ? 'notes' : 'never');
        return base.updateCreditMeta(input);
      },
      async logCredit(input) {
        order.push(`add:${input.timeOfDay}`);
        return base.logCredit(input);
      },
      async removeCreditRide(input) {
        order.push(`rm:${input.timeOfDay}`);
        return base.removeCreditRide(input);
      },
    };
    stopSync();
    setDataTransport(spyTransport);
    stopSync = startDataSync();

    updateCreditMetaCommand({ coasterId: 'cst_01hk010002', memberUid: uid, notes: 'Great!' });
    updateCreditMetaCommand({ coasterId: 'cst_01hk010002', memberUid: uid, neverAgain: true });
    await flushMicrotasks();
    expect(order).toContain('notes');
    expect(order).toContain('never');

    order.length = 0;
    toggleRideDateCommand({
      coasterId: 'cst_01hk010002',
      memberUid: uid,
      date: '2026-08-10',
      add: ['unspecified'],
      remove: ['day'],
    });
    await flushMicrotasks();
    expect(order).toEqual(['add:unspecified', 'rm:day']);

    const sampleHome = { city: 'Loveland', state: 'OH', coordinates: { latitude: 39.2689, longitude: -84.2638 } };
    useUiStore.getState().setHomeBaseLookupResult(sampleHome);
    const firstSeq = useUiStore.getState().homeBaseLookupResult?.seq ?? 0;
    useUiStore.getState().clearHomeBaseLookupResult();
    useUiStore.getState().setHomeBaseLookupResult(sampleHome);
    const secondSeq = useUiStore.getState().homeBaseLookupResult?.seq ?? 0;
    expect(secondSeq).toBeGreaterThan(firstSeq);
  });
});
