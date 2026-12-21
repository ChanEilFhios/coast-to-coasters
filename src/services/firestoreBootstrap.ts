import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
  writeBatch,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import { loadSeedCatalog } from '../domain/seedCatalog';
import {
  DEFAULT_HOUSEHOLD_SETTINGS,
  HouseholdSettingsDocSchema,
  MemberRecordSchema,
  ParkSchema,
  TripSchema,
} from '../domain/schemas';
import type {
  HouseholdCreditsMap,
  HouseholdMember,
  HouseholdSettingsDoc,
  MemberRecord,
  Park,
  Trip,
} from '../domain/types';
import { stripUndefinedRecord, type DataTransportCallbacks } from './dataTransport';

export interface FirestoreSessionHandle {
  awaitReady(): Promise<void>;
  hasMember(uid: string): boolean;
  dispose(): void;
}

function deriveInitialDisplayName(firebaseUser: User): string {
  const display = firebaseUser.displayName?.trim() ?? '';
  if (display) {
    const firstToken = display.split(/\s+/)[0];
    if (firstToken) return firstToken.slice(0, 40);
  }
  const email = firebaseUser.email?.trim() ?? '';
  if (email.includes('@')) {
    const localPart = email.split('@')[0]?.trim();
    if (localPart) return localPart.slice(0, 40);
  }
  return 'Rider';
}

export function formatFirestoreError(err: unknown, fallback: string): string {
  const code =
    err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
      ? err.code
      : '';
  const message = err instanceof Error ? err.message : '';
  if (code === 'permission-denied' || /permission[-_ ]denied|missing or insufficient permissions/i.test(message)) {
    return 'This Google account is not authorized for this household. Sign out and use an authorized household account.';
  }
  return message || fallback;
}

