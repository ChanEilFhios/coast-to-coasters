import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_HOUSEHOLD } from '../../src/domain/schemas';
import type { DataTransport } from '../../src/services/dataTransport';
import {
  createLocalStorageTransport,
  createMemoryStorage,
} from '../../src/services/localStorageTransport';
import { resetDataTransport, setDataTransport } from '../../src/services/transportRegistry';
import { useActionStatusStore } from '../../src/state/actions/actionStatusStore';
import {
  clearActionErrorCommand,
  logCreditCommand,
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
    useActionStatusStore.getState().reset();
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
    expect(useActionStatusStore.getState().lastError).toBeNull();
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
    expect(useActionStatusStore.getState().lastError).toBeTruthy();
    clearActionErrorCommand();
    expect(useActionStatusStore.getState().lastError).toBeNull();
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
    expect(useActionStatusStore.getState().pendingKeys['credit:cst_01hk010003']).toBe(true);

    rejectPending(new Error('Network write failed'));
    await flushMicrotasks();

    expect(useActionStatusStore.getState().pendingKeys['credit:cst_01hk010003']).toBeUndefined();
    expect(useActionStatusStore.getState().lastError).toBe('Network write failed');
  });

  it('keeps ephemeral UI store toggles isolated from domain stores', () => {
    const beforeHousehold = getHouseholdSnapshot().household;
    useUiStore.getState().toggleAiPanel();
    useUiStore.getState().setMobileExploreMode('list');

    expect(useUiStore.getState().aiPanelOpen).toBe(true);
    expect(useUiStore.getState().mobileExploreMode).toBe('list');
    expect(getHouseholdSnapshot().household).toBe(beforeHousehold);
  });
});
