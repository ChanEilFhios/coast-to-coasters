import type {
  AuthUser,
  CreditLogInput,
  CreditMetaUpdateInput,
  CreditRemoveInput,
  Household,
  HouseholdSettingsPatch,
  Park,
  Trip,
} from '../domain/types';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface DataTransportCallbacks {
  onAuthChange: (user: AuthUser | null) => void;
  onParksSnapshot: (parks: Park[]) => void;
  onHouseholdSnapshot: (household: Household) => void;
  onTripsSnapshot: (trips: Trip[]) => void;
  onError?: (message: string) => void;
}

export interface DataTransport {
  readonly mode: 'firestore' | 'local';
  subscribe(callbacks: DataTransportCallbacks): () => void;
  logCredit(input: CreditLogInput): Promise<void>;
  removeCreditRide(input: CreditRemoveInput): Promise<void>;
  updateCreditMeta(input: CreditMetaUpdateInput): Promise<void>;
  updateHouseholdSettings(partial: HouseholdSettingsPatch): Promise<void>;
  saveTrip(trip: Trip): Promise<Trip>;
  deleteTrip(tripId: string): Promise<void>;
  signInWithGoogle(): Promise<AuthUser | null>;
  signOut(): Promise<void>;
}
