import {
  CreditLogInputSchema,
  CreditMetaUpdateInputSchema,
  TripSchema,
} from '../../domain/schemas';
import type {
  CreditLogInput,
  CreditMetaUpdateInput,
  Household,
  Trip,
} from '../../domain/types';
import { getDataTransport } from '../../services/transportRegistry';
import { syncInternal } from '../sync/syncStores';
import { runCommand, useActionStatusStore } from './actionStatusStore';

export function startDataSync(): () => void {
  const transport = getDataTransport();
  return transport.subscribe({
    onAuthChange: (user) => syncInternal.replaceAuth(user),
    onParksSnapshot: (parks) => syncInternal.replaceParks(parks),
    onHouseholdSnapshot: (household) => syncInternal.replaceHousehold(household),
    onTripsSnapshot: (trips) => syncInternal.replaceTrips(trips),
    onError: (message) => useActionStatusStore.getState().setError(message),
  });
}

export function logCreditCommand(input: CreditLogInput): void {
  const parsed = CreditLogInputSchema.safeParse(input);
  if (!parsed.success) {
    useActionStatusStore
      .getState()
      .setError(parsed.error.issues[0]?.message ?? 'Invalid coaster credit payload.');
    return;
  }

  runCommand(`credit:${parsed.data.coasterId}`, () =>
    getDataTransport().logCredit(parsed.data)
  );
}

export function updateCreditMetaCommand(input: CreditMetaUpdateInput): void {
  const parsed = CreditMetaUpdateInputSchema.safeParse(input);
  if (!parsed.success) {
    useActionStatusStore
      .getState()
      .setError(parsed.error.issues[0]?.message ?? 'Invalid credit note payload.');
    return;
  }

  runCommand(`meta:${parsed.data.coasterId}:${parsed.data.memberUid}`, () =>
    getDataTransport().updateCreditMeta(parsed.data)
  );
}

export function updateHouseholdSettingsCommand(partial: Partial<Household>): void {
  if (!partial || Object.keys(partial).length === 0) {
    useActionStatusStore.getState().setError('No household changes supplied.');
    return;
  }

  runCommand('household:settings', () =>
    getDataTransport().updateHouseholdSettings(partial)
  );
}

export function saveTripCommand(trip: Trip): void {
  const parsed = TripSchema.safeParse(trip);
  if (!parsed.success) {
    useActionStatusStore
      .getState()
      .setError(parsed.error.issues[0]?.message ?? 'Invalid trip document.');
    return;
  }

  runCommand(`trip:save:${parsed.data.id}`, async () => {
    await getDataTransport().saveTrip(parsed.data);
  });
}

export function deleteTripCommand(tripId: string): void {
  if (!tripId.trim()) {
    useActionStatusStore.getState().setError('Trip ID is required to delete.');
    return;
  }

  runCommand(`trip:delete:${tripId}`, () => getDataTransport().deleteTrip(tripId));
}

export function signInWithGoogleCommand(): void {
  runCommand('auth:signin', async () => {
    await getDataTransport().signInWithGoogle();
  });
}

export function signOutCommand(): void {
  runCommand('auth:signout', () => getDataTransport().signOut());
}

export function clearActionErrorCommand(): void {
  useActionStatusStore.getState().clearError();
}
