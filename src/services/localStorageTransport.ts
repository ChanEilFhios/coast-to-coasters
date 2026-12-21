import { z } from 'zod';
import { loadSeedCatalog } from '../domain/seedCatalog';
import { DEFAULT_HOUSEHOLD, HouseholdSchema, TripSchema } from '../domain/schemas';
import type {
  AuthUser,
  CreditLogInput,
  CreditMetaUpdateInput,
  CreditRemoveInput,
  Household,
  HouseholdSettingsPatch,
  MemberDisplayNameInput,
  Trip,
} from '../domain/types';
import { applyDefinedPatch, type DataTransport, type DataTransportCallbacks, type StorageLike } from './dataTransport';

const LOCAL_HOUSEHOLD_KEY = 'c2c_household_doc';
const LOCAL_TRIPS_KEY = 'c2c_trips_list';
const GEMINI_KEY_STORAGE_KEY = 'c2c_gemini_api_key';

export function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

function safeGetItem(storage: StorageLike, key: string): string | null {
  try { return storage.getItem(key); } catch { return null; }
}

function safeSetItem(storage: StorageLike, key: string, value: string): void {
  try { storage.setItem(key, value); } catch { /* Ignore SecurityError / QuotaExceededError. */ }
}

function safeRemoveItem(storage: StorageLike, key: string): void {
  try { storage.removeItem(key); } catch { /* Ignore storage access errors. */ }
}

function resolveDefaultStorage(): StorageLike {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch { /* Accessing window.localStorage can throw SecurityError. */ }
  return createMemoryStorage();
}

function writeStoredGeminiKey(apiKey: string, customStorage?: StorageLike): void {
  const storage = customStorage ?? resolveDefaultStorage();
  if (apiKey) safeSetItem(storage, GEMINI_KEY_STORAGE_KEY, apiKey);
  else safeRemoveItem(storage, GEMINI_KEY_STORAGE_KEY);
}

export function clearStoredGeminiKey(customStorage?: StorageLike): void {
  const storage = customStorage ?? resolveDefaultStorage();
  safeRemoveItem(storage, GEMINI_KEY_STORAGE_KEY);
}

function hydrateHousehold(storage: StorageLike): Household {
  const savedKey = safeGetItem(storage, GEMINI_KEY_STORAGE_KEY) ?? '';
  try {
    const raw = safeGetItem(storage, LOCAL_HOUSEHOLD_KEY);
    if (!raw) {
      return { ...DEFAULT_HOUSEHOLD, gemini_api_key: savedKey };
    }
    const parsed = HouseholdSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      return { ...DEFAULT_HOUSEHOLD, gemini_api_key: savedKey };
    }
    return {
      ...parsed.data,
      gemini_api_key: savedKey || parsed.data.gemini_api_key,
    };
  } catch {
    return { ...DEFAULT_HOUSEHOLD, gemini_api_key: savedKey };
  }
}

