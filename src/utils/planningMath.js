const EARTH_RADIUS_MILES = 3958.8;
const DEFAULT_WINDING_FACTOR = 1.28;
const DEFAULT_HIGHWAY_MPH = 58;

const PRESTIGE_TIER_MINUTES = {
  anchor: 50,
  headliner: 30,
  supporting: 30,
  kiddie: 15,
};

const STYLE_MULTIPLIERS = {
  credit_run: 0.65,
  balanced: 1.0,
  completionist: 1.35,
};

const PACE_MULTIPLIERS = {
  agile_adults: 1.0,
  relaxed_cruisers: 1.2,
  stroller_family: 1.3,
};

const FASTPASS_MULTIPLIERS = {
  express: 0.55,
  standby: 1.0,
};

function toRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

/**
 * Pure great-circle Haversine distance in miles between two { latitude, longitude } points.
 */
export function calculateHaversineMiles(coordA, coordB) {
  if (
    !coordA ||
    !coordB ||
    typeof coordA.latitude !== 'number' ||
    typeof coordB.latitude !== 'number'
  ) {
    return 0;
  }

  const dLat = toRadians(coordB.latitude - coordA.latitude);
  const dLon = toRadians(coordB.longitude - coordA.longitude);
  const lat1 = toRadians(coordA.latitude);
  const lat2 = toRadians(coordB.latitude);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_MILES * c;
}

/**
 * Estimates road driving distance and hours using the 1.28x highway winding factor and 58 mph average speed.
 */
export function estimateRoadDrive(
  coordA,
  coordB,
  windingFactor = DEFAULT_WINDING_FACTOR,
  avgSpeedMph = DEFAULT_HIGHWAY_MPH
) {
  const straightLineMiles = calculateHaversineMiles(coordA, coordB);
  const roadMiles = Math.round(straightLineMiles * windingFactor);
  const driveHours = Number(((straightLineMiles * windingFactor) / avgSpeedMph).toFixed(2));
  const driveMinutes = Math.round(driveHours * 60);

  const wholeHours = Math.floor(driveMinutes / 60);
  const remMins = driveMinutes % 60;
  const formattedDriveTime =
    wholeHours === 0
      ? `${remMins} mins`
      : remMins === 0
        ? `${wholeHours} hr${wholeHours > 1 ? 's' : ''}`
        : `${wholeHours} hr${wholeHours > 1 ? 's' : ''}, ${remMins} mins`;

  return {
    straightLineMiles: Number(straightLineMiles.toFixed(1)),
    roadMiles,
    driveHours,
    driveMinutes,
    formattedDriveTime,
  };
}

/**
 * Finds all sister parks within `radiusMiles` (default 85 road miles) of a given park.
 */
