import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type Auth,
} from 'firebase/auth';
import {
  arrayRemove,
  arrayUnion,
  deleteDoc,
  doc,
  setDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { loadSeedCatalog } from '../domain/seedCatalog';
import { DEFAULT_HOUSEHOLD, SIGNED_OUT_HOUSEHOLD } from '../domain/schemas';
import type {
  CreditLogInput,
  CreditMetaUpdateInput,
  CreditRemoveInput,
  HouseholdSettingsPatch,
  MemberDisplayNameInput,
  Trip,
} from '../domain/types';
import { stripUndefinedRecord, type DataTransport, type DataTransportCallbacks } from './dataTransport';
import { getOrInitFirebase } from './firebaseApp';
import { attachFirestoreSession, type FirestoreSessionHandle } from './firestoreBootstrap';
import { clearStoredGeminiKey, createLocalStorageTransport } from './localStorageTransport';

function requestDurableStorage(): void {
  if (typeof navigator !== 'undefined' && typeof navigator.storage?.persist === 'function') {
    void navigator.storage.persist().catch(() => false);
  }
}

export function createFirestoreTransport(): DataTransport {
  let localFallbackInstance: DataTransport | null = null;
  const getLocalFallback = (): DataTransport => {
    if (!localFallbackInstance) {
      localFallbackInstance = createLocalStorageTransport();
    }
    return localFallbackInstance;
  };
  const firebaseConfig = {
    apiKey: (import.meta.env.VITE_FIREBASE_API_KEY ?? '').trim(),
    authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? '').trim(),
    projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '').trim(),
    storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? '').trim(),
    messagingSenderId: (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '').trim(),
    appId: (import.meta.env.VITE_FIREBASE_APP_ID ?? '').trim(),
  };

  const isConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
  const householdId = (import.meta.env.VITE_HOUSEHOLD_ID ?? '').trim() || DEFAULT_HOUSEHOLD.id;

  let auth: Auth | null = null;
  let db: Firestore | null = null;
  let activeSession: FirestoreSessionHandle | null = null;

  if (isConfigured) {
    const handles = getOrInitFirebase(firebaseConfig);
    auth = handles.auth;
    db = handles.db;
  }

  function hasLiveSession(): boolean {
    return Boolean(isConfigured && auth?.currentUser && db);
  }

  async function requireReadySession(): Promise<{ db: Firestore; session: FirestoreSessionHandle }> {
    if (!hasLiveSession() || !db || !activeSession) {
      throw new Error('Sign in with Google to save changes.');
    }
    const session = activeSession;
    await session.awaitReady();
    if (!hasLiveSession() || activeSession !== session) {
      throw new Error('Sign in with Google to save changes.');
    }
    return { db, session };
  }

  function assertMemberExists(session: FirestoreSessionHandle, uid: string): void {
    if (!session.hasMember(uid)) {
      throw new Error('Cannot log rides for an unknown household member.');
    }
  }

  return {
    mode: isConfigured ? 'firestore' : 'local',

    subscribe(callbacks: DataTransportCallbacks) {
      requestDurableStorage();

      if (!isConfigured || !auth || !db) {
        return getLocalFallback().subscribe(callbacks);
      }

      const activeDb = db;
      callbacks.onParksSnapshot(loadSeedCatalog());

      const unsubAuth = onAuthStateChanged(auth, (firebaseUser) => {
        activeSession?.dispose();
        activeSession = null;

        // Always clear prior account's data immediately (including direct account switches).
        callbacks.onCloudReadyChange?.(false);
        callbacks.onHouseholdSnapshot(SIGNED_OUT_HOUSEHOLD);
        callbacks.onTripsSnapshot([]);

        if (!firebaseUser) {
          callbacks.onAuthChange(null);
          callbacks.onParksSnapshot(loadSeedCatalog());
          return;
        }

        callbacks.onAuthChange({
          uid: firebaseUser.uid,
          displayName: firebaseUser.displayName ?? 'Rider',
          email: firebaseUser.email ?? '',
        });
        activeSession = attachFirestoreSession(activeDb, householdId, firebaseUser, callbacks);
      });

      return () => {
        unsubAuth();
        activeSession?.dispose();
        activeSession = null;
      };
    },

    async logCredit(input: CreditLogInput) {
      if (!isConfigured) return getLocalFallback().logCredit(input);
      const { db: activeDb, session } = await requireReadySession();
      for (const uid of input.memberUids) {
        assertMemberExists(session, uid);
      }

      const rideEntry = { date: input.date, time_of_day: input.timeOfDay };
      const entryPatch: Record<string, unknown> = { rides: arrayUnion(rideEntry) };
      if (typeof input.neverAgain === 'boolean') entryPatch.never_again = input.neverAgain;
      if (typeof input.notes === 'string') entryPatch.notes = input.notes;

      const batch = writeBatch(activeDb);
      for (const uid of input.memberUids) {
        const memberRef = doc(activeDb, 'households', householdId, 'members', uid);
        batch.set(memberRef, { credits: { [input.coasterId]: entryPatch } }, { merge: true });
      }
      await batch.commit();
    },

    async removeCreditRide(input: CreditRemoveInput) {
      if (!isConfigured) return getLocalFallback().removeCreditRide(input);
      const { db: activeDb, session } = await requireReadySession();
      assertMemberExists(session, input.memberUid);

      const rideEntry = { date: input.date, time_of_day: input.timeOfDay };
      const memberRef = doc(activeDb, 'households', householdId, 'members', input.memberUid);
      await setDoc(
        memberRef,
        { credits: { [input.coasterId]: { rides: arrayRemove(rideEntry) } } },
        { merge: true }
      );
    },

    async updateCreditMeta(input: CreditMetaUpdateInput) {
      if (!isConfigured) return getLocalFallback().updateCreditMeta(input);
      const { db: activeDb, session } = await requireReadySession();
      assertMemberExists(session, input.memberUid);

      const entryPatch: Record<string, unknown> = {};
      if (typeof input.neverAgain === 'boolean') entryPatch.never_again = input.neverAgain;
      if (typeof input.notes === 'string') entryPatch.notes = input.notes;
      if (Object.keys(entryPatch).length === 0) return;

      const memberRef = doc(activeDb, 'households', householdId, 'members', input.memberUid);
      await setDoc(memberRef, { credits: { [input.coasterId]: entryPatch } }, { merge: true });
    },

    async updateHouseholdSettings(partial: HouseholdSettingsPatch) {
      if (!isConfigured) return getLocalFallback().updateHouseholdSettings(partial);
      const { db: activeDb } = await requireReadySession();

      const cleaned = stripUndefinedRecord(partial);
      if (Object.keys(cleaned).length > 0) {
        await setDoc(doc(activeDb, 'households', householdId), cleaned, { merge: true });
      }
    },

    async updateMemberDisplayName(input: MemberDisplayNameInput) {
      if (!isConfigured) return getLocalFallback().updateMemberDisplayName(input);
      const { db: activeDb, session } = await requireReadySession();
      assertMemberExists(session, input.memberUid);

      const memberRef = doc(activeDb, 'households', householdId, 'members', input.memberUid);
      await setDoc(memberRef, { displayName: input.displayName.trim() }, { merge: true });
    },

    async saveTrip(trip: Trip) {
      if (!isConfigured) return getLocalFallback().saveTrip(trip);
      const { db: activeDb } = await requireReadySession();
      const normalized: Trip = {
        ...trip,
        household_id: householdId,
      };
      await setDoc(doc(activeDb, 'trips', normalized.id), stripUndefinedRecord(normalized));
      return normalized;
    },

    async deleteTrip(tripId: string) {
      if (!isConfigured) return getLocalFallback().deleteTrip(tripId);
      const { db: activeDb } = await requireReadySession();
      await deleteDoc(doc(activeDb, 'trips', tripId));
    },

    async signInWithGoogle() {
      if (!isConfigured || !auth) return getLocalFallback().signInWithGoogle();
      try {
        const result = await signInWithPopup(auth, new GoogleAuthProvider());
        return {
          uid: result.user.uid,
          displayName: result.user.displayName ?? 'Rider',
          email: result.user.email ?? '',
        };
      } catch (err: unknown) {
        const code =
          err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
            ? err.code
            : '';
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
          return null;
        }
        if (code === 'auth/popup-blocked') {
          throw new Error('Sign-in popup was blocked by your browser. Allow popups for this site and try again.');
        }
        throw err;
      }
    },

    async signOut() {
      // Defensive cleanup of any legacy localStorage Gemini key.
      clearStoredGeminiKey();
      if (!isConfigured || !auth) return getLocalFallback().signOut();
      await firebaseSignOut(auth);
    },
  };
}
