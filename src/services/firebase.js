import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  arrayUnion,
  collection,
  doc,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { applyParkDiffs, setParks } from '../store/catalogSlice';
import {
  DEFAULT_HOUSEHOLD,
  setAuthUser,
  setHouseholdDoc,
} from '../store/householdSlice';
import { setTrips, upsertTripLocal } from '../store/tripsSlice';
import { resolvePendingApproval } from '../store/uiSlice';
import { auditTrip } from '../utils/planningMath';

const LOCAL_HOUSEHOLD_KEY = 'c2c_household_doc';
const LOCAL_TRIPS_KEY = 'c2c_trips_map';
const GEMINI_KEY_STORAGE_KEY = 'c2c_gemini_api_key';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId
);

let app = null;
let auth = null;
let db = null;
let activeStore = null;

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  });
}

/**
 * Requests durable browser storage so IndexedDB and localStorage are protected from mobile OS eviction.
 */
export async function requestDurableStorage() {
  if (
    typeof navigator !== 'undefined' &&
    navigator.storage &&
    typeof navigator.storage.persist === 'function'
  ) {
    try {
      return await navigator.storage.persist();
    } catch {
      return false;
    }
  }
  return false;
}

function loadLocalHousehold() {
  if (typeof window === 'undefined') return DEFAULT_HOUSEHOLD;
  try {
    const raw = window.localStorage.getItem(LOCAL_HOUSEHOLD_KEY);
    const savedKey = window.localStorage.getItem(GEMINI_KEY_STORAGE_KEY) || '';
    if (!raw) {
      return { ...DEFAULT_HOUSEHOLD, gemini_api_key: savedKey };
    }
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_HOUSEHOLD,
      ...parsed,
      gemini_api_key: parsed.gemini_api_key || savedKey || '',
    };
  } catch {
    return DEFAULT_HOUSEHOLD;
  }
}

function saveLocalHousehold(householdDoc) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(LOCAL_HOUSEHOLD_KEY, JSON.stringify(householdDoc));
  if (householdDoc.gemini_api_key) {
    window.localStorage.setItem(
      GEMINI_KEY_STORAGE_KEY,
      householdDoc.gemini_api_key
    );
  }
}

/**
 * Starts the real-time Firebase-to-Redux sync bridge (or hydrates from local persistence when offline/unconfigured).
 */
export function initFirebaseSyncBridge(storeInstance) {
  activeStore = storeInstance;
  requestDurableStorage();

  const cachedHousehold = loadLocalHousehold();
  storeInstance.dispatch(setHouseholdDoc(cachedHousehold));

  if (typeof window !== 'undefined') {
    try {
      const rawTrips = window.localStorage.getItem(LOCAL_TRIPS_KEY);
      if (rawTrips) {
        const parsedTrips = Object.values(JSON.parse(rawTrips));
        if (parsedTrips.length > 0) {
          storeInstance.dispatch(setTrips(parsedTrips));
        }
      }
    } catch {
      // Keep default sample trip
    }
  }

  if (!isFirebaseConfigured || !db) {
    storeInstance.dispatch(
      setAuthUser({
        uid: DEFAULT_HOUSEHOLD.members[0].uid,
        displayName: DEFAULT_HOUSEHOLD.members[0].displayName,
        isLocalMode: true,
      })
    );
    return () => {};
  }

  const unsubscribes = [];

  // 1. Auth state listener
  const unsubAuth = onAuthStateChanged(auth, (firebaseUser) => {
    if (firebaseUser) {
      storeInstance.dispatch(
        setAuthUser({
          uid: firebaseUser.uid,
          displayName: firebaseUser.displayName || 'Rider',
          email: firebaseUser.email || '',
        })
      );
    } else {
      storeInstance.dispatch(setAuthUser(null));
    }
  });
  unsubscribes.push(unsubAuth);

  // 2. Single-listener household document sync
  const householdId =
    import.meta.env.VITE_HOUSEHOLD_ID || DEFAULT_HOUSEHOLD.id;
  const householdRef = doc(db, 'households', householdId);
  const unsubHousehold = onSnapshot(householdRef, (snapshot) => {
    if (snapshot.exists()) {
      const data = { id: snapshot.id, ...snapshot.data() };
      saveLocalHousehold(data);
      storeInstance.dispatch(setHouseholdDoc(data));
    }
  });
  unsubscribes.push(unsubHousehold);

  // 3. Parks catalog listener (with embedded coasters & granular docChanges)
  let isInitialParksLoad = true;
  const parksCol = collection(db, 'parks');
  const unsubParks = onSnapshot(parksCol, (snapshot) => {
    if (snapshot.empty) return;
    if (isInitialParksLoad) {
      isInitialParksLoad = false;
      const allParks = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      storeInstance.dispatch(setParks(allParks));
    } else {
      const changes = snapshot.docChanges().map((change) => ({
        type: change.type,
        doc: { id: change.doc.id, ...change.doc.data() },
      }));
      storeInstance.dispatch(applyParkDiffs(changes));
    }
  });
  unsubscribes.push(unsubParks);

  // 4. Trips listener for the household
  const tripsQuery = query(
    collection(db, 'trips'),
    where('household_id', '==', householdId)
  );
  const unsubTrips = onSnapshot(tripsQuery, (snapshot) => {
    if (snapshot.empty) return;
    const tripsList = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    storeInstance.dispatch(setTrips(tripsList));
  });
  unsubscribes.push(unsubTrips);

  return () => {
    for (const unsub of unsubscribes) {
      unsub();
    }
  };
}