export function findSisterParksWithinRadius(park, allParks, radiusMiles = 85) {
  if (!park?.coordinates || !Array.isArray(allParks)) return [];

  return allParks
    .filter((other) => other.id !== park.id && other.coordinates)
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

/**
 * Evaluates whether a household's active season passes grant admission, parking, dining, or Fast Lane at a park.
 */
export function evaluatePassPrivilegesForPark(park, activeSeasonPasses = []) {
  if (!park || !Array.isArray(activeSeasonPasses)) {
    return {
      hasPassAdmission: false,
      includesParking: false,
      includesDining: false,
      includesFastLane: false,
      diningExcluded: false,
      fastLaneExcluded: false,
    };
  }

  const matchingPass = activeSeasonPasses.find(
    (pass) => pass.chain && park.chain && pass.chain.toLowerCase() === park.chain.toLowerCase()
  );

  if (!matchingPass) {
    return {
      hasPassAdmission: false,
      includesParking: false,
      includesDining: false,
      includesFastLane: false,
      diningExcluded: false,
      fastLaneExcluded: false,
    };
  }

  const diningExcluded = Array.isArray(matchingPass.dining_excluded_park_ids)
    ? matchingPass.dining_excluded_park_ids.includes(park.id)
    : false;
  const fastLaneExcluded = Array.isArray(matchingPass.fastlane_excluded_park_ids)
    ? matchingPass.fastlane_excluded_park_ids.includes(park.id)
    : false;

  return {
    hasPassAdmission: true,
    passTier: matchingPass.pass_tier,
    includesParking: Boolean(matchingPass.includes_parking),
    includesDining: Boolean(matchingPass.includes_all_park_dining) && !diningExcluded,
    includesFastLane: Boolean(matchingPass.includes_all_park_fastlane) && !fastLaneExcluded,
    diningExcluded,
    fastLaneExcluded,
  };
}

/**
 * Classifies a park visit duration (in hours) into the 4 SPEC.md Section 10.2 tiers.
 */
export function classifyVisitDuration(durationHours) {
  if (durationHours <= 4.5) return 'Half-Day Squeeze (≤ 4.5h)';
  if (durationHours <= 8.5) return 'Solid Single Day (5–8.5h)';
  if (durationHours <= 12.0) return 'Full-Throttle Day (9–12h)';
  return 'Mandatory Multi-Day Anchor (12h+)';
}

/**
 * Calculates deterministic Park Time-to-Conquer T_baseline (SPEC.md Sections 10.2 & 10.7).
 * Strictly filters to `status === 'operating'` coasters.
 */
export function calculateParkBaselineHours(park, options = {}) {
  const {
    touringStyle = 'balanced',
    partyPace = 'agile_adults',
    fastpassStrategy = 'standby',
    partyComposition = null,
    neverAgainCoasterIds = new Set(),
  } = options;

  const coasters = Array.isArray(park?.coasters) ? park.coasters : [];
  const activeCoasters = coasters.filter(
    (c) => c.status === 'operating' && !neverAgainCoasterIds.has(c.id)
  );

  if (activeCoasters.length === 0) {
    return {
      durationHours: 0,
      durationMinutes: 0,
      visitClassification: 'Half-Day Squeeze (≤ 4.5h)',
      activeCoasterCount: 0,
      eligibleChildCoasterCount: 0,
      riderSwapCoasterCount: 0,
    };
  }

  const hasChild =
    partyComposition &&
    Number(partyComposition.children) > 0 &&
    typeof partyComposition.min_child_height_inches === 'number';
  const childHeight = hasChild ? partyComposition.min_child_height_inches : null;
  const riderSwapEnabled = Boolean(hasChild && partyComposition.rider_swap_enabled);

  let eligibleChildCoasterCount = 0;
  let riderSwapCoasterCount = 0;

  const rawRideMinutes = activeCoasters.reduce((sum, coaster) => {
    const tierMinutes = PRESTIGE_TIER_MINUTES[coaster.prestige_tier] ?? 30;
    const capacityPenalty = coaster.capacity_tier === 'Low' ? 20 : 0;

    let riderSwapPenalty = 0;
    if (hasChild) {
      const minHeight = coaster.min_height_inches ?? 48;
      if (childHeight >= minHeight) {
        eligibleChildCoasterCount += 1;
      } else if (riderSwapEnabled && coaster.prestige_tier !== 'kiddie') {
        riderSwapPenalty = 25;
        riderSwapCoasterCount += 1;
      }
    } else {
      eligibleChildCoasterCount += 1;
    }

    return sum + tierMinutes + capacityPenalty + riderSwapPenalty;
  }, 0);

  const baseBufferMinutes = 90;
  const mStyle = STYLE_MULTIPLIERS[touringStyle] ?? 1.0;
  const mPace = PACE_MULTIPLIERS[partyPace] ?? 1.0;
  const mFastpass = FASTPASS_MULTIPLIERS[fastpassStrategy] ?? 1.0;

  const totalMinutes = Math.round(
    (rawRideMinutes + baseBufferMinutes) * mStyle * mPace * mFastpass
  );
  const durationHours = Number((totalMinutes / 60).toFixed(1));

  return {
    durationHours,
    durationMinutes: totalMinutes,
    visitClassification: classifyVisitDuration(durationHours),
    activeCoasterCount: activeCoasters.length,
    eligibleChildCoasterCount,
    riderSwapCoasterCount,
  };
}

/**
 * Computes Unridden Credit-Yield counts (SPEC.md Section 10.6) across active operating coasters.
 */
export function calculateUnriddenYield(park, householdCredits = {}, memberUids = []) {
  const coasters = Array.isArray(park?.coasters) ? park.coasters : [];
  const operatingCoasters = coasters.filter((c) => c.status === 'operating');

  const effectiveUids =
    memberUids.length > 0 ? memberUids : Object.keys(householdCredits || {});

  const isRiddenByAll = (coasterId) => {
    if (effectiveUids.length === 0) return false;
    return effectiveUids.every((uid) => {
      const entry = householdCredits?.[uid]?.[coasterId];
      return Boolean(entry?.never_again) || (Array.isArray(entry?.rides) && entry.rides.length > 0);
    });
  };

  let unriddenTotal = 0;
  let unriddenAnchors = 0;
  let unriddenHeadliners = 0;

  for (const coaster of operatingCoasters) {
    if (!isRiddenByAll(coaster.id)) {
      unriddenTotal += 1;
      if (coaster.prestige_tier === 'anchor') unriddenAnchors += 1;
      if (coaster.prestige_tier === 'headliner') unriddenHeadliners += 1;
    }
  }

  const unriddenByMember = {};
  for (const uid of effectiveUids) {
    unriddenByMember[uid] = operatingCoasters.filter((coaster) => {
      const entry = householdCredits?.[uid]?.[coaster.id];
      const hasRidden = Array.isArray(entry?.rides) && entry.rides.length > 0;
      return !hasRidden && !entry?.never_again;
    }).length;
  }

  return {
    operatingTotal: operatingCoasters.length,
    unriddenTotal,
    unriddenAnchors,
    unriddenHeadliners,
    unriddenByMember,
  };
}

/**
 * 2D Vector Projection & Cross-Track Corridor Detour Evaluator (SPEC.md Section 10.5).
 * Verifies 0 < proj_AB(W) < |AB|, perpendicular cross-track distance <= maxCrossTrackMiles,
 * and marginal drive detour minutes <= maxDetourMinutes.
 */
export function evaluateCorridorDetour(
  originCoords,
  destCoords,
  waypointCoords,
  maxDetourMinutes = 35,
  maxCrossTrackMiles = 22
) {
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

  const ax = 0;
  const ay = 0;
  const bx = (destCoords.longitude - originCoords.longitude) * milesPerDegLon;
  const by = (destCoords.latitude - originCoords.latitude) * milesPerDegLat;
  const wx = (waypointCoords.longitude - originCoords.longitude) * milesPerDegLon;
  const wy = (waypointCoords.latitude - originCoords.latitude) * milesPerDegLat;

  const abLenSq = (bx - ax) * (bx - ax) + (by - ay) * (by - ay);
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
  const crossTrackMiles = Number(
    Math.hypot(wx - projX, wy - projY).toFixed(1)
  );

  const directDrive = estimateRoadDrive(originCoords, destCoords);
  const leg1Drive = estimateRoadDrive(originCoords, waypointCoords);
  const leg2Drive = estimateRoadDrive(waypointCoords, destCoords);
  const addedDetourMinutes =
    leg1Drive.driveMinutes + leg2Drive.driveMinutes - directDrive.driveMinutes;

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

/**
 * Two-Tier GPS Geofence Detector (SPEC.md Section 4.1).
 * - Tier-1 Macro Geofence: <= 2.5 km (1.553 miles) locks onto the active park.
 * - Tier-2 Micro Geofence: <= 100 m (0.0621 miles) triggers coaster exit quick-log when GPS accuracy <= 50m.
 */
export function detectActiveGeofences(userCoords, parks, accuracyMeters = 20) {
  if (!userCoords || typeof userCoords.latitude !== 'number' || !Array.isArray(parks)) {
    return { activeParkGeofenceId: null, nearbyCoasterId: null, distanceToParkMiles: null };
  }

  const MACRO_PARK_RADIUS_MILES = 1.553; // 2.5 km
  const MICRO_COASTER_RADIUS_MILES = 0.0621; // 100 meters

  let closestPark = null;
  let minParkMiles = Infinity;

  for (const park of parks) {
    if (!park.coordinates) continue;
    const distMiles = calculateHaversineMiles(userCoords, park.coordinates);
    if (distMiles <= MACRO_PARK_RADIUS_MILES && distMiles < minParkMiles) {
      minParkMiles = distMiles;
      closestPark = park;
    }
  }

  if (!closestPark) {
    return { activeParkGeofenceId: null, nearbyCoasterId: null, distanceToParkMiles: null };
  }

  let nearbyCoasterId = null;
  if (accuracyMeters <= 50 && Array.isArray(closestPark.coasters)) {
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

/**
 * Deterministic JS Constraint Auditor (SPEC.md Sections 9, 10, 13.5, 15).
 * Runs automatically on `saveTrip` and inside the Trip Builder UI.
 */
export function auditTrip(tripDoc, household = {}, parksById = {}) {
  const warnings = [];
  const dayMetrics = [];

  const prefs = household?.preferences || {};
  const maxDriveParkDay = prefs.max_drive_hours_park_day ?? 4.5;
  const maxDriveTravelDay = prefs.max_drive_hours_travel_day ?? 7.5;
  const maxCombinedHours = prefs.max_combined_day_hours ?? 12.5;
  const brandBlacklist = Array.isArray(prefs.brand_blacklist)
    ? prefs.brand_blacklist
    : ["Buc-ee's"];

  const days = Array.isArray(tripDoc?.days) ? tripDoc.days : [];

  for (const day of days) {
    const dayNum = day.day_number ?? 1;
    const driveLegs = Array.isArray(day.drive_legs) ? day.drive_legs : [];
    const dayParks = Array.isArray(day.parks) ? day.parks : [];
    const isParkDay = dayParks.length > 0;

    // 1. Sum drive hours (re-computing from coordinates if missing)
    const totalDriveHours = Number(
      driveLegs
        .reduce((sum, leg) => {
          if (typeof leg.duration_hours === 'number') return sum + leg.duration_hours;
          if (leg.from_coords && leg.to_coords) {
            return sum + estimateRoadDrive(leg.from_coords, leg.to_coords).driveHours;
          }
          return sum;
        }, 0)
        .toFixed(2)
    );

    const driveCeiling = isParkDay ? maxDriveParkDay : maxDriveTravelDay;
    if (totalDriveHours > driveCeiling) {
      warnings.push({
        day_number: dayNum,
        type: 'DRIVE_CEILING_EXCEEDED',
        severity: 'warning',
        message: `Day ${dayNum} logs ${totalDriveHours}h of driving, exceeding your ${driveCeiling}h ${
          isParkDay ? 'park-day' : 'travel-day'
        } ceiling.`,
      });
    }

    // 2. Sum park touring hours & check extrapolated calendars
    let totalParkHours = 0;
    const parkClassifications = [];

    for (const parkStop of dayParks) {
      const catalogPark = parksById[parkStop.park_id];
      let parkHours = parkStop.calculated_duration_hours;
      if (typeof parkHours !== 'number' && catalogPark) {
        parkHours = calculateParkBaselineHours(catalogPark, {
          touringStyle: tripDoc.pace_settings?.touring_style || prefs.default_pacing_style,
          partyPace: tripDoc.pace_settings?.party_pace || prefs.party_transit_pace,
          fastpassStrategy: tripDoc.pace_settings?.fastpass_strategy || 'standby',
          partyComposition: tripDoc.party_composition,
        }).durationHours;
      }
      parkHours = Number((parkHours || 0).toFixed(1));
      totalParkHours += parkHours;
      parkClassifications.push({
        park_id: parkStop.park_id,
        name: catalogPark?.name || parkStop.park_id,
        durationHours: parkHours,
        classification: classifyVisitDuration(parkHours),
      });

      if (parkStop.calendar_source === 'extrapolated') {
        warnings.push({
          day_number: dayNum,
          type: 'EXTRAPOLATED_CALENDAR',
          severity: 'info',
          message: `Day ${dayNum} (${catalogPark?.name || parkStop.park_id}) uses an extrapolated operating schedule. Re-verify official park hours 60 days prior to departure.`,
        });
      }
    }

    // 3. Combined daily fatigue ceiling
    const combinedHours = Number((totalDriveHours + totalParkHours).toFixed(1));
    if (combinedHours > maxCombinedHours) {
      warnings.push({
        day_number: dayNum,
        type: 'COMBINED_FATIGUE_EXCEEDED',
        severity: 'warning',
        message: `Day ${dayNum} totals ${combinedHours}h (${totalDriveHours}h driving + ${totalParkHours}h in-park), exceeding your ${maxCombinedHours}h combined daily fatigue ceiling.`,
      });
    }

    // 4. Double-Header feasibility audit (<= 90m inter-park transit + at least one Half-Day Squeeze)
    if (dayParks.length >= 2) {
      const hasHalfDaySqueeze = parkClassifications.some((p) => p.durationHours <= 4.5);
      if (!hasHalfDaySqueeze) {
        warnings.push({
          day_number: dayNum,
          type: 'DOUBLE_HEADER_OVERLOAD',
          severity: 'warning',
          message: `Day ${dayNum} schedules ${dayParks.length} parks without a Half-Day Squeeze (≤ 4.5h) park.`,
        });
      }

      const firstPark = parksById[dayParks[0].park_id];
      const secondPark = parksById[dayParks[1].park_id];
      if (firstPark?.coordinates && secondPark?.coordinates) {
        const interParkDrive = estimateRoadDrive(
          firstPark.coordinates,
          secondPark.coordinates
        );
        if (interParkDrive.driveMinutes > 90) {
          warnings.push({
            day_number: dayNum,
            type: 'DOUBLE_HEADER_TRANSIT_EXCEEDED',
            severity: 'warning',
            message: `Day ${dayNum} double-header transit between ${firstPark.name} and ${secondPark.name} is ${interParkDrive.driveMinutes} mins (exceeds 90-min limit).`,
          });
        }
      }
    }

    // 5. Brand blacklist check across day strips
    const combinedMarkdown = [
      ...driveLegs.map((l) => l.road_strip_markdown || ''),
      ...dayParks.map((p) => p.park_strip_markdown || ''),
      day.evening_strip_markdown || '',
    ].join('\n');

    for (const bannedBrand of brandBlacklist) {
      if (
        bannedBrand &&
        combinedMarkdown.toLowerCase().includes(bannedBrand.toLowerCase())
      ) {
        warnings.push({
          day_number: dayNum,
          type: 'BLACKLISTED_BRAND_DETECTED',
          severity: 'error',
          message: `Day ${dayNum} references blacklisted brand "${bannedBrand}".`,
        });
      }
    }

    dayMetrics.push({
      day_number: dayNum,
      totalDriveHours,
      totalParkHours: Number(totalParkHours.toFixed(1)),
      combinedHours,
      parkClassifications,
    });
  }

  return {
    isValid: warnings.filter((w) => w.severity === 'error').length === 0,
    warnings,
    dayMetrics,
  };
}

