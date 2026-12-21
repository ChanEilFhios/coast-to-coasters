import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Auth, User } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import { DEFAULT_HOUSEHOLD, DEFAULT_HOUSEHOLD_SETTINGS } from '../../src/domain/schemas';
import type { Household, Park, Trip } from '../../src/domain/types';

const firebaseMocks = vi.hoisted(() => {
  type AuthCb = (user: User | null) => void;
  type SnapCb = (snap: unknown) => void;
  type ErrCb = (err: Error & { code?: string }) => void;

  return {
    authCallback: null as AuthCb | null,
    snapshotCbs: new Map<string, { onNext: SnapCb; onError?: ErrCb }>(),
    setDocCalls: [] as Array<{ path: string; data: unknown; options: unknown }>,
    batchCommits: [] as Array<Array<{ path: string; data: unknown; options: unknown }>>,
    deleteDocCalls: [] as string[],
    mockAuth: { currentUser: null as User | null },
    mockDb: { kind: 'mock-db' },
    reset() {
      this.authCallback = null;
      this.snapshotCbs.clear();
      this.setDocCalls = [];
      this.batchCommits = [];
      this.deleteDocCalls = [];
      this.mockAuth.currentUser = null;
    },
  };
});

vi.mock('firebase/auth', () => ({
  GoogleAuthProvider: class {},
  onAuthStateChanged: vi.fn((_auth: unknown, cb: (user: User | null) => void) => {
    firebaseMocks.authCallback = cb;
    return () => {
      firebaseMocks.authCallback = null;
    };
  }),
  signInWithPopup: vi.fn(async () => ({
    user: { uid: 'uid_google_1', displayName: 'Brendan O', email: 'member1@example.com' },
  })),
  signOut: vi.fn(async () => {}),
}));

vi.mock('firebase/firestore', () => ({
  arrayRemove: vi.fn((val: unknown) => ({ __op: 'arrayRemove', val })),
  arrayUnion: vi.fn((val: unknown) => ({ __op: 'arrayUnion', val })),
  collection: vi.fn((_db: unknown, ...segments: string[]) => ({ path: segments.join('/') })),
  doc: vi.fn((_db: unknown, ...segments: string[]) => ({ path: segments.join('/') })),
  query: vi.fn((colRef: { path: string }) => ({ path: `${colRef.path}:query` })),
  where: vi.fn(() => ({})),
  setDoc: vi.fn(async (ref: { path: string }, data: unknown, options: unknown) => {
    firebaseMocks.setDocCalls.push({ path: ref.path, data, options });
  }),
  deleteDoc: vi.fn(async (ref: { path: string }) => {
    firebaseMocks.deleteDocCalls.push(ref.path);
  }),
  writeBatch: vi.fn(() => {
    const ops: Array<{ path: string; data: unknown; options: unknown }> = [];
    return {
      set(ref: { path: string }, data: unknown, options: unknown) {
        ops.push({ path: ref.path, data, options });
      },
      async commit() {
        firebaseMocks.batchCommits.push(ops);
      },
    };
  }),
  onSnapshot: vi.fn(
    (
      ref: { path: string },
      onNext: (snap: unknown) => void,
      onError?: (err: Error & { code?: string }) => void
    ) => {
      firebaseMocks.snapshotCbs.set(ref.path, { onNext, onError });
      return () => {
        firebaseMocks.snapshotCbs.delete(ref.path);
      };
    }
  ),
}));

vi.mock('../../src/services/firebaseApp', () => ({
  getOrInitFirebase: vi.fn(() => ({
    auth: firebaseMocks.mockAuth as unknown as Auth,
    db: firebaseMocks.mockDb as unknown as Firestore,
  })),
}));

import { createFirestoreTransport } from '../../src/services/firestoreTransport';

const SAMPLE_TRIP: Trip = {
  id: 'trp_fs_1',
  household_id: DEFAULT_HOUSEHOLD.id,
  title: 'Ohio Loop',
  status: 'planning',
  start_date: '2026-07-01',
  end_date: '2026-07-03',
  packing_checklist: [],
  days: [],
};

