import type {
  AuthUser,
  CreditLogInput,
  CreditMetaUpdateInput,
  CreditRemoveInput,
  Household,
  HouseholdSettingsPatch,
  MemberDisplayNameInput,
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
  onCloudReadyChange?: (ready: boolean) => void;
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
  updateMemberDisplayName(input: MemberDisplayNameInput): Promise<void>;
  saveTrip(trip: Trip): Promise<Trip>;
  deleteTrip(tripId: string): Promise<void>;
  signInWithGoogle(): Promise<AuthUser | null>;
  signOut(): Promise<void>;
}

function stripUndefinedDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.filter((item) => item !== undefined).map(stripUndefinedDeep);
  }
  if (value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) out[k] = stripUndefinedDeep(v);
    }
    return out;
  }
  return value;
}

export function stripUndefinedRecord<T extends object>(record: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(record)) {
    if (v !== undefined) out[k] = stripUndefinedDeep(v);
  }
  return out;
}

export function applyDefinedPatch<T extends object>(base: T, patch: Partial<T>): T {
  const next = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined && Object.prototype.hasOwnProperty.call(base, key)) {
      Reflect.set(next, key, value);
    }
  }
  return next;
}