export function attachFirestoreSession(
  db: Firestore,
  householdId: string,
  firebaseUser: User,
  callbacks: DataTransportCallbacks
): FirestoreSessionHandle {
  let disposed = false;
  let settingsReady = false;
  let memberReady = false;
  let parksSeedAttempted = false;
  let householdInitAttempted = false;
  let memberInitAttempted = false;
  let readyResolved = false;

  let latestSettingsDoc: HouseholdSettingsDoc | null = null;
  let latestMembers: MemberRecord[] | null = null;
  let knownMemberUids = new Set<string>();

  let resolveReady: () => void = () => {};
  let rejectReady: (err: Error) => void = () => {};
  let readyPromise = new Promise<void>((resolve, reject) => {
    resolveReady = resolve;
    rejectReady = reject;
  });
  // Prevent unhandled rejection if a session is disposed before any write awaits it.
  readyPromise.catch(() => {});

  const failReady = (message: string, permanent = false) => {
    rejectReady(new Error(message));
    if (!permanent && !disposed && !readyResolved) {
      readyPromise = new Promise<void>((resolve, reject) => {
        resolveReady = resolve;
        rejectReady = reject;
      });
      readyPromise.catch(() => {});
    }
  };

  const checkReady = () => {
    if (disposed || readyResolved) return;
    if (settingsReady && memberReady) {
      readyResolved = true;
      callbacks.onCloudReadyChange?.(true);
      resolveReady();
    }
  };

  const emitCombinedHousehold = () => {
    if (disposed || !latestSettingsDoc || !latestMembers) return;
    const members: HouseholdMember[] = latestMembers.map(({ uid, displayName, email }) => ({
      uid,
      displayName,
      email,
    }));
    const credits: HouseholdCreditsMap = {};
    for (const member of latestMembers) {
      credits[member.uid] = member.credits;
    }
    callbacks.onHouseholdSnapshot({
      ...latestSettingsDoc,
      members,
      credits,
    });
  };

  const handleFatalListenerError = (err: unknown, fallback: string) => {
    if (disposed) return;
    const msg = formatFirestoreError(err, fallback);
    callbacks.onError?.(msg);
    failReady(msg);
  };

  // 1. Live master /parks catalog + one-time server-confirmed batch seed
  const parksCol = collection(db, 'parks');
  const unsubParks = onSnapshot(
    parksCol,
    (snapshot) => {
      if (disposed) return;
      if (!snapshot.empty) {
        const validParks: Park[] = [];
        for (const d of snapshot.docs) {
          const parsed = ParkSchema.safeParse({ id: d.id, ...d.data() });
          if (parsed.success) validParks.push(parsed.data);
        }
        if (validParks.length > 0) {
          callbacks.onParksSnapshot(validParks);
        }
        return;
      }

      if (snapshot.metadata?.fromCache) {
        return;
      }
      if (!parksSeedAttempted) {
        parksSeedAttempted = true;
        const seedParks = loadSeedCatalog();
        const batch = writeBatch(db);
        for (const park of seedParks) {
          batch.set(doc(db, 'parks', park.id), stripUndefinedRecord(park));
        }
        void batch.commit().catch((err: unknown) => {
          if (disposed) return;
          parksSeedAttempted = false;
          callbacks.onError?.(formatFirestoreError(err, 'Failed to seed parks catalog.'));
        });
      }
    },
    (err) => {
      if (disposed) return;
      callbacks.onError?.(formatFirestoreError(err, 'Failed to sync parks catalog.'));
    }
  );

  // 2. Shared household settings doc (/households/{householdId})
  const householdRef = doc(db, 'households', householdId);
  const unsubHousehold = onSnapshot(
    householdRef,
    (snapshot) => {
      if (disposed) return;
      if (!snapshot.exists()) {
        if (snapshot.metadata?.fromCache) {
          return;
        }
        if (!householdInitAttempted) {
          householdInitAttempted = true;
          const initialDoc = { ...DEFAULT_HOUSEHOLD_SETTINGS, id: householdId };
          void setDoc(householdRef, stripUndefinedRecord(initialDoc)).catch((err: unknown) => {
            handleFatalListenerError(err, 'Failed to initialize household settings.');
          });
        }
        return;
      }

      const parsed = HouseholdSettingsDocSchema.safeParse({ id: snapshot.id, ...snapshot.data() });
      if (parsed.success) {
        latestSettingsDoc = parsed.data;
        settingsReady = true;
        emitCombinedHousehold();
        checkReady();
      } else {
        callbacks.onError?.('Failed to parse synced household data.');
        failReady('Failed to parse synced household data.');
      }
    },
    (err) => handleFatalListenerError(err, 'Failed to sync household settings.')
  );

  // 3. Separated per-member docs (/households/{householdId}/members/{memberUid})
  const membersCol = collection(db, 'households', householdId, 'members');
  const unsubMembers = onSnapshot(
    membersCol,
    (snapshot) => {
      if (disposed) return;
      const validMembers: MemberRecord[] = [];
      for (const d of snapshot.docs) {
        const parsed = MemberRecordSchema.safeParse({ uid: d.id, ...d.data() });
        if (parsed.success) {
          validMembers.push(parsed.data);
        } else {
          callbacks.onError?.('Failed to parse synced member profile.');
        }
      }
      validMembers.sort(
        (a, b) => a.displayName.localeCompare(b.displayName) || a.uid.localeCompare(b.uid)
      );
      knownMemberUids = new Set(validMembers.map((m) => m.uid));
      latestMembers = validMembers;

      const rawSelfExists = snapshot.docs.some((d) => d.id === firebaseUser.uid);
      if (knownMemberUids.has(firebaseUser.uid)) {
        memberReady = true;
      } else if (rawSelfExists) {
        memberReady = false;
        const msg = 'Failed to parse synced member profile. Refusing to overwrite existing credits.';
        callbacks.onError?.(msg);
        failReady(msg);
      } else if (!snapshot.metadata?.fromCache && !memberInitAttempted) {
        memberInitAttempted = true;
        const memberRef = doc(db, 'households', householdId, 'members', firebaseUser.uid);
        const initialMember: MemberRecord = {
          uid: firebaseUser.uid,
          displayName: deriveInitialDisplayName(firebaseUser),
          email: firebaseUser.email ?? '',
          credits: {},
        };
        void setDoc(memberRef, stripUndefinedRecord(initialMember)).catch((err: unknown) => {
          handleFatalListenerError(err, 'Failed to initialize member profile.');
        });
      }

      emitCombinedHousehold();
      checkReady();
    },
    (err) => handleFatalListenerError(err, 'Failed to sync household members.')
  );

  // 4. Household trips query
  const tripsQ = query(collection(db, 'trips'), where('household_id', '==', householdId));
  const unsubTrips = onSnapshot(
    tripsQ,
    (snapshot) => {
      if (disposed) return;
      const validTrips: Trip[] = [];
      for (const d of snapshot.docs) {
        const parsed = TripSchema.safeParse({ id: d.id, ...d.data() });
        if (parsed.success) validTrips.push(parsed.data);
      }
      callbacks.onTripsSnapshot(validTrips);
    },
    (err) => {
      if (disposed) return;
      callbacks.onError?.(formatFirestoreError(err, 'Failed to sync trips.'));
    }
  );

  const unsubs: Unsubscribe[] = [unsubParks, unsubHousehold, unsubMembers, unsubTrips];

  return {
    awaitReady: () => readyPromise,
    hasMember: (uid: string) => knownMemberUids.has(uid),
    dispose: () => {
      if (disposed) return;
      disposed = true;
      for (const unsub of unsubs) unsub();
      if (!readyResolved) {
        failReady('Signed out before cloud sync finished.', true);
      }
    },
  };
}
