import { detectActiveGeofences } from '../../domain/geoMath';
import {
  forwardGeocodeCityState,
  getCurrentCoordinates,
  queryGpsPermission,
  reverseGeocodeCityState,
  reverseGeocodeHomeBase,
} from '../../services/locationService';
import { getCatalogSnapshot, getHouseholdSnapshot } from '../sync/syncStores';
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
        ui.setGeofenceState(null, null);
        ui.setLocationStatus(null, false);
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

export function lookupHomeBaseByCityStateCommand(city: string, state: string): void {
  const trimmedCity = city.trim();
  const trimmedState = state.trim();
  if (!trimmedCity || !trimmedState) {
    actionStatusInternal.setError(
      'Enter both City and State before looking up coordinates.',
      'homebase:lookup'
    );
    return;
  }

  runCommand('homebase:lookup', async () => {
    const result = await forwardGeocodeCityState(trimmedCity, trimmedState);
    if (!result) {
      throw new Error(
        `Could not find coordinates for "${trimmedCity}, ${trimmedState}". Check spelling or enter coordinates manually.`
      );
    }
    useUiStore.getState().setHomeBaseLookupResult(result);
  });
}

export function lookupHomeBaseFromGpsCommand(): void {
  runCommand('homebase:gps', async () => {
    const { reading, denied } = await getCurrentCoordinates(true);
    const ui = useUiStore.getState();

    if (denied) {
      ui.setGpsPermissionState('denied');
      throw new Error(
        'Location permission is blocked. Allow location access or use Look up City/State.'
      );
    }
    if (!reading) {
      throw new Error(
        'Could not determine your GPS location. Try Look up City/State instead.'
      );
    }

    ui.setGpsPermissionState('granted');
    const parts = await reverseGeocodeHomeBase(reading.coords);
    const currentHome = getHouseholdSnapshot().household.home_base;
    useUiStore.getState().setHomeBaseLookupResult({
      city: parts?.city || currentHome.city,
      state: parts?.state || currentHome.state,
      coordinates: {
        latitude: Number(reading.coords.latitude.toFixed(4)),
        longitude: Number(reading.coords.longitude.toFixed(4)),
      },
    });
  });
}
