export type VisitClassification =
  | 'Half-Day Squeeze (≤ 4.5h)'
  | 'Solid Single Day (5–8.5h)'
  | 'Full-Throttle Day (9–12h)'
  | 'Mandatory Multi-Day Anchor (12h+)';

export interface RoadDriveEstimate {
  straightLineMiles: number;
  roadMiles: number;
  driveHours: number;
  driveMinutes: number;
  formattedDriveTime: string;
}

export interface SisterParkSummary {
  id: string;
  name: string;
  chain: string;
  distance_miles: number;
  drive_hours: number;
  drive_minutes: number;
}

export interface PassPrivileges {
  hasPassAdmission: boolean;
  passTier?: string;
  includesParking: boolean;
  includesDining: boolean;
  includesFastLane: boolean;
  diningExcluded: boolean;
  fastLaneExcluded: boolean;
}

export interface ParkBaselineResult {
  durationHours: number;
  durationMinutes: number;
  visitClassification: VisitClassification;
  activeCoasterCount: number;
  eligibleChildCoasterCount: number;
  riderSwapCoasterCount: number;
}

export interface UnriddenYield {
  operatingTotal: number;
  unriddenTotal: number;
  unriddenWorldClass: number;
  unriddenStandouts: number;
  unriddenByMember: Record<string, number>;
}

export interface CorridorDetourResult {
  isForwardProgress: boolean;
  projectionRatio: number;
  crossTrackMiles: number;
  addedDetourMinutes: number;
  isValidCorridorStop: boolean;
}

export interface GeofenceDetectionResult {
  activeParkGeofenceId: string | null;
  nearbyCoasterId: string | null;
  distanceToParkMiles: number | null;
}

export type TripWarningSeverity = 'info' | 'warning' | 'error';

export interface TripAuditWarning {
  day_number: number;
  type:
    | 'DRIVE_CEILING_EXCEEDED'
    | 'EXTRAPOLATED_CALENDAR'
    | 'COMBINED_FATIGUE_EXCEEDED'
    | 'DOUBLE_HEADER_OVERLOAD'
    | 'DOUBLE_HEADER_TRANSIT_EXCEEDED'
    | 'BLACKLISTED_BRAND_DETECTED';
  severity: TripWarningSeverity;
  message: string;
}

export interface TripDayMetric {
  day_number: number;
  totalDriveHours: number;
  totalParkHours: number;
  combinedHours: number;
  parkClassifications: Array<{
    park_id: string;
    name: string;
    durationHours: number;
    classification: VisitClassification;
  }>;
}

export interface TripAuditResult {
  isValid: boolean;
  warnings: TripAuditWarning[];
  dayMetrics: TripDayMetric[];
}

export interface ParkCompletionStats {
  operatingCount: number;
  bothRiddenCount: number;
  memberRiddenCounts: Record<string, number>;
  completionPct: number;
}

export interface CreditStats {
  userCount: number;
  wifeCount: number;
  bothCount: number;
  memberCounts: Record<string, number>;
  totalOperatingCoasters: number;
  parkCompletionById: Record<string, ParkCompletionStats>;
}
