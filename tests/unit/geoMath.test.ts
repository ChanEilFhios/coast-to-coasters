import { describe, expect, it } from 'vitest';
import initialCatalog from '../../src/data/initialCatalog.json';
import {
  buildDriveRingSpecs,
  calculateHaversineMiles,
  detectActiveGeofences,
  estimateDriveRadiusMeters,
  estimateRoadDrive,
  evaluateCorridorDetour,
  findSisterParksWithinRadius,
} from '../../src/domain/geoMath';
import { DEFAULT_HOUSEHOLD, ParkSchema } from '../../src/domain/schemas';
import type { Park } from '../../src/domain/types';

const PARKS: Park[] = initialCatalog.map((raw) => ParkSchema.parse(raw));
const PARK_BY_SLUG = new Map(PARKS.map((p) => [p.slug, p]));

describe('domain/geoMath', () => {
  it('computes Haversine and road drive estimates from Mason, OH', () => {
    const home = DEFAULT_HOUSEHOLD.home_base.coordinates;
    const kingsIsland = PARK_BY_SLUG.get('kings-island');
    const cedarPoint = PARK_BY_SLUG.get('cedar-point');
    expect(kingsIsland).toBeDefined();
    expect(cedarPoint).toBeDefined();

    if (!kingsIsland || !cedarPoint) return;

    const kiDrive = estimateRoadDrive(home, kingsIsland.coordinates);
    expect(kiDrive.roadMiles).toBeLessThan(10);
    expect(kiDrive.formattedDriveTime).toContain('mins');

    const cpDrive = estimateRoadDrive(home, cedarPoint.coordinates);
    expect(cpDrive.roadMiles).toBeGreaterThan(180);
    expect(cpDrive.driveHours).toBeGreaterThan(3);
    expect(calculateHaversineMiles(null, home)).toBe(0);

    const antipodalMiles = calculateHaversineMiles(
      { latitude: 0, longitude: 0 },
      { latitude: 0, longitude: 180 }
    );
    expect(Number.isFinite(antipodalMiles)).toBe(true);
    expect(antipodalMiles).toBeGreaterThan(12000);

    const oneMinuteDrive = estimateRoadDrive(
      { latitude: 39.0, longitude: -84.0 },
      { latitude: 39.01, longitude: -84.0 },
      1.0,
      41.5
    );
    expect(oneMinuteDrive.driveMinutes).toBe(1);
    expect(oneMinuteDrive.formattedDriveTime).toBe('1 min');
  });

  it('finds sister parks within radius sorted closest-first', () => {
    const kingsIsland = PARK_BY_SLUG.get('kings-island');
    expect(kingsIsland).toBeDefined();
    if (!kingsIsland) return;

    const sisters = findSisterParksWithinRadius(kingsIsland, PARKS, 120);
    expect(sisters.length).toBeGreaterThan(0);
    for (let i = 1; i < sisters.length; i += 1) {
      const prev = sisters[i - 1];
      const curr = sisters[i];
      if (prev && curr) {
        expect(curr.distance_miles).toBeGreaterThanOrEqual(prev.distance_miles);
      }
    }
    expect(sisters.some((s) => s.id === kingsIsland.id)).toBe(false);
  });

  it('validates Columbus Zoo along Mason OH -> Waldameer corridor and rejects backwards or wide-detour parks', () => {
    const home = DEFAULT_HOUSEHOLD.home_base.coordinates;
    const waldameer = PARK_BY_SLUG.get('waldameer');
    const columbusZoo = PARK_BY_SLUG.get('columbus-zoo');
    const worldsOfFun = PARK_BY_SLUG.get('worlds-of-fun');
    const hersheypark = PARK_BY_SLUG.get('hersheypark');

    expect(waldameer).toBeDefined();
    expect(columbusZoo).toBeDefined();
    expect(worldsOfFun).toBeDefined();
    expect(hersheypark).toBeDefined();
    if (!waldameer || !columbusZoo || !worldsOfFun || !hersheypark) return;

    const onRoute = evaluateCorridorDetour(home, waldameer.coordinates, columbusZoo.coordinates);
    expect(onRoute.isForwardProgress).toBe(true);
    expect(onRoute.isValidCorridorStop).toBe(true);
    expect(onRoute.addedDetourMinutes).toBeLessThanOrEqual(35);

    const backwards = evaluateCorridorDetour(home, worldsOfFun.coordinates, hersheypark.coordinates);
    expect(backwards.isForwardProgress).toBe(false);
    expect(backwards.isValidCorridorStop).toBe(false);
  });

  it('detects macro park geofence and micro coaster geofence only when accuracy <= 50m', () => {
    const kingsIsland = PARK_BY_SLUG.get('kings-island');
    expect(kingsIsland).toBeDefined();
    if (!kingsIsland) return;

    const firstCoaster = kingsIsland.coasters[0];
    expect(firstCoaster).toBeDefined();
    if (!firstCoaster) return;

    const parkWithPinnedCoaster: Park = {
      ...kingsIsland,
      coasters: [
        { ...firstCoaster, status: 'operating', coordinates: kingsIsland.coordinates },
        ...kingsIsland.coasters.slice(1),
      ],
    };

    const accurateHit = detectActiveGeofences(
      kingsIsland.coordinates,
      [parkWithPinnedCoaster],
      15
    );
    expect(accurateHit.activeParkGeofenceId).toBe(kingsIsland.id);
    expect(accurateHit.nearbyCoasterId).toBe(firstCoaster.id);

    const coarseHit = detectActiveGeofences(kingsIsland.coordinates, [parkWithPinnedCoaster], 120);
    expect(coarseHit.activeParkGeofenceId).toBe(kingsIsland.id);
    expect(coarseHit.nearbyCoasterId).toBeNull();

    const away = detectActiveGeofences({ latitude: 0, longitude: 0 }, [parkWithPinnedCoaster], 15);
    expect(away.activeParkGeofenceId).toBeNull();
    expect(away.distanceToParkMiles).toBeNull();
  });

  it('computes sorted, deduplicated drive-ring specs up to 10h max range and calibrates interstate drives', () => {
    const defaultRings = buildDriveRingSpecs(4.5, 7.5);
    expect(defaultRings.map((r) => r.label)).toEqual(['2h', '4.5h', '7.5h', '10h']);
    expect(defaultRings[0]?.radiusMeters).toBe(estimateDriveRadiusMeters(2));
    expect(defaultRings[1]?.radiusMeters).toBeGreaterThan(defaultRings[0]?.radiusMeters ?? 0);
    expect(defaultRings[2]?.radiusMeters).toBeGreaterThan(defaultRings[1]?.radiusMeters ?? 0);
    expect(defaultRings[3]?.radiusMeters).toBe(estimateDriveRadiusMeters(10));

    const deduped = buildDriveRingSpecs(2, 10);
    expect(deduped.map((r) => r.label)).toEqual(['2h', '10h']);
    expect(estimateDriveRadiusMeters(0)).toBe(0);

    const home = DEFAULT_HOUSEHOLD.home_base.coordinates;
    const worldsOfFun = PARK_BY_SLUG.get('worlds-of-fun');
    const greatAdventure = PARK_BY_SLUG.get('sfgadv');
    expect(worldsOfFun).toBeDefined();
    expect(greatAdventure).toBeDefined();
    if (!worldsOfFun || !greatAdventure) return;

    const wofDrive = estimateRoadDrive(home, worldsOfFun.coordinates);
    const sfgaDrive = estimateRoadDrive(home, greatAdventure.coordinates);
    expect(wofDrive.driveHours).toBeGreaterThanOrEqual(8.5);
    expect(wofDrive.driveHours).toBeLessThanOrEqual(10.2);
    expect(sfgaDrive.driveHours).toBeGreaterThanOrEqual(8.5);
    expect(sfgaDrive.driveHours).toBeLessThanOrEqual(10.0);

    const customOver10 = buildDriveRingSpecs(4.5, 11);
    expect(customOver10.map((r) => r.label)).toEqual(['2h', '4.5h', '11h']);

    const onLineDetour = evaluateCorridorDetour(
      { latitude: 39.0, longitude: -84.0 },
      { latitude: 41.0, longitude: -84.0 },
      { latitude: 40.0, longitude: -84.0 }
    );
    expect(onLineDetour.addedDetourMinutes).toBeGreaterThanOrEqual(0);

    const kingsIsland = PARK_BY_SLUG.get('kings-island');
    expect(kingsIsland).toBeDefined();
    if (kingsIsland) {
      expect(detectActiveGeofences(kingsIsland.coordinates, PARKS, 2000).activeParkGeofenceId).toBeNull();
      expect(detectActiveGeofences(kingsIsland.coordinates, PARKS, 200).activeParkGeofenceId).toBe(kingsIsland.id);
    }
  });
});
