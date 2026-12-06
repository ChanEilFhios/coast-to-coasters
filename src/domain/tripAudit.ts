import { estimateRoadDrive } from './geoMath';
import type { TripAuditResult, TripAuditWarning, TripDayMetric } from './mathTypes';
import {
  calculateParkBaselineHours,
  classifyVisitDuration,
  evaluatePassPrivilegesForPark,
} from './pacingMath';
import type { Household, Park, Trip } from './types';

export function auditTrip(
  tripDoc: Trip,
  household: Household,
  parksById: Record<string, Park>
): TripAuditResult {
  const warnings: TripAuditWarning[] = [];
  const dayMetrics: TripDayMetric[] = [];
  const prefs = household.preferences;
  const neverAgainCoasterIds = new Set<string>();
  if (household.members.length > 0) {
    const firstUid = household.members[0]?.uid;
    const firstCredits = firstUid ? (household.credits[firstUid] ?? {}) : {};
    for (const [coasterId, entry] of Object.entries(firstCredits)) {
      if (
        entry.never_again &&
        household.members.every((m) => household.credits[m.uid]?.[coasterId]?.never_again)
      ) {
        neverAgainCoasterIds.add(coasterId);
      }
    }
  }

  for (const day of tripDoc.days) {
    const dayNum = day.day_number;
    const isParkDay = day.parks.length > 0;

    const totalDriveHours = Number(
      day.drive_legs
        .reduce((sum, leg) => {
          if (typeof leg.duration_hours === 'number') return sum + leg.duration_hours;
          if (leg.from_coords && leg.to_coords) {
            return sum + estimateRoadDrive(leg.from_coords, leg.to_coords).driveHours;
          }
          return sum;
        }, 0)
        .toFixed(2)
    );

    const driveCeiling = isParkDay
      ? prefs.max_drive_hours_park_day
      : prefs.max_drive_hours_travel_day;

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

    let totalParkHours = 0;
    const parkClassifications: TripDayMetric['parkClassifications'] = [];

    for (const parkStop of day.parks) {
      const catalogPark = parksById[parkStop.park_id];
      let parkHours = parkStop.calculated_duration_hours;
      if (typeof parkHours !== 'number' && catalogPark) {
        const hasFastLanePass = evaluatePassPrivilegesForPark(
          catalogPark,
          household.active_season_passes
        ).includesFastLane;
        parkHours = calculateParkBaselineHours(catalogPark, {
          touringStyle: tripDoc.pace_settings?.touring_style ?? prefs.default_pacing_style,
          partyPace: tripDoc.pace_settings?.party_pace ?? prefs.party_transit_pace,
          fastpassStrategy:
            tripDoc.pace_settings?.fastpass_strategy ?? (hasFastLanePass ? 'express' : 'standby'),
          partyComposition: tripDoc.party_composition ?? null,
          neverAgainCoasterIds,
        }).durationHours;
      }
      const roundedHours = Number((parkHours ?? 0).toFixed(1));
      totalParkHours += roundedHours;
      parkClassifications.push({
        park_id: parkStop.park_id,
        name: catalogPark?.name ?? parkStop.park_id,
        durationHours: roundedHours,
        classification: classifyVisitDuration(roundedHours),
      });

      if (parkStop.calendar_source === 'extrapolated') {
        warnings.push({
          day_number: dayNum,
          type: 'EXTRAPOLATED_CALENDAR',
          severity: 'info',
          message: `Day ${dayNum} (${catalogPark?.name ?? parkStop.park_id}) uses an extrapolated operating schedule. Re-verify official park hours 60 days prior to departure.`,
        });
      }
    }

    const combinedHours = Number((totalDriveHours + totalParkHours).toFixed(1));
    if (combinedHours > prefs.max_combined_day_hours) {
      warnings.push({
        day_number: dayNum,
        type: 'COMBINED_FATIGUE_EXCEEDED',
        severity: 'warning',
        message: `Day ${dayNum} totals ${combinedHours}h (${totalDriveHours}h driving + ${totalParkHours}h in-park), exceeding your ${prefs.max_combined_day_hours}h combined daily fatigue ceiling.`,
      });
    }

    if (day.parks.length >= 2) {
      const hasHalfDaySqueeze = parkClassifications.some((p) => p.durationHours <= 4.5);
      if (!hasHalfDaySqueeze) {
        warnings.push({
          day_number: dayNum,
          type: 'DOUBLE_HEADER_OVERLOAD',
          severity: 'warning',
          message: `Day ${dayNum} schedules ${day.parks.length} parks without a Half-Day Squeeze (≤ 4.5h) park.`,
        });
      }

      for (let i = 0; i < day.parks.length - 1; i += 1) {
        const firstStop = day.parks[i];
        const secondStop = day.parks[i + 1];
        const firstPark = firstStop ? parksById[firstStop.park_id] : undefined;
        const secondPark = secondStop ? parksById[secondStop.park_id] : undefined;

        if (firstPark && secondPark) {
          const interParkDrive = estimateRoadDrive(firstPark.coordinates, secondPark.coordinates);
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
    }

    const combinedMarkdown = [
      ...day.drive_legs.map((l) => l.road_strip_markdown ?? ''),
      ...day.parks.map((p) => p.park_strip_markdown ?? ''),
      day.evening_strip_markdown ?? '',
    ].join('\n');

    for (const bannedBrand of prefs.brand_blacklist) {
      if (bannedBrand && combinedMarkdown.toLowerCase().includes(bannedBrand.toLowerCase())) {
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
    isValid: warnings.every((w) => w.severity !== 'error'),
    warnings,
    dayMetrics,
  };
}
