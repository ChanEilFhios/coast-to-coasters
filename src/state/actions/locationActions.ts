import { detectActiveGeofences } from '../../domain/geoMath';
import {
  getCurrentCoordinates,
  queryGpsPermission,
  reverseGeocodeCityState,
} from '../../services/locationService';
import { getCatalogSnapshot } from '../sync/syncStores';
import { useUiStore } from '../ui/uiStore';
import { actionStatusInternal, runCommand } from './actionStatusStore';

let latestLocateSeq = 0;

async function syncCityStateLabel(seq: number, coords: { latitude: number; longitude: number }): Promise<void> {
  try {
    const cityState = await reverseGeocodeCityState(coords);
    if (seq !== latestLocateSeq || !cityState) return;
    const latestUi = useUiStore.getState();
    latestUi.setLocationStatus(cityState, latestUi.isLocating);
  } catch {
    // Ignore transient reverse-geocode failure; GPS coordinates remain active
  }
}

export function refreshLocationCommand(forceFresh: boolean): void {
  runCommand('gps:locate', async () => {
    const seq = ++latestLocateSeq;
    const initialUi = useUiStore.getState();
    initialUi.setLocationStatus(initialUi.currentLocationLabel, true);

    try {
      const { reading, denied } = await getCurrentCoordinates(forceFresh);
      const ui = useUiStore.getState();

      if (denied) {
        ui.setGpsPermissionState('denied');
        ui.setLocationStatus(ui.currentLocationLabel, false);
        return;
      }

      if (!reading) {
        if (forceFresh) {
          actionStatusInternal.setError(
            'Could not determine your GPS location. Check device location services and try again.',
            'gps:locate'
          );
        }
        return;
      }

      ui.setGpsPermissionState('granted');
      const parks = getCatalogSnapshot().parks;
      const geo = detectActiveGeofences(reading.coords, parks, reading.accuracyMeters);
      ui.setGeofenceState(geo.activeParkGeofenceId, geo.nearbyCoasterId);
      // Clear spinner and release command lock immediately once GPS fix lands so repeat taps never stall
      ui.setLocationStatus(ui.currentLocationLabel, false);
      void syncCityStateLabel(seq, reading.coords);
    } finally {
      const ui = useUiStore.getState();
      if (ui.isLocating) {
        ui.setLocationStatus(ui.currentLocationLabel, false);
      }
    }
  });
}

export function initLocationWatchCommand(): void {
  runCommand('gps:init', async () => {
    const perm = await queryGpsPermission();
    useUiStore.getState().setGpsPermissionState(perm);
    if (perm === 'granted') {
      refreshLocationCommand(false);
    }
  });
}
