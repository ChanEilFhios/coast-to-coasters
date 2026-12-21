import {
  CreditLogInputSchema,
  CreditMetaUpdateInputSchema,
  CreditRemoveInputSchema,
  HouseholdSettingsPatchSchema,
  MemberDisplayNameInputSchema,
  RideDateToggleInputSchema,
  TripSchema,
} from '../../domain/schemas';
import type {
  CreditLogInput,
  CreditMetaUpdateInput,
  CreditRemoveInput,
  HouseholdSettingsPatch,
  MemberDisplayNameInput,
  TimeOfDay,
  Trip,
} from '../../domain/types';
import { getDataTransport } from '../../services/transportRegistry';
import { useUiStore } from '../ui/uiStore';
import { actionStatusInternal, runCommand } from './actionStatusStore';

export function logCreditCommand(input: CreditLogInput): void {
  const parsed = CreditLogInputSchema.safeParse(input);
  if (!parsed.success) {
    actionStatusInternal.setError(
      parsed.error.issues[0]?.message ?? 'Invalid coaster credit payload.',
      'credit'
    );
    return;
  }

  const memberKey = [...parsed.data.memberUids].sort().join(',');
  runCommand(
    `credit:${parsed.data.coasterId}:${memberKey}:${parsed.data.date}:${parsed.data.timeOfDay}`,
    () => getDataTransport().logCredit(parsed.data)
  );
}

export function removeCreditRideCommand(input: CreditRemoveInput): void {
  const parsed = CreditRemoveInputSchema.safeParse(input);
  if (!parsed.success) {
    actionStatusInternal.setError(
      parsed.error.issues[0]?.message ?? 'Invalid coaster undo payload.',
      'credit-remove'
    );
    return;
  }

  runCommand(
    `credit-remove:${parsed.data.coasterId}:${parsed.data.memberUid}:${parsed.data.date}:${parsed.data.timeOfDay}`,
    () => getDataTransport().removeCreditRide(parsed.data)
  );
}

export function updateCreditMetaCommand(input: CreditMetaUpdateInput): void {
  const parsed = CreditMetaUpdateInputSchema.safeParse(input);
  if (!parsed.success) {
    actionStatusInternal.setError(
      parsed.error.issues[0]?.message ?? 'Invalid credit note payload.',
      'meta'
    );
    return;
  }

  const hasNever = typeof parsed.data.neverAgain === 'boolean';
  const hasNotes = typeof parsed.data.notes === 'string';
  const metaScope = hasNever && hasNotes ? 'both' : hasNotes ? 'notes' : 'never';
  runCommand(`meta:${metaScope}:${parsed.data.coasterId}:${parsed.data.memberUid}`, () =>
    getDataTransport().updateCreditMeta(parsed.data)
  );
}

export function toggleRideDateCommand(input: {
  coasterId: string;
  memberUid: string;
  date: string;
  add?: TimeOfDay[];
  remove?: TimeOfDay[];
}): void {
  const parsed = RideDateToggleInputSchema.safeParse(input);
  if (!parsed.success) {
    actionStatusInternal.setError(
      parsed.error.issues[0]?.message ?? 'Invalid ride date update.',
      'ride-date'
    );
    return;
  }

  runCommand(
    `ride-date:${parsed.data.coasterId}:${parsed.data.memberUid}:${parsed.data.date}`,
    async () => {
      const transport = getDataTransport();
      // Always perform additions BEFORE removals so partial failure never drops a date row.
      for (const timeOfDay of parsed.data.add) {
        await transport.logCredit({
          coasterId: parsed.data.coasterId,
          memberUids: [parsed.data.memberUid],
          date: parsed.data.date,
          timeOfDay,
        });
      }
      for (const timeOfDay of parsed.data.remove) {
        await transport.removeCreditRide({
          coasterId: parsed.data.coasterId,
          memberUid: parsed.data.memberUid,
          date: parsed.data.date,
          timeOfDay,
        });
      }
    }
  );
}

export function updateHouseholdSettingsCommand(partial: HouseholdSettingsPatch): void {
  const parsed = HouseholdSettingsPatchSchema.safeParse(partial);
  if (!parsed.success) {
    actionStatusInternal.setError(
      parsed.error.issues[0]?.message ?? 'Invalid household settings payload.',
      'household:settings'
    );
    return;
  }
  const changedKeys: string[] = [];
  for (const [key, value] of Object.entries(parsed.data)) {
    if (value === undefined) continue;
    if (key === 'preferences' && typeof value === 'object' && value !== null) {
      for (const [prefKey, prefVal] of Object.entries(value)) {
        if (prefVal !== undefined) changedKeys.push(`preferences.${prefKey}`);
      }
    } else {
      changedKeys.push(key);
    }
  }
  if (changedKeys.length === 0) {
    actionStatusInternal.setError('No household changes supplied.', 'household:settings');
    return;
  }

  runCommand(`household:settings:${changedKeys.sort().join(',')}`, () =>
    getDataTransport().updateHouseholdSettings(parsed.data)
  );
}

export function updateMemberDisplayNameCommand(input: MemberDisplayNameInput): void {
  const parsed = MemberDisplayNameInputSchema.safeParse(input);
  if (!parsed.success) {
    actionStatusInternal.setError(
      parsed.error.issues[0]?.message ?? 'Invalid display name.',
      'member:name'
    );
    return;
  }

  runCommand(`member:name:${parsed.data.memberUid}`, () =>
    getDataTransport().updateMemberDisplayName(parsed.data)
  );
}

export function saveTripCommand(trip: Trip): void {
  const parsed = TripSchema.safeParse(trip);
  if (!parsed.success) {
    actionStatusInternal.setError(
      parsed.error.issues[0]?.message ?? 'Invalid trip document.',
      'trip:save'
    );
    return;
  }

  runCommand(`trip:save:${parsed.data.id}`, async () => {
    await getDataTransport().saveTrip(parsed.data);
  });
}

export function deleteTripCommand(tripId: string): void {
  if (!tripId.trim()) {
    actionStatusInternal.setError('Trip ID is required to delete.', 'trip:delete');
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
  actionStatusInternal.clearError();
  useUiStore.getState().clearHomeBaseLookupResult();
  runCommand('auth:signout', () => getDataTransport().signOut());
}

export function clearActionErrorCommand(): void {
  actionStatusInternal.clearError();
}
