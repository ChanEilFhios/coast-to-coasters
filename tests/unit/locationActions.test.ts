import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  actionStatusInternal,
  getActionStatusSnapshot,
} from '../../src/state/actions/actionStatusStore';
import {
  initLocationWatchCommand,
  refreshLocationCommand,
} from '../../src/state/actions/locationActions';
import { getCatalogSnapshot, syncInternal } from '../../src/state/sync/syncStores';
import { useUiStore } from '../../src/state/ui/uiStore';
import * as locationService from '../../src/services/locationService';

vi.mock('../../src/services/locationService', () => ({
  queryGpsPermission: vi.fn(),
  getCurrentCoordinates: vi.fn(),
  reverseGeocodeCityState: vi.fn(),
}));

async function flushAsync(): Promise<void> {
  for (let i = 0; i < 6; i += 1) {
    await Promise.resolve();
  }
}

describe('state/actions/locationActions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    syncInternal.resetSyncStores();
    actionStatusInternal.reset();
    useUiStore.getState().resetUiStore();
  });

  it('auto-locates on init when GPS permission is already granted', async () => {
    const kingsIsland = getCatalogSnapshot().parks.find((p) => p.slug === 'kings-island');
    expect(kingsIsland).toBeDefined();
    if (!kingsIsland) return;

    vi.mocked(locationService.queryGpsPermission).mockResolvedValue('granted');
    vi.mocked(locationService.getCurrentCoordinates).mockResolvedValue({
      reading: { coords: kingsIsland.coordinates, accuracyMeters: 15 },
      denied: false,
    });
    vi.mocked(locationService.reverseGeocodeCityState).mockResolvedValue('Mason, OH');

    initLocationWatchCommand();
    await flushAsync();

    const ui = useUiStore.getState();
    expect(ui.gpsPermissionState).toBe('granted');
    expect(ui.activeParkGeofenceId).toBe(kingsIsland.id);
    expect(ui.currentLocationLabel).toBe('Mason, OH');
    expect(ui.isLocating).toBe(false);
    expect(getActionStatusSnapshot().lastError).toBeNull();
  });

  it('marks permission denied without throwing an error banner', async () => {
    vi.mocked(locationService.getCurrentCoordinates).mockResolvedValue({
      reading: null,
      denied: true,
    });

    refreshLocationCommand(true);
    await flushAsync();

    const ui = useUiStore.getState();
    expect(ui.gpsPermissionState).toBe('denied');
    expect(ui.isLocating).toBe(false);
    expect(getActionStatusSnapshot().lastError).toBeNull();
  });

  it('surfaces a clear error when a manual GPS refresh fails or times out', async () => {
    vi.mocked(locationService.getCurrentCoordinates).mockResolvedValue({
      reading: null,
      denied: false,
    });

    refreshLocationCommand(true);
    await flushAsync();

    expect(useUiStore.getState().isLocating).toBe(false);
    expect(getActionStatusSnapshot().lastError).toContain('Could not determine your GPS location');
  });
});