/**
 * Atomic Document-Native Credit Logging (SPEC.md Section 13.4).
 * Uses Firestore `arrayUnion({ date, time_of_day })` so offline dual-logging by Bob & Wife
 * merges cleanly without conflict or synthetic IDs.
 */
export async function logCoasterRide({
  coasterId,
  memberUids,
  date = new Date().toISOString().slice(0, 10),
  timeOfDay = 'day',
  notes,
  neverAgain,
}) {
  if (!activeStore || !coasterId) return;
  const state = activeStore.getState();
  const household = state.household.household || DEFAULT_HOUSEHOLD;
  const targetUids =
    Array.isArray(memberUids) && memberUids.length > 0
      ? memberUids
      : [household.members[0]?.uid || 'usr_01hk000001'];

  const rideEntry = { date, time_of_day: timeOfDay };

  if (isFirebaseConfigured && db) {
    const householdRef = doc(db, 'households', household.id);
    const updatePayload = {};

    for (const uid of targetUids) {
      updatePayload[`credits.${uid}.${coasterId}.rides`] =
        arrayUnion(rideEntry);
      if (typeof neverAgain === 'boolean') {
        updatePayload[`credits.${uid}.${coasterId}.never_again`] = neverAgain;
      }
      if (typeof notes === 'string') {
        updatePayload[`credits.${uid}.${coasterId}.notes`] = notes;
      }
    }

    await updateDoc(householdRef, updatePayload);
    return;
  }

  // Local persistence fallback when Firebase is unconfigured
  const nextCredits = structuredClone(household.credits || {});
  for (const uid of targetUids) {
    if (!nextCredits[uid]) nextCredits[uid] = {};
    const existing = nextCredits[uid][coasterId] || {
      never_again: false,
      notes: '',
      rides: [],
    };
    const alreadyExists = existing.rides.some(
      (r) => r.date === rideEntry.date && r.time_of_day === rideEntry.time_of_day
    );
    const nextRides = alreadyExists
      ? existing.rides
      : [...existing.rides, rideEntry];

    nextCredits[uid][coasterId] = {
      never_again:
        typeof neverAgain === 'boolean' ? neverAgain : existing.never_again,
      notes: typeof notes === 'string' ? notes : existing.notes,
      rides: nextRides,
    };
  }

  const updatedHousehold = { ...household, credits: nextCredits };
  saveLocalHousehold(updatedHousehold);
  activeStore.dispatch(setHouseholdDoc(updatedHousehold));
}

/**
 * Updates coaster credit metadata (e.g., `never_again` toggle or personal ride notes) without adding a ride timestamp.
 */
export async function updateCoasterCreditMeta({
  coasterId,
  memberUid,
  neverAgain,
  notes,
}) {
  if (!activeStore || !coasterId || !memberUid) return;
  const state = activeStore.getState();
  const household = state.household.household || DEFAULT_HOUSEHOLD;

  if (isFirebaseConfigured && db) {
    const householdRef = doc(db, 'households', household.id);
    const updatePayload = {};
    if (typeof neverAgain === 'boolean') {
      updatePayload[`credits.${memberUid}.${coasterId}.never_again`] =
        neverAgain;
    }
    if (typeof notes === 'string') {
      updatePayload[`credits.${memberUid}.${coasterId}.notes`] = notes;
    }
    await updateDoc(householdRef, updatePayload);
    return;
  }

  const nextCredits = structuredClone(household.credits || {});
  if (!nextCredits[memberUid]) nextCredits[memberUid] = {};
  const existing = nextCredits[memberUid][coasterId] || {
    never_again: false,
    notes: '',
    rides: [],
  };
  nextCredits[memberUid][coasterId] = {
    ...existing,
    never_again:
      typeof neverAgain === 'boolean' ? neverAgain : existing.never_again,
    notes: typeof notes === 'string' ? notes : existing.notes,
  };

  const updatedHousehold = { ...household, credits: nextCredits };
  saveLocalHousehold(updatedHousehold);
  activeStore.dispatch(setHouseholdDoc(updatedHousehold));
}

