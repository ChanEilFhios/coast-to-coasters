import { create } from 'zustand';
import { SAMPLE_TRIP, loadSeedCatalog } from '../../domain/sampleData';
import { DEFAULT_HOUSEHOLD } from '../../domain/schemas';
import type { AuthUser, Household, Park, Trip } from '../../domain/types';

export interface CatalogSyncState {
  readonly parks: Park[];
  readonly parksById: Record<string, Park>;
  readonly isHydrated: boolean;
}

export interface HouseholdSyncState {
  readonly authUser: AuthUser | null;
  readonly isAuthReady: boolean;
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
const initialTrips = sortAndIndexTrips([SAMPLE_TRIP]);

export const useCatalogStore = create<CatalogSyncState>(() => ({
  parks: seedParks,
  parksById: indexParks(seedParks),
  isHydrated: true,
}));

export const useHouseholdStore = create<HouseholdSyncState>(() => ({
  authUser: null,
  isAuthReady: false,
  household: DEFAULT_HOUSEHOLD,
}));

export const useTripsStore = create<TripsSyncState>(() => initialTrips);

export const syncInternal = {
  replaceParks(parks: Park[]): void {
    const resolved = parks.length > 0 ? parks : loadSeedCatalog();
    useCatalogStore.setState({
      parks: resolved,
      parksById: indexParks(resolved),
      isHydrated: true,
    });
  },

  replaceAuth(authUser: AuthUser | null): void {
    useHouseholdStore.setState({ authUser, isAuthReady: true });
  },

  replaceHousehold(household: Household): void {
    useHouseholdStore.setState({ household });
  },

  replaceTrips(trips: Trip[]): void {
    useTripsStore.setState(sortAndIndexTrips(trips));
  },

  resetSyncStores(): void {
    const fallbackParks = loadSeedCatalog();
    useCatalogStore.setState({
      parks: fallbackParks,
      parksById: indexParks(fallbackParks),
      isHydrated: true,
    });
    useHouseholdStore.setState({
      authUser: null,
      isAuthReady: false,
      household: DEFAULT_HOUSEHOLD,
    });
    useTripsStore.setState(sortAndIndexTrips([SAMPLE_TRIP]));
  },
};
