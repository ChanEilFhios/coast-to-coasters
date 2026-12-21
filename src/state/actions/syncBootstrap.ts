import { getDataTransport } from '../../services/transportRegistry';
import { syncInternal } from '../sync/syncStores';
import { actionStatusInternal } from './actionStatusStore';

let activeUnsubscribe: (() => void) | null = null;

export function startDataSync(): () => void {
  activeUnsubscribe?.();

  const transport = getDataTransport();
  syncInternal.setTransportMode(transport.mode);
  const unsub = transport.subscribe({
    onAuthChange: (user) => syncInternal.replaceAuth(user),
    onCloudReadyChange: (ready) => syncInternal.setCloudReady(ready),
    onParksSnapshot: (parks) => syncInternal.replaceParks(parks),
    onHouseholdSnapshot: (household) => syncInternal.replaceHousehold(household),
    onTripsSnapshot: (trips) => syncInternal.replaceTrips(trips),
    onError: (message) => actionStatusInternal.setError(message),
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
