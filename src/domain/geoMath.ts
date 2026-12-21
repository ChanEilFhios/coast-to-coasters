import type {
  CorridorDetourResult,
  GeofenceDetectionResult,
  RoadDriveEstimate,
  SisterParkSummary,
} from './mathTypes';
import type { Coordinates, Park } from './types';

const EARTH_RADIUS_MILES = 3958.8;
const METERS_PER_MILE = 1609.344;
const DEFAULT_WINDING_FACTOR = 1.16;
const DEFAULT_HIGHWAY_MPH = 64;
const MACRO_PARK_RADIUS_MILES = 1.553; // 2.5 km
const MICRO_COASTER_RADIUS_MILES = 0.0621; // 100 m

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function calculateHaversineMiles(
  coordA: Coordinates | null | undefined,
  coordB: Coordinates | null | undefined
): number {
  if (!coordA || !coordB) return 0;

  const dLat = toRadians(coordB.latitude - coordA.latitude);
  const dLon = toRadians(coordB.longitude - coordA.longitude);
  const lat1 = toRadians(coordA.latitude);
  const lat2 = toRadians(coordB.latitude);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const clampedA = Math.min(1, Math.max(0, a));
  const c = 2 * Math.atan2(Math.sqrt(clampedA), Math.sqrt(1 - clampedA));
  return EARTH_RADIUS_MILES * c;
}

export function formatDriveMinutes(driveMinutes: number): string {
  const wholeHours = Math.floor(driveMinutes / 60);
  const remMins = driveMinutes % 60;
  const minLabel = remMins === 1 ? '1 min' : `${remMins} mins`;
  if (wholeHours === 0) return minLabel;
  if (remMins === 0) return `${wholeHours} hr${wholeHours > 1 ? 's' : ''}`;
  return `${wholeHours} hr${wholeHours > 1 ? 's' : ''}, ${minLabel}`;
}

export function estimateRoadDrive(
  coordA: Coordinates | null | undefined,
  coordB: Coordinates | null | undefined,
  windingFactor = DEFAULT_WINDING_FACTOR,
  avgSpeedMph = DEFAULT_HIGHWAY_MPH
): RoadDriveEstimate {
  const straightLineMiles = calculateHaversineMiles(coordA, coordB);
  const roadMiles = Math.round(straightLineMiles * windingFactor);
  const rawHours = (straightLineMiles * windingFactor) / avgSpeedMph;
  const driveHours = Number(rawHours.toFixed(2));
  const driveMinutes = Math.round(rawHours * 60);
  const formattedDriveTime = formatDriveMinutes(driveMinutes);

  return {
    straightLineMiles: Number(straightLineMiles.toFixed(1)),
    roadMiles,
    driveHours,
    driveMinutes,
    formattedDriveTime,
  };
}

export function findSisterParksWithinRadius(
  park: Park | null | undefined,
  allParks: Park[],
  radiusMiles = 85
): SisterParkSummary[] {
  if (!park) return [];

  return allParks
    .filter((other) => other.id !== park.id)
    .map((other) => {
      const drive = estimateRoadDrive(park.coordinates, other.coordinates);
      return {
        id: other.id,
        name: other.name,
        chain: other.chain,
        distance_miles: drive.roadMiles,
        drive_hours: drive.driveHours,
        drive_minutes: drive.driveMinutes,
      };
    })
    .filter((candidate) => candidate.distance_miles <= radiusMiles)
    .sort((a, b) => a.distance_miles - b.distance_miles);
}

export function evaluateCorridorDetour(
  originCoords: Coordinates | null | undefined,
  destCoords: Coordinates | null | undefined,
  waypointCoords: Coordinates | null | undefined,
  maxDetourMinutes = 35,
  maxCrossTrackMiles = 22
): CorridorDetourResult {
  if (!originCoords || !destCoords || !waypointCoords) {
    return {
      isForwardProgress: false,
      projectionRatio: 0,
      crossTrackMiles: Infinity,
      addedDetourMinutes: Infinity,
      isValidCorridorStop: false,
    };
  }

  const meanLatRad = toRadians(
    (originCoords.latitude + destCoords.latitude + waypointCoords.latitude) / 3
  );
  const milesPerDegLat = 69.0;
  const milesPerDegLon = 69.172 * Math.cos(meanLatRad);

  const bx = (destCoords.longitude - originCoords.longitude) * milesPerDegLon;
  const by = (destCoords.latitude - originCoords.latitude) * milesPerDegLat;
  const wx = (waypointCoords.longitude - originCoords.longitude) * milesPerDegLon;
  const wy = (waypointCoords.latitude - originCoords.latitude) * milesPerDegLat;

  const abLenSq = bx * bx + by * by;
  if (abLenSq === 0) {
    return {
      isForwardProgress: false,
      projectionRatio: 0,
      crossTrackMiles: 0,
      addedDetourMinutes: 0,
      isValidCorridorStop: false,
    };
  }

  const projectionRatio = (wx * bx + wy * by) / abLenSq;
  const isForwardProgress = projectionRatio > 0 && projectionRatio < 1;

  const projX = projectionRatio * bx;
  const projY = projectionRatio * by;
  const crossTrackMiles = Number(Math.hypot(wx - projX, wy - projY).toFixed(1));

  const directDrive = estimateRoadDrive(originCoords, destCoords);
  const leg1Drive = estimateRoadDrive(originCoords, waypointCoords);
  const leg2Drive = estimateRoadDrive(waypointCoords, destCoords);
  const addedDetourMinutes = Math.max(
    0,
    leg1Drive.driveMinutes + leg2Drive.driveMinutes - directDrive.driveMinutes
  );

  const isValidCorridorStop =
    isForwardProgress &&
    crossTrackMiles <= maxCrossTrackMiles &&
    addedDetourMinutes <= maxDetourMinutes;

  return {
    isForwardProgress,
    projectionRatio: Number(projectionRatio.toFixed(3)),
    crossTrackMiles,
    addedDetourMinutes,
    isValidCorridorStop,
  };
}

