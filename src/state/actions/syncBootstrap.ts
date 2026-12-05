import { getDataTransport } from '../../services/transportRegistry';
import { syncInternal } from '../sync/syncStores';
import { useActionStatusStore } from './actionStatusStore';

let activeUnsubscribe: (() => void) | null = null;

export function startDataSync(): () => void {
  activeUnsubscribe?.();

  const transport = getDataTransport();
  const unsub = transport.subscribe({
    onAuthChange: (user) => syncInternal.replaceAuth(user),
    onParksSnapshot: (parks) => syncInternal.replaceParks(parks),
    onHouseholdSnapshot: (household) => syncInternal.replaceHousehold(household),
    onTripsSnapshot: (trips) => syncInternal.replaceTrips(trips),
    onError: (message) => useActionStatusStore.getState().setError(message),
  });

  activeUnsubscribe = () => {
    unsub();
    if (activeUnsubscribe === wrappedUnsub) {
      activeUnsubscribe = null;
    }
  };
  const wrappedUnsub = activeUnsubscribe;
  return wrappedUnsub;
}