function hydrateTrips(storage: StorageLike): Trip[] {
  try {
    const raw = safeGetItem(storage, LOCAL_TRIPS_KEY);
    if (!raw) return [];
    const parsed = z.array(TripSchema).safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

function persistHousehold(storage: StorageLike, household: Household): void {
  safeSetItem(
    storage,
    LOCAL_HOUSEHOLD_KEY,
    JSON.stringify({ ...household, gemini_api_key: '' })
  );
  writeStoredGeminiKey(household.gemini_api_key, storage);
}

function buildLocalUser(household: Household): AuthUser {
  return {
    uid: household.members[0]?.uid ?? 'usr_01hk000001',
    displayName: household.members[0]?.displayName ?? 'Brendan',
  };
}

export function createLocalStorageTransport(customStorage?: StorageLike): DataTransport {
  const storage = customStorage ?? resolveDefaultStorage();
  const subscribers = new Set<DataTransportCallbacks>();
  let currentHousehold = hydrateHousehold(storage);
  let currentTrips = hydrateTrips(storage);
  const seedParks = loadSeedCatalog();

  function notifyHousehold(next: Household, persist = true): void {
    const prevMember = currentHousehold.members[0];
    const nextMember = next.members[0];
    const memberChanged =
      prevMember?.uid !== nextMember?.uid ||
      prevMember?.displayName !== nextMember?.displayName;

    currentHousehold = next;
    if (persist) {
      persistHousehold(storage, next);
    }
    const localUser = buildLocalUser(next);
    for (const sub of subscribers) {
      if (memberChanged) sub.onAuthChange(localUser);
      sub.onHouseholdSnapshot(next);
    }
  }

  function notifyTrips(next: Trip[], persist = true): void {
    currentTrips = next;
    if (persist) {
      safeSetItem(storage, LOCAL_TRIPS_KEY, JSON.stringify(next));
    }
    for (const sub of subscribers) sub.onTripsSnapshot(next);
  }

  let storageListenerAttached = false;
  const handleStorageEvent = (event: StorageEvent) => {
    if (event.key === null || event.key === LOCAL_HOUSEHOLD_KEY || event.key === GEMINI_KEY_STORAGE_KEY) {
      notifyHousehold(hydrateHousehold(storage), false);
    }
    if (event.key === null || event.key === LOCAL_TRIPS_KEY) {
      notifyTrips(hydrateTrips(storage), false);
    }
  };

  function syncStorageListener(): void {
    if (customStorage || typeof window === 'undefined') return;
    if (subscribers.size > 0 && !storageListenerAttached) {
      window.addEventListener('storage', handleStorageEvent);
      storageListenerAttached = true;
    } else if (subscribers.size === 0 && storageListenerAttached) {
      window.removeEventListener('storage', handleStorageEvent);
      storageListenerAttached = false;
    }
  }

  return {
    mode: 'local',

    subscribe(callbacks) {
      if (subscribers.size === 0) {
        currentHousehold = hydrateHousehold(storage);
        currentTrips = hydrateTrips(storage);
      }
      subscribers.add(callbacks);
      syncStorageListener();
      callbacks.onAuthChange(buildLocalUser(currentHousehold));
      callbacks.onCloudReadyChange?.(true);
      callbacks.onParksSnapshot(seedParks);
      callbacks.onHouseholdSnapshot(currentHousehold);
      callbacks.onTripsSnapshot(currentTrips);
      return () => {
        subscribers.delete(callbacks);
        syncStorageListener();
      };
    },

    async logCredit(input: CreditLogInput) {
      const nextCredits = structuredClone(currentHousehold.credits);
      const rideEntry = { date: input.date, time_of_day: input.timeOfDay };

      for (const uid of input.memberUids) {
        const memberMap = nextCredits[uid] ?? {};
        const existing = memberMap[input.coasterId] ?? {
          never_again: false,
          notes: '',
          rides: [],
        };
        const alreadyExists = existing.rides.some(
          (r) => r.date === rideEntry.date && r.time_of_day === rideEntry.time_of_day
        );
        memberMap[input.coasterId] = {
          never_again:
            typeof input.neverAgain === 'boolean' ? input.neverAgain : existing.never_again,
          notes: typeof input.notes === 'string' ? input.notes : existing.notes,
          rides: alreadyExists ? existing.rides : [...existing.rides, rideEntry],
        };
        nextCredits[uid] = memberMap;
      }

      notifyHousehold({ ...currentHousehold, credits: nextCredits });
    },

    async removeCreditRide(input: CreditRemoveInput) {
      const nextCredits = structuredClone(currentHousehold.credits);
      const memberMap = nextCredits[input.memberUid];
      const existing = memberMap?.[input.coasterId];
      if (!memberMap || !existing) return;

      memberMap[input.coasterId] = {
        ...existing,
        rides: existing.rides.filter(
          (r) => !(r.date === input.date && r.time_of_day === input.timeOfDay)
        ),
      };
      notifyHousehold({ ...currentHousehold, credits: nextCredits });
    },

    async updateCreditMeta(input: CreditMetaUpdateInput) {
      const nextCredits = structuredClone(currentHousehold.credits);
      const memberMap = nextCredits[input.memberUid] ?? {};
      const existing = memberMap[input.coasterId] ?? {
        never_again: false,
        notes: '',
        rides: [],
      };
      memberMap[input.coasterId] = {
        ...existing,
        never_again:
          typeof input.neverAgain === 'boolean' ? input.neverAgain : existing.never_again,
        notes: typeof input.notes === 'string' ? input.notes : existing.notes,
      };
      nextCredits[input.memberUid] = memberMap;

      notifyHousehold({ ...currentHousehold, credits: nextCredits });
    },

    async updateHouseholdSettings(partial: HouseholdSettingsPatch) {
      const mergedPreferences = partial.preferences
        ? applyDefinedPatch(currentHousehold.preferences, partial.preferences)
        : currentHousehold.preferences;
      const { preferences: _ignoredPreferences, ...topLevelPatch } = partial;
      const merged: Household = {
        ...applyDefinedPatch(currentHousehold, topLevelPatch),
        preferences: mergedPreferences,
      };
      notifyHousehold(merged);
    },

    async updateMemberDisplayName(input: MemberDisplayNameInput) {
      const trimmed = input.displayName.trim();
      if (!trimmed) return;
      const exists = currentHousehold.members.some((m) => m.uid === input.memberUid);
      if (!exists) return;
      const nextMembers = currentHousehold.members.map((m) =>
        m.uid === input.memberUid ? { ...m, displayName: trimmed } : m
      );
      notifyHousehold({ ...currentHousehold, members: nextMembers });
    },

    async saveTrip(trip: Trip) {
      const idx = currentTrips.findIndex((t) => t.id === trip.id);
      const next =
        idx >= 0
          ? currentTrips.map((t, i) => (i === idx ? trip : t))
          : [...currentTrips, trip];
      notifyTrips(next);
      return trip;
    },

    async deleteTrip(tripId: string) {
      notifyTrips(currentTrips.filter((t) => t.id !== tripId));
    },

    async signInWithGoogle() {
      return buildLocalUser(currentHousehold);
    },

    async signOut() {
      clearStoredGeminiKey(storage);
      if (currentHousehold.gemini_api_key) {
        notifyHousehold({ ...currentHousehold, gemini_api_key: '' });
      }
    },
  };
}