export function detectActiveGeofences(
  userCoords: Coordinates | null | undefined,
  parks: Park[],
  accuracyMeters = 20
): GeofenceDetectionResult {
  if (!userCoords || accuracyMeters > 1000) {
    return { activeParkGeofenceId: null, nearbyCoasterId: null, distanceToParkMiles: null };
  }

  let closestPark: Park | null = null;
  let minParkMiles = Infinity;

  for (const park of parks) {
    const distMiles = calculateHaversineMiles(userCoords, park.coordinates);
    if (distMiles <= MACRO_PARK_RADIUS_MILES && distMiles < minParkMiles) {
      minParkMiles = distMiles;
      closestPark = park;
    }
  }

  if (!closestPark) {
    return { activeParkGeofenceId: null, nearbyCoasterId: null, distanceToParkMiles: null };
  }

  let nearbyCoasterId: string | null = null;
  if (accuracyMeters <= 50) {
    let minCoasterMiles = Infinity;
    for (const coaster of closestPark.coasters) {
      if (coaster.status !== 'operating' || !coaster.coordinates) continue;
      const distCoaster = calculateHaversineMiles(userCoords, coaster.coordinates);
      if (distCoaster <= MICRO_COASTER_RADIUS_MILES && distCoaster < minCoasterMiles) {
        minCoasterMiles = distCoaster;
        nearbyCoasterId = coaster.id;
      }
    }
  }

  return {
    activeParkGeofenceId: closestPark.id,
    nearbyCoasterId,
    distanceToParkMiles: Number(minParkMiles.toFixed(2)),
  };
}

export interface DriveRingSpec {
  hours: number;
  label: string;
  straightLineMiles: number;
  radiusMeters: number;
  tone: 'short' | 'park' | 'travel' | 'max';
}

export function estimateDriveRadiusMeters(
  driveHours: number,
  windingFactor = DEFAULT_WINDING_FACTOR,
  avgSpeedMph = DEFAULT_HIGHWAY_MPH
): number {
  if (!Number.isFinite(driveHours) || driveHours <= 0) return 0;
  const straightLineMiles = (driveHours * avgSpeedMph) / windingFactor;
  return Math.round(straightLineMiles * METERS_PER_MILE);
}

export function buildDriveRingSpecs(
  parkDayHours: number,
  travelDayHours: number,
  maxRangeHours = 10
): DriveRingSpec[] {
  const candidates: Array<{ hours: number; tone: DriveRingSpec['tone'] }> = [
    { hours: 2, tone: 'short' },
    { hours: parkDayHours, tone: 'park' },
    { hours: travelDayHours, tone: 'travel' },
  ];
  const includeMax =
    Number.isFinite(maxRangeHours) &&
    maxRangeHours > 0 &&
    parkDayHours <= maxRangeHours &&
    travelDayHours <= maxRangeHours;
  if (includeMax) {
    candidates.push({ hours: maxRangeHours, tone: 'max' });
  }

  const sorted = candidates
    .filter((entry) => Number.isFinite(entry.hours) && entry.hours > 0)
    .sort((a, b) => a.hours - b.hours);

  const seenHours = new Set<number>();
  const specs: DriveRingSpec[] = [];

  for (const entry of sorted) {
    const roundedHours = Number(entry.hours.toFixed(1));
    if (seenHours.has(roundedHours)) continue;
    seenHours.add(roundedHours);

    const straightLineMiles = (roundedHours * DEFAULT_HIGHWAY_MPH) / DEFAULT_WINDING_FACTOR;
    const label = `${Number.isInteger(roundedHours) ? roundedHours : roundedHours.toFixed(1)}h`;
    specs.push({
      hours: roundedHours,
      label,
      straightLineMiles,
      radiusMeters: estimateDriveRadiusMeters(roundedHours),
      tone: entry.tone,
    });
  }

  return specs;
}