/**
 * Updates household profile, home_base, active_season_passes, preferences, or gemini_api_key.
 */
export async function updateHouseholdSettings(partialHousehold) {
  if (!activeStore || !partialHousehold) return;
  const state = activeStore.getState();
  const current = state.household.household || DEFAULT_HOUSEHOLD;

  const merged = {
    ...current,
    ...partialHousehold,
    preferences: {
      ...current.preferences,
      ...(partialHousehold.preferences || {}),
    },
  };

  saveLocalHousehold(merged);

  if (isFirebaseConfigured && db) {
    const householdRef = doc(db, 'households', merged.id);
    await setDoc(householdRef, merged, { merge: true });
  } else {
    activeStore.dispatch(setHouseholdDoc(merged));
  }
}

/**
 * Saves a TripTik document and automatically runs the deterministic JS Constraint Auditor (SPEC.md Section 15).
 */
export async function saveTripDocument(tripDoc) {
  if (!activeStore || !tripDoc) {
    return { trip: null, audit: { isValid: false, warnings: [] } };
  }

  const state = activeStore.getState();
  const household = state.household.household || DEFAULT_HOUSEHOLD;
  const parksById = state.catalog.parksById || {};

  const normalizedTrip = {
    ...tripDoc,
    id: tripDoc.id || `trp_${Date.now()}`,
    household_id: tripDoc.household_id || household.id,
    status: tripDoc.status || 'planning',
  };

  const audit = auditTrip(normalizedTrip, household, parksById);

  if (isFirebaseConfigured && db) {
    const tripRef = doc(db, 'trips', normalizedTrip.id);
    await setDoc(tripRef, normalizedTrip, { merge: true });
  } else {
    activeStore.dispatch(upsertTripLocal(normalizedTrip));
    if (typeof window !== 'undefined') {
      const nextTrips = {
        ...state.trips.tripsById,
        [normalizedTrip.id]: normalizedTrip,
      };
      window.localStorage.setItem(LOCAL_TRIPS_KEY, JSON.stringify(nextTrips));
    }
  }

  return { trip: normalizedTrip, audit };
}

/**
 * Applies a user-approved catalog patch or bulk credit backfill from `uiSlice.pendingApprovals`.
 */
export async function applyApprovedPatch(patch) {
  if (!activeStore || !patch) return;
  const state = activeStore.getState();

  if (patch.patch_type === 'bulk_credit_backfill') {
    const entries = Array.isArray(patch.credits) ? patch.credits : [];
    for (const item of entries) {
      await logCoasterRide({
        coasterId: item.coaster_id,
        memberUids: item.member_uids,
        date: item.date || '2025-01-01',
        timeOfDay: item.time_of_day || 'day',
        notes: item.notes,
      });
    }
  } else if (patch.park_id) {
    const existingPark = state.catalog.parksById[patch.park_id];
    if (existingPark) {
      let updatedCoasters = [...(existingPark.coasters || [])];
      if (patch.coaster_id) {
        const idx = updatedCoasters.findIndex((c) => c.id === patch.coaster_id);
        if (idx >= 0) {
          updatedCoasters[idx] = {
            ...updatedCoasters[idx],
            ...(patch.coaster_updates || {}),
          };
        } else if (patch.coaster_updates) {
          updatedCoasters.push({
            id: patch.coaster_id,
            ...patch.coaster_updates,
          });
        }
      }

      const updatedPark = {
        ...existingPark,
        ...(patch.park_updates || {}),
        freshness: {
          last_verified_at: new Date().toISOString().slice(0, 10),
          verification_source:
            patch.source_url ||
            existingPark.freshness?.verification_source ||
            'https://rcdb.com/',
          status_notes: patch.summary || 'Updated via approved AI catalog patch',
        },
        coasters: updatedCoasters,
      };

      if (isFirebaseConfigured && db) {
        await setDoc(doc(db, 'parks', updatedPark.id), updatedPark, {
          merge: true,
        });
      } else {
        activeStore.dispatch(
          applyParkDiffs([{ type: 'modified', doc: updatedPark }])
        );
      }
    }
  }

  activeStore.dispatch(resolvePendingApproval(patch.id));
}

export async function signInWithGoogle() {
  if (!isFirebaseConfigured || !auth) return null;
  const provider = new GoogleAuthProvider();
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutHouseholdUser() {
  if (!isFirebaseConfigured || !auth) return;
  await signOut(auth);
}

