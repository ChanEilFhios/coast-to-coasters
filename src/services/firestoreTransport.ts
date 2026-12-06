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
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import { loadSeedCatalog } from '../domain/seedCatalog';
import { DEFAULT_HOUSEHOLD, HouseholdSchema, ParkSchema, TripSchema } from '../domain/schemas';
import type {
  CreditLogInput,
  CreditMetaUpdateInput,
  CreditRemoveInput,
  HouseholdSettingsPatch,
  Park,
  Trip,
} from '../domain/types';
import { stripUndefinedRecord, type DataTransport, type DataTransportCallbacks } from './dataTransport';
import { getOrInitFirebase } from './firebaseApp';
import {
  clearStoredGeminiKey,
  createLocalStorageTransport,
  writeStoredGeminiKey,
} from './localStorageTransport';

function requestDurableStorage(): void {
  if (typeof navigator !== 'undefined' && typeof navigator.storage?.persist === 'function') {
    void navigator.storage.persist().catch(() => false);
  }
}

export function createFirestoreTransport(): DataTransport {
  const localFallback = createLocalStorageTransport();
  const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? '',
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? '',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '',
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? '',
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID ?? '',
  };

  const isConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
  const householdId = import.meta.env.VITE_HOUSEHOLD_ID ?? DEFAULT_HOUSEHOLD.id;

  let auth: Auth | null = null;
  let db: Firestore | null = null;

  if (isConfigured) {
    const handles = getOrInitFirebase(firebaseConfig);
    auth = handles.auth;
    db = handles.db;
  }

  function hasLiveSession(): boolean {
    return Boolean(isConfigured && auth?.currentUser && db);
  }

  return {
    mode: isConfigured ? 'firestore' : 'local',

    subscribe(callbacks: DataTransportCallbacks) {
      requestDurableStorage();

      if (!isConfigured || !auth || !db) {
        return localFallback.subscribe(callbacks);
      }

      const activeDb = db;
      let localUnsub: (() => void) | null = null;
      let firestoreUnsubs: Unsubscribe[] = [];

      const detachFirestore = () => {
        for (const unsub of firestoreUnsubs) unsub();
        firestoreUnsubs = [];
      };

      const attachLocal = () => {
        if (localUnsub) return;
        localUnsub = localFallback.subscribe({
          ...callbacks,
          onAuthChange: () => {
            // Preserve signed-out Firebase AuthUser (null) when Firebase is configured
          },
        });
      };

      const detachLocal = () => {
        localUnsub?.();
        localUnsub = null;
      };

      // Instant seed & cached paint before auth listener settles
      callbacks.onParksSnapshot(loadSeedCatalog());

      const unsubAuth = onAuthStateChanged(auth, (firebaseUser) => {
        if (!firebaseUser) {
          detachFirestore();
          callbacks.onAuthChange(null);
          attachLocal();
          return;
        }

        detachLocal();
        detachFirestore();
        callbacks.onAuthChange({
          uid: firebaseUser.uid,
          displayName: firebaseUser.displayName ?? 'Rider',
          email: firebaseUser.email ?? '',
        });

        const householdRef = doc(activeDb, 'households', householdId);
        let householdInitAttempted = false;
        const unsubHousehold = onSnapshot(
          householdRef,
          (snapshot) => {
            if (!snapshot.exists()) {
              if (snapshot.metadata?.fromCache) {
                return;
              }
              if (!householdInitAttempted) {
                householdInitAttempted = true;
                void setDoc(householdRef, DEFAULT_HOUSEHOLD, { merge: true }).catch(
                  (err: unknown) => {
                    callbacks.onError?.(
                      err instanceof Error
                        ? err.message
                        : 'Failed to initialize household document.'
                    );
                  }
                );
              }
              return;
            }
            const parsed = HouseholdSchema.safeParse({ id: snapshot.id, ...snapshot.data() });
            if (parsed.success) {
              callbacks.onHouseholdSnapshot(parsed.data);
            } else {
              callbacks.onError?.('Failed to parse synced household data.');
            }
          },
          (err) => callbacks.onError?.(err.message)
        );

        const unsubParks = onSnapshot(
          collection(activeDb, 'parks'),
          (snapshot) => {
            if (snapshot.empty) return;
            const validParks: Park[] = [];
            for (const d of snapshot.docs) {
              const parsed = ParkSchema.safeParse({ id: d.id, ...d.data() });
              if (parsed.success) validParks.push(parsed.data);
            }
            if (validParks.length > 0) callbacks.onParksSnapshot(validParks);
          },
          (err) => callbacks.onError?.(err.message)
        );

        const tripsQ = query(
          collection(activeDb, 'trips'),
          where('household_id', '==', householdId)
        );
        const unsubTrips = onSnapshot(
          tripsQ,
          (snapshot) => {
            const validTrips: Trip[] = [];
            for (const d of snapshot.docs) {
              const parsed = TripSchema.safeParse({ id: d.id, ...d.data() });
              if (parsed.success) validTrips.push(parsed.data);
            }
            callbacks.onTripsSnapshot(validTrips);
          },
          (err) => callbacks.onError?.(err.message)
        );

        firestoreUnsubs = [unsubHousehold, unsubParks, unsubTrips];
      });

      return () => {
        unsubAuth();
        detachLocal();
        detachFirestore();
      };
    },

    async logCredit(input: CreditLogInput) {
      if (!hasLiveSession() || !db) return localFallback.logCredit(input);
      const householdRef = doc(db, 'households', householdId);
      const creditsPatch: Record<string, Record<string, Record<string, unknown>>> = {};
      const rideEntry = { date: input.date, time_of_day: input.timeOfDay };

      for (const uid of input.memberUids) {
        const entryPatch: Record<string, unknown> = { rides: arrayUnion(rideEntry) };
        if (typeof input.neverAgain === 'boolean') entryPatch.never_again = input.neverAgain;
        if (typeof input.notes === 'string') entryPatch.notes = input.notes;
        creditsPatch[uid] = { [input.coasterId]: entryPatch };
      }
      await setDoc(householdRef, { credits: creditsPatch }, { merge: true });
    },

    async removeCreditRide(input: CreditRemoveInput) {
      if (!hasLiveSession() || !db) return localFallback.removeCreditRide(input);
      const rideEntry = { date: input.date, time_of_day: input.timeOfDay };
      await setDoc(
        doc(db, 'households', householdId),
        { credits: { [input.memberUid]: { [input.coasterId]: { rides: arrayRemove(rideEntry) } } } },
        { merge: true }
      );
    },

    async updateCreditMeta(input: CreditMetaUpdateInput) {
      if (!hasLiveSession() || !db) return localFallback.updateCreditMeta(input);
      const householdRef = doc(db, 'households', householdId);
      const entryPatch: Record<string, unknown> = {};
      if (typeof input.neverAgain === 'boolean') entryPatch.never_again = input.neverAgain;
      if (typeof input.notes === 'string') entryPatch.notes = input.notes;
      if (Object.keys(entryPatch).length > 0) {
        await setDoc(
          householdRef,
          { credits: { [input.memberUid]: { [input.coasterId]: entryPatch } } },
          { merge: true }
        );
      }
    },

    async updateHouseholdSettings(partial: HouseholdSettingsPatch) {
      if (!hasLiveSession() || !db) return localFallback.updateHouseholdSettings(partial);
      if (typeof partial.gemini_api_key === 'string') {
        writeStoredGeminiKey(partial.gemini_api_key);
      }
      const cleaned = stripUndefinedRecord(partial);
      if (Object.keys(cleaned).length > 0) {
        await setDoc(doc(db, 'households', householdId), cleaned, { merge: true });
      }
    },

    async saveTrip(trip: Trip) {
      if (!hasLiveSession() || !db) return localFallback.saveTrip(trip);
      const normalized: Trip = {
        ...trip,
        household_id: trip.household_id || householdId,
      };
      await setDoc(doc(db, 'trips', normalized.id), stripUndefinedRecord(normalized));
      return normalized;
    },

    async deleteTrip(tripId: string) {
      if (!hasLiveSession() || !db) return localFallback.deleteTrip(tripId);
      await deleteDoc(doc(db, 'trips', tripId));
    },

    async signInWithGoogle() {
      if (!isConfigured || !auth) return localFallback.signInWithGoogle();
      const result = await signInWithPopup(auth, new GoogleAuthProvider());
      return {
        uid: result.user.uid,
        displayName: result.user.displayName ?? 'Rider',
        email: result.user.email ?? '',
      };
    },

    async signOut() {
      clearStoredGeminiKey();
      if (!isConfigured || !auth) return localFallback.signOut();
      await firebaseSignOut(auth);
    },
  };
}
