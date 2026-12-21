import { create } from 'zustand';
import { loadSeedCatalog } from '../../domain/seedCatalog';
import { SIGNED_OUT_HOUSEHOLD } from '../../domain/schemas';
import type { AuthUser, Household, Park, Trip } from '../../domain/types';

export interface CatalogSyncState {
  readonly parks: Park[];
  readonly parksById: Record<string, Park>;
  readonly isHydrated: boolean;
}

export interface HouseholdSyncState {
  readonly authUser: AuthUser | null;
  readonly isAuthReady: boolean;
  readonly isCloudReady: boolean;
  readonly transportMode: 'firestore' | 'local';
  readonly household: Household;
}

export interface TripsSyncState {
  readonly trips: Trip[];
  readonly tripsById: Record<string, Trip>;
}

function indexParks(parks: Park[]): Record<string, Park> {
  const byId: Record<string, Park> = {};
  for (const park of parks) byId[park.id] = park;
  return byId;
}

function sortAndIndexTrips(trips: Trip[]): { trips: Trip[]; tripsById: Record<string, Trip> } {
  const sorted = [...trips].sort((a, b) => a.start_date.localeCompare(b.start_date));
  const byId: Record<string, Trip> = {};
  for (const trip of sorted) byId[trip.id] = trip;
  return { trips: sorted, tripsById: byId };
}

const seedParks = loadSeedCatalog();
const initialTrips = sortAndIndexTrips([]);

const catalogStore = create<CatalogSyncState>(() => ({
  parks: seedParks,
  parksById: indexParks(seedParks),
  isHydrated: true,
}));

const householdStore = create<HouseholdSyncState>(() => ({
  authUser: null,
  isAuthReady: false,
  isCloudReady: false,
  transportMode: 'local',
  household: SIGNED_OUT_HOUSEHOLD,
}));

const tripsStore = create<TripsSyncState>(() => initialTrips);

export function useCatalogStore<T>(selector: (state: CatalogSyncState) => T): T {
  return catalogStore(selector);
}

export function useHouseholdStore<T>(selector: (state: HouseholdSyncState) => T): T {
  return householdStore(selector);
}

export function useTripsStore<T>(selector: (state: TripsSyncState) => T): T {
  return tripsStore(selector);
}

export function getCatalogSnapshot(): CatalogSyncState {
  return catalogStore.getState();
}

export function getHouseholdSnapshot(): HouseholdSyncState {
  return householdStore.getState();
}

export function getTripsSnapshot(): TripsSyncState {
  return tripsStore.getState();
}

export const syncInternal = {
  replaceParks(parks: Park[]): void {
    const resolved = parks.length > 0 ? parks : loadSeedCatalog();
    catalogStore.setState({
      parks: resolved,
      parksById: indexParks(resolved),
      isHydrated: true,
    });
  },

  replaceAuth(authUser: AuthUser | null): void {
    householdStore.setState({ authUser, isAuthReady: true });
  },

  setCloudReady(isCloudReady: boolean): void {
    householdStore.setState({ isCloudReady });
  },

  setTransportMode(transportMode: 'firestore' | 'local'): void {
    householdStore.setState({ transportMode });
  },

  replaceHousehold(household: Household): void {
    householdStore.setState({ household });
  },

  replaceTrips(trips: Trip[]): void {
    tripsStore.setState(sortAndIndexTrips(trips));
  },

  resetSyncStores(): void {
    const fallbackParks = loadSeedCatalog();
    catalogStore.setState({
      parks: fallbackParks,
      parksById: indexParks(fallbackParks),
      isHydrated: true,
    });
    householdStore.setState({
      authUser: null,
      isAuthReady: false,
      isCloudReady: false,
      transportMode: 'local',
      household: SIGNED_OUT_HOUSEHOLD,
    });
    tripsStore.setState(sortAndIndexTrips([]));
  },
};
