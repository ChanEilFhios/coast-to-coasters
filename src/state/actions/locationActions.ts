import { detectActiveGeofences } from '../../domain/geoMath';
import {
  getCurrentCoordinates,
  queryGpsPermission,
  reverseGeocodeCityState,
} from '../../services/locationService';
import { getCatalogSnapshot } from '../sync/syncStores';
import { useUiStore } from '../ui/uiStore';
import { runCommand } from './actionStatusStore';

export function refreshLocationCommand(forceFresh: boolean): void {
  const currentLabel = useUiStore.getState().currentLocationLabel;
  useUiStore.getState().setLocationStatus(currentLabel, true);

  runCommand('gps:locate', async () => {
    try {
      const { reading, denied } = await getCurrentCoordinates(forceFresh);
      const ui = useUiStore.getState();

      if (denied) {
        ui.setGpsPermissionState('denied');
        return;
      }

      if (!reading) return;

      ui.setGpsPermissionState('granted');
      const parks = getCatalogSnapshot().parks;
      const geo = detectActiveGeofences(reading.coords, parks, reading.accuracyMeters);
      ui.setGeofenceState(geo.activeParkGeofenceId, geo.nearbyCoasterId);

      const cityState = await reverseGeocodeCityState(reading.coords);
      if (cityState) {
        ui.setLocationStatus(cityState, false);
      }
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
