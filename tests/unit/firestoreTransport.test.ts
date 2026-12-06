import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Auth, User } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import { DEFAULT_HOUSEHOLD } from '../../src/domain/schemas';
import type { Household, Trip } from '../../src/domain/types';

const firebaseMocks = vi.hoisted(() => {
  type AuthCb = (user: User | null) => void;
  type SnapCb = (snap: unknown) => void;
  type ErrCb = (err: Error) => void;

  return {
    authCallback: null as AuthCb | null,
    snapshotCbs: new Map<string, { onNext: SnapCb; onError?: ErrCb }>(),
    setDocCalls: [] as Array<{ path: string; data: unknown; options: unknown }>,
    deleteDocCalls: [] as string[],
    mockAuth: { currentUser: null as User | null },
    mockDb: { kind: 'mock-db' },
    reset() {
      this.authCallback = null;
      this.snapshotCbs.clear();
      this.setDocCalls = [];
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
    user: { uid: 'uid_google_1', displayName: 'Brendan', email: 'member1@example.com' },
  })),
  signOut: vi.fn(async () => {}),
}));

vi.mock('firebase/firestore', () => ({
  arrayRemove: vi.fn((val: unknown) => ({ __op: 'arrayRemove', val })),
  arrayUnion: vi.fn((val: unknown) => ({ __op: 'arrayUnion', val })),
  collection: vi.fn((_db: unknown, name: string) => ({ path: name })),
  doc: vi.fn((_db: unknown, col: string, id: string) => ({ path: `${col}/${id}` })),
  query: vi.fn((colRef: { path: string }) => ({ path: `${colRef.path}:query` })),
  where: vi.fn(() => ({})),
  setDoc: vi.fn(async (ref: { path: string }, data: unknown, options: unknown) => {
    firebaseMocks.setDocCalls.push({ path: ref.path, data, options });
  }),
  deleteDoc: vi.fn(async (ref: { path: string }) => {
    firebaseMocks.deleteDocCalls.push(ref.path);
  }),
  onSnapshot: vi.fn(
    (ref: { path: string }, onNext: (snap: unknown) => void, onError?: (err: Error) => void) => {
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

describe('services/firestoreTransport', () => {
  beforeEach(() => {
    firebaseMocks.reset();
    vi.stubEnv('VITE_FIREBASE_API_KEY', 'test-api-key');
    vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'test-project');
    vi.stubEnv('VITE_HOUSEHOLD_ID', DEFAULT_HOUSEHOLD.id);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('delegates to local fallback when signed out and attaches Firestore listeners on sign-in', async () => {
    const transport = createFirestoreTransport();
    expect(transport.mode).toBe('firestore');

    const authEvents: Array<string | null> = [];
    const households: Household[] = [];
    const tripsList: Trip[][] = [];
    const errors: string[] = [];

    const unsub = transport.subscribe({
      onAuthChange: (user) => authEvents.push(user ? user.uid : null),
      onParksSnapshot: () => {},
      onHouseholdSnapshot: (h) => households.push(h),
      onTripsSnapshot: (t) => tripsList.push(t),
      onError: (msg) => errors.push(msg),
    });

    // Signed out initially
    firebaseMocks.authCallback?.(null);
    expect(authEvents.at(-1)).toBeNull();
    expect(households.length).toBeGreaterThanOrEqual(1);

    // Sign in with Google
    const signedInUser = {
      uid: 'uid_google_1',
      displayName: 'Brendan',
      email: 'member1@example.com',
    } as User;
    firebaseMocks.mockAuth.currentUser = signedInUser;
    firebaseMocks.authCallback?.(signedInUser);
    expect(authEvents.at(-1)).toBe('uid_google_1');

    // Deliver valid household + trip snapshots
    const householdSnap = firebaseMocks.snapshotCbs.get(`households/${DEFAULT_HOUSEHOLD.id}`);
    expect(householdSnap).toBeDefined();
    householdSnap?.onNext({
      id: DEFAULT_HOUSEHOLD.id,
      exists: () => true,
      data: () => ({ ...DEFAULT_HOUSEHOLD, name: 'Synced Brien Household' }),
    });
    expect(households.at(-1)?.name).toBe('Synced Brien Household');

    // Invalid household snapshot surfaces an error
    householdSnap?.onNext({
      id: DEFAULT_HOUSEHOLD.id,
      exists: () => true,
      data: () => ({ invalid: true }),
    });
    expect(errors.at(-1)).toContain('Failed to parse synced household data');

    const tripsSnap = firebaseMocks.snapshotCbs.get('trips:query');
    tripsSnap?.onNext({
      docs: [{ id: SAMPLE_TRIP.id, data: () => SAMPLE_TRIP }],
    });
    expect(tripsList.at(-1)).toHaveLength(1);

    // Verify write methods target Firestore when signed in
    await transport.logCredit({
      coasterId: 'cst_01hk010001',
      memberUids: ['uid_google_1'],
      date: '2026-07-02',
      timeOfDay: 'night',
      notes: 'Front row',
    });
    await transport.removeCreditRide({
      coasterId: 'cst_01hk010001',
      memberUid: 'uid_google_1',
      date: '2026-07-02',
      timeOfDay: 'night',
    });
    await transport.updateCreditMeta({
      coasterId: 'cst_01hk010001',
      memberUid: 'uid_google_1',
      neverAgain: true,
    });
    await transport.saveTrip(SAMPLE_TRIP);
    await transport.deleteTrip(SAMPLE_TRIP.id);

    expect(firebaseMocks.setDocCalls).toHaveLength(4);
    expect(firebaseMocks.deleteDocCalls).toEqual([`trips/${SAMPLE_TRIP.id}`]);

    unsub();
  });

  it('waits for server confirmation before initializing household, replaces trips cleanly, strips undefined, and clears key on signOut', async () => {
    const storageStore = new Map<string, string>();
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

    try {
      const transport = createFirestoreTransport();
      const unsub = transport.subscribe({
        onAuthChange: () => {},
        onParksSnapshot: () => {},
        onHouseholdSnapshot: () => {},
        onTripsSnapshot: () => {},
      });

      const signedInUser = {
        uid: 'uid_google_1',
        displayName: 'Brendan',
        email: 'member1@example.com',
      } as User;
      firebaseMocks.mockAuth.currentUser = signedInUser;
      firebaseMocks.authCallback?.(signedInUser);

      const householdSnap = firebaseMocks.snapshotCbs.get(`households/${DEFAULT_HOUSEHOLD.id}`);
      // Empty cache snapshot must NOT overwrite cloud household
      householdSnap?.onNext({
        id: DEFAULT_HOUSEHOLD.id,
        exists: () => false,
        metadata: { fromCache: true },
        data: () => undefined,
      });
      expect(firebaseMocks.setDocCalls).toHaveLength(0);

      // Server-confirmed empty snapshot initializes once
      householdSnap?.onNext({
        id: DEFAULT_HOUSEHOLD.id,
        exists: () => false,
        metadata: { fromCache: false },
        data: () => undefined,
      });
      expect(firebaseMocks.setDocCalls).toHaveLength(1);
      expect(firebaseMocks.setDocCalls[0]?.path).toBe(`households/${DEFAULT_HOUSEHOLD.id}`);

      // saveTrip replaces whole doc (no merge: true) and strips undefined
      await transport.saveTrip({
        ...SAMPLE_TRIP,
        party_composition: undefined,
      });
      const tripCall = firebaseMocks.setDocCalls.at(-1);
      expect(tripCall?.path).toBe(`trips/${SAMPLE_TRIP.id}`);
      expect(tripCall?.options).toBeUndefined();
      expect(Object.hasOwn(tripCall?.data as object, 'party_composition')).toBe(false);

      // updateHouseholdSettings strips undefined and stores gemini_api_key once, cleared on signOut
      await transport.updateHouseholdSettings({
        name: undefined,
        gemini_api_key: 'AIzaSyncedKey',
      });
      expect(storageStore.get('c2c_gemini_api_key')).toBe('AIzaSyncedKey');
      const settingsCall = firebaseMocks.setDocCalls.at(-1);
      expect(Object.hasOwn(settingsCall?.data as object, 'name')).toBe(false);

      await transport.signOut();
      expect(storageStore.has('c2c_gemini_api_key')).toBe(false);

      unsub();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