const USER_1 = {
  uid: 'uid_google_1',
  displayName: 'Brendan O',
  email: 'member1@example.com',
} as User;

const USER_2_DOC = {
  uid: 'uid_google_2',
  displayName: 'Wife',
  email: 'member2@example.com',
  credits: {},
};

function deliverReadySnapshots(): void {
  firebaseMocks.snapshotCbs.get(`households/${DEFAULT_HOUSEHOLD.id}`)?.onNext({
    id: DEFAULT_HOUSEHOLD.id,
    exists: () => true,
    metadata: { fromCache: false },
    data: () => ({ ...DEFAULT_HOUSEHOLD_SETTINGS, name: 'Synced Brien Household' }),
  });
  firebaseMocks.snapshotCbs.get(`households/${DEFAULT_HOUSEHOLD.id}/members`)?.onNext({
    empty: false,
    metadata: { fromCache: false },
    docs: [
      { id: USER_1.uid, data: () => ({ uid: USER_1.uid, displayName: 'Brendan', email: USER_1.email, credits: {} }) },
      { id: USER_2_DOC.uid, data: () => USER_2_DOC },
    ],
  });
}

describe('services/firestoreTransport', () => {
  beforeEach(() => {
    firebaseMocks.reset();
    vi.stubEnv('VITE_FIREBASE_API_KEY', 'test-api-key');
    vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'test-project');
    vi.stubEnv('VITE_HOUSEHOLD_ID', DEFAULT_HOUSEHOLD.id);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('enforces Option B signed-out read-only mode with empty members and rejected writes', async () => {
    const transport = createFirestoreTransport();
    const households: Household[] = [];
    const readyStates: boolean[] = [];

    const unsub = transport.subscribe({
      onAuthChange: () => {},
      onCloudReadyChange: (r) => readyStates.push(r),
      onParksSnapshot: () => {},
      onHouseholdSnapshot: (h) => households.push(h),
      onTripsSnapshot: () => {},
    });

    firebaseMocks.authCallback?.(null);
    expect(readyStates.at(-1)).toBe(false);
    expect(households.at(-1)?.members).toEqual([]);
    expect(households.at(-1)?.credits).toEqual({});

    await expect(
      transport.logCredit({
        coasterId: 'cst_01hk010001',
        memberUids: [USER_1.uid],
        date: '2026-07-02',
        timeOfDay: 'day',
      })
    ).rejects.toThrow('Sign in with Google to save changes.');

    await expect(
      transport.updateHouseholdSettings({ name: 'Unauthorized' })
    ).rejects.toThrow('Sign in with Google to save changes.');

    await expect(transport.saveTrip(SAMPLE_TRIP)).rejects.toThrow(
      'Sign in with Google to save changes.'
    );
    await expect(
      transport.removeCreditRide({
        coasterId: 'cst_01hk010001',
        memberUid: USER_1.uid,
        date: '2026-07-02',
        timeOfDay: 'day',
      })
    ).rejects.toThrow('Sign in with Google to save changes.');
    await expect(
      transport.updateCreditMeta({
        coasterId: 'cst_01hk010001',
        memberUid: USER_1.uid,
        neverAgain: true,
      })
    ).rejects.toThrow('Sign in with Google to save changes.');
    await expect(
      transport.updateMemberDisplayName({
        memberUid: USER_1.uid,
        displayName: 'Brendan',
      })
    ).rejects.toThrow('Sign in with Google to save changes.');
    await expect(transport.deleteTrip(SAMPLE_TRIP.id)).rejects.toThrow(
      'Sign in with Google to save changes.'
    );
    unsub();
  });

  it('seeds /parks once via atomic writeBatch only on server-confirmed empty snapshot', async () => {
    const transport = createFirestoreTransport();
    const receivedParks: Park[][] = [];
    const unsub = transport.subscribe({
      onAuthChange: () => {},
      onParksSnapshot: (p) => receivedParks.push(p),
      onHouseholdSnapshot: () => {},
      onTripsSnapshot: () => {},
    });

    firebaseMocks.mockAuth.currentUser = USER_1;
    firebaseMocks.authCallback?.(USER_1);

    const parksListener = firebaseMocks.snapshotCbs.get('parks');
    expect(parksListener).toBeDefined();

    // Cached empty snapshot must NOT trigger seeding
    parksListener?.onNext({ empty: true, metadata: { fromCache: true }, docs: [] });
    expect(firebaseMocks.batchCommits).toHaveLength(0);

    // Server-confirmed empty snapshot triggers one atomic 46-park batch
    parksListener?.onNext({ empty: true, metadata: { fromCache: false }, docs: [] });
    await Promise.resolve();
    expect(firebaseMocks.batchCommits).toHaveLength(1);
    expect(firebaseMocks.batchCommits[0]).toHaveLength(46);
    expect(firebaseMocks.batchCommits[0]?.[0]?.path).toMatch(/^parks\//);

    // Second server-confirmed empty snapshot must NOT re-seed
    parksListener?.onNext({ empty: true, metadata: { fromCache: false }, docs: [] });
    await Promise.resolve();
    expect(firebaseMocks.batchCommits).toHaveLength(1);

    unsub();
  });

  it('bootstraps separated settings + member docs, guards early writes, and writes credits atomically per member', async () => {
    const transport = createFirestoreTransport();
    const households: Household[] = [];
    const readyStates: boolean[] = [];
    const errors: string[] = [];

    const unsub = transport.subscribe({
      onAuthChange: () => {},
      onCloudReadyChange: (r) => readyStates.push(r),
      onParksSnapshot: () => {},
      onHouseholdSnapshot: (h) => households.push(h),
      onTripsSnapshot: () => {},
      onError: (msg) => errors.push(msg),
    });

    firebaseMocks.mockAuth.currentUser = USER_1;
    firebaseMocks.authCallback?.(USER_1);
    expect(readyStates.at(-1)).toBe(false);

    // Cached misses must NOT initialize either doc
    firebaseMocks.snapshotCbs.get(`households/${DEFAULT_HOUSEHOLD.id}`)?.onNext({
      id: DEFAULT_HOUSEHOLD.id,
      exists: () => false,
      metadata: { fromCache: true },
      data: () => undefined,
    });
    firebaseMocks.snapshotCbs.get(`households/${DEFAULT_HOUSEHOLD.id}/members`)?.onNext({
      empty: true,
      metadata: { fromCache: true },
      docs: [],
    });
    expect(firebaseMocks.setDocCalls).toHaveLength(0);

    // Start a write BEFORE bootstrap finishes — guard must wait until ready
    const guardedWrite = transport.updateHouseholdSettings({ name: 'After Ready' });
    await Promise.resolve();
    expect(firebaseMocks.setDocCalls).toHaveLength(0);

    // Server-confirmed misses initialize settings (no members/credits) and member doc
    firebaseMocks.snapshotCbs.get(`households/${DEFAULT_HOUSEHOLD.id}`)?.onNext({
      id: DEFAULT_HOUSEHOLD.id,
      exists: () => false,
      metadata: { fromCache: false },
      data: () => undefined,
    });
    firebaseMocks.snapshotCbs.get(`households/${DEFAULT_HOUSEHOLD.id}/members`)?.onNext({
      empty: true,
      metadata: { fromCache: false },
      docs: [],
    });

    const settingsInit = firebaseMocks.setDocCalls[0];
    expect(settingsInit?.path).toBe(`households/${DEFAULT_HOUSEHOLD.id}`);
    expect(Object.hasOwn(settingsInit?.data as object, 'members')).toBe(false);
    expect(Object.hasOwn(settingsInit?.data as object, 'credits')).toBe(false);

    const memberInit = firebaseMocks.setDocCalls[1];
    expect(memberInit?.path).toBe(`households/${DEFAULT_HOUSEHOLD.id}/members/${USER_1.uid}`);
    const memberInitData = memberInit?.data as { displayName: string } | undefined;
    expect(memberInitData?.displayName).toBe('Brendan');

    // Deliver ready snapshots -> releases guarded write and marks cloud ready
    deliverReadySnapshots();
    await guardedWrite;

    expect(readyStates.at(-1)).toBe(true);
    expect(households.at(-1)?.members).toHaveLength(2);
    expect(firebaseMocks.setDocCalls.at(-1)?.path).toBe(`households/${DEFAULT_HOUSEHOLD.id}`);

    // Log rides across 2 real members -> single atomic writeBatch targeting /members/{uid}
    await transport.logCredit({
      coasterId: 'cst_01hk010001',
      memberUids: [USER_1.uid, USER_2_DOC.uid],
      date: '2026-07-02',
      timeOfDay: 'night',
      notes: 'Front row',
    });
    const creditBatch = firebaseMocks.batchCommits.at(-1);
    expect(creditBatch).toHaveLength(2);
    expect(creditBatch?.map((op) => op.path)).toEqual([
      `households/${DEFAULT_HOUSEHOLD.id}/members/${USER_1.uid}`,
      `households/${DEFAULT_HOUSEHOLD.id}/members/${USER_2_DOC.uid}`,
    ]);

    // Reject unknown member UID
    await expect(
      transport.logCredit({
        coasterId: 'cst_01hk010001',
        memberUids: ['unknown_uid'],
        date: '2026-07-02',
        timeOfDay: 'day',
      })
    ).rejects.toThrow('Cannot log rides for an unknown household member.');

    // removeCreditRide, updateCreditMeta, updateMemberDisplayName target /members/{uid}
    await transport.removeCreditRide({
      coasterId: 'cst_01hk010001',
      memberUid: USER_1.uid,
      date: '2026-07-02',
      timeOfDay: 'night',
    });
    await transport.updateCreditMeta({
      coasterId: 'cst_01hk010001',
      memberUid: USER_2_DOC.uid,
      neverAgain: true,
    });
    await transport.updateMemberDisplayName({
      memberUid: USER_1.uid,
      displayName: 'Brendan B.',
    });
    expect(firebaseMocks.setDocCalls.slice(-3).map((c) => c.path)).toEqual([
      `households/${DEFAULT_HOUSEHOLD.id}/members/${USER_1.uid}`,
      `households/${DEFAULT_HOUSEHOLD.id}/members/${USER_2_DOC.uid}`,
      `households/${DEFAULT_HOUSEHOLD.id}/members/${USER_1.uid}`,
    ]);
    expect(firebaseMocks.setDocCalls.at(-1)?.data).toEqual({ displayName: 'Brendan B.' });
    expect(firebaseMocks.setDocCalls.at(-2)?.data).toEqual({
      credits: { cst_01hk010001: { never_again: true } },
    });
    expect(firebaseMocks.setDocCalls.at(-3)?.options).toEqual({ merge: true });
    expect(creditBatch?.[0]?.data).toEqual({
      credits: {
        cst_01hk010001: {
          rides: { __op: 'arrayUnion', val: { date: '2026-07-02', time_of_day: 'night' } },
          notes: 'Front row',
        },
      },
    });

    // permission-denied maps to clear unauthorized household message
    firebaseMocks.snapshotCbs.get(`households/${DEFAULT_HOUSEHOLD.id}`)?.onError?.(
      Object.assign(new Error('Missing or insufficient permissions'), { code: 'permission-denied' })
    );
    expect(errors.at(-1)).toContain('not authorized for this household');

    unsub();
  });

  it('keeps Gemini API key solely in Firestore (not localStorage), strips members/undefined, and clears stale local key on signOut', async () => {
    const storageStore = new Map<string, string>([['c2c_gemini_api_key', 'legacyStaleKey']]);
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => storageStore.get(k) ?? null,
        setItem: (k: string, v: string) => {
          storageStore.set(k, v);
        },
        removeItem: (k: string) => {
          storageStore.delete(k);
        },
      },
    });

    const transport = createFirestoreTransport();
    const unsub = transport.subscribe({
      onAuthChange: () => {},
      onParksSnapshot: () => {},
      onHouseholdSnapshot: () => {},
      onTripsSnapshot: () => {},
    });

    firebaseMocks.mockAuth.currentUser = USER_1;
    firebaseMocks.authCallback?.(USER_1);
    deliverReadySnapshots();

    await transport.updateHouseholdSettings({
      name: undefined,
      gemini_api_key: 'AIzaSyncedKey',
    });

    // Must NOT mirror Gemini key to localStorage in Firestore mode
    expect(storageStore.get('c2c_gemini_api_key')).toBe('legacyStaleKey');

    const settingsCall = firebaseMocks.setDocCalls.at(-1);
    expect(Object.hasOwn(settingsCall?.data as object, 'name')).toBe(false);
    const settingsCallData = settingsCall?.data as { gemini_api_key?: string } | undefined;
    expect(settingsCallData?.gemini_api_key).toBe('AIzaSyncedKey');

    await transport.signOut();
    expect(storageStore.has('c2c_gemini_api_key')).toBe(false);

    unsub();
  });

  it('suppresses cached household/trips before server confirmation and permanently rejects writes on permission-denied', async () => {
    const transport = createFirestoreTransport();
    const households: Household[] = [];
    const tripsList: Trip[][] = [];
    const readyStates: boolean[] = [];

    const unsub = transport.subscribe({
      onAuthChange: () => {},
      onCloudReadyChange: (r) => readyStates.push(r),
      onParksSnapshot: () => {},
      onHouseholdSnapshot: (h) => households.push(h),
      onTripsSnapshot: (t) => tripsList.push(t),
    });

    firebaseMocks.mockAuth.currentUser = USER_1;
    firebaseMocks.authCallback?.(USER_1);

    // Cached snapshots must NOT leak cached gemini_api_key or trips prior to server confirmation
    firebaseMocks.snapshotCbs.get(`households/${DEFAULT_HOUSEHOLD.id}`)?.onNext({
      id: DEFAULT_HOUSEHOLD.id,
      exists: () => true,
      metadata: { fromCache: true },
      data: () => ({ ...DEFAULT_HOUSEHOLD_SETTINGS, gemini_api_key: 'AIzaCachedSecret' }),
    });
    firebaseMocks.snapshotCbs.get(`households/${DEFAULT_HOUSEHOLD.id}/members`)?.onNext({
      empty: false,
      metadata: { fromCache: true },
      docs: [{ id: USER_1.uid, data: () => ({ uid: USER_1.uid, displayName: 'Brendan', email: USER_1.email, credits: {} }) }],
    });
    firebaseMocks.snapshotCbs.get('trips:query')?.onNext({
      docs: [{ id: SAMPLE_TRIP.id, data: () => SAMPLE_TRIP }],
    });

    expect(households.at(-1)?.gemini_api_key).toBe('');
    expect(tripsList.at(-1)).toEqual([]);
    expect(readyStates.at(-1)).toBe(false);

    // Permanent permission-denied error rejects awaitReady() immediately without hanging
    firebaseMocks.snapshotCbs.get(`households/${DEFAULT_HOUSEHOLD.id}`)?.onError?.(
      Object.assign(new Error('Missing or insufficient permissions'), { code: 'permission-denied' })
    );
    await expect(transport.updateHouseholdSettings({ name: 'Should Reject' })).rejects.toThrow(
      'not authorized for this household'
    );
    expect(households.at(-1)?.members).toEqual([]);
    unsub();
  });

  it('forces active household_id on saveTrip even if input carries another household_id', async () => {
    const transport = createFirestoreTransport();
    const unsub = transport.subscribe({
      onAuthChange: () => {},
      onParksSnapshot: () => {},
      onHouseholdSnapshot: () => {},
      onTripsSnapshot: () => {},
    });

    firebaseMocks.mockAuth.currentUser = USER_1;
    firebaseMocks.authCallback?.(USER_1);
    deliverReadySnapshots();

    await transport.saveTrip({ ...SAMPLE_TRIP, household_id: 'other_household' });
    const tripData = firebaseMocks.setDocCalls.at(-1)?.data as { household_id?: string } | undefined;
    expect(tripData?.household_id).toBe(DEFAULT_HOUSEHOLD.id);
    unsub();
  });

  it('refuses to overwrite an existing /members/{uid} doc that fails schema parse and recovers on valid snapshot', async () => {
    const transport = createFirestoreTransport();
    const readyStates: boolean[] = [];
    const errors: string[] = [];

    const unsub = transport.subscribe({
      onAuthChange: () => {},
      onCloudReadyChange: (r) => readyStates.push(r),
      onParksSnapshot: () => {},
      onHouseholdSnapshot: () => {},
      onTripsSnapshot: () => {},
      onError: (msg) => errors.push(msg),
    });

    firebaseMocks.mockAuth.currentUser = USER_1;
    firebaseMocks.authCallback?.(USER_1);

    firebaseMocks.snapshotCbs.get(`households/${DEFAULT_HOUSEHOLD.id}`)?.onNext({
      id: DEFAULT_HOUSEHOLD.id,
      exists: () => true,
      metadata: { fromCache: false },
      data: () => DEFAULT_HOUSEHOLD_SETTINGS,
    });
    firebaseMocks.snapshotCbs.get(`households/${DEFAULT_HOUSEHOLD.id}/members`)?.onNext({
      empty: false,
      metadata: { fromCache: false },
      docs: [
        {
          id: USER_1.uid,
          data: () => ({ uid: USER_1.uid, displayName: '', credits: { bad: { rides: 'not-array' } } }),
        },
      ],
    });

    expect(firebaseMocks.setDocCalls).toHaveLength(0);
    expect(readyStates.at(-1)).toBe(false);
    expect(errors.at(-1)).toContain('Refusing to overwrite');

    // Subsequent valid snapshot recovers readiness cleanly
    firebaseMocks.snapshotCbs.get(`households/${DEFAULT_HOUSEHOLD.id}/members`)?.onNext({
      empty: false,
      metadata: { fromCache: false },
      docs: [
        {
          id: USER_1.uid,
          data: () => ({ uid: USER_1.uid, displayName: 'Brendan', email: USER_1.email, credits: {} }),
        },
      ],
    });
    expect(readyStates.at(-1)).toBe(true);
    unsub();
  });

  it('rejects in-flight guarded writes on sign-out and clears prior data on direct account switch', async () => {
    const transport = createFirestoreTransport();
    const households: Household[] = [];
    const tripsList: Trip[][] = [];

    const unsub = transport.subscribe({
      onAuthChange: () => {},
      onParksSnapshot: () => {},
      onHouseholdSnapshot: (h) => households.push(h),
      onTripsSnapshot: (t) => tripsList.push(t),
    });

    firebaseMocks.mockAuth.currentUser = USER_1;
    firebaseMocks.authCallback?.(USER_1);

    const pendingWrite = transport.updateHouseholdSettings({ name: 'Should Abort' });

    // Direct switch to another user clears prior household/trips and rejects aborted write
    const user2 = { uid: 'uid_google_2', displayName: 'Wife', email: 'member2@example.com' } as User;
    firebaseMocks.mockAuth.currentUser = user2;
    firebaseMocks.authCallback?.(user2);

    await expect(pendingWrite).rejects.toThrow('Signed out before cloud sync finished.');
    expect(households.at(-1)?.members).toEqual([]);
    expect(tripsList.at(-1)).toEqual([]);
    expect(firebaseMocks.setDocCalls).toHaveLength(0);
    unsub();
  });
});
