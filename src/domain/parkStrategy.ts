import type { SisterParkSummary } from './mathTypes';
import type { Coaster, CoasterTier, Household, NightRideTier, Park, RideEntry, ShadeRating } from './types';

export interface SisterParkItem extends SisterParkSummary {
  slug: string;
  isOutsideFilter: boolean;
}

export interface ParsedParkIntel {
  vibeMarkdown: string;
  lineupSummary: string;
  ropeDropMarkdown: string;
  shadeMarkdown: string;
  shadeRatingTier: ShadeRating | null;
  diningMarkdown: string;
  lodgingMarkdown: string;
  otherNotesMarkdown: string;
}

export interface ParsedCoasterProfile {
  highlight: string;
  rideProfile: string | null;
  pedigree: string | null;
  operations: string | null;
  statusNote: string | null;
  historicalStatus: string | null;
  otherNotes: string | null;
  nightRideTier: NightRideTier;
  isNightRideNotable: boolean;
}

export interface SortedParkCoasters {
  operating: Coaster[];
  temporarilyClosed: Coaster[];
  defunct: Coaster[];
}

export interface MemberCoasterCreditSummary {
  uid: string;
  displayName: string;
  rideCount: number;
  rides: RideEntry[];
  hasNightRide: boolean;
  neverAgain: boolean;
  notes: string;
}

export interface GroupedRideDateRow {
  date: string;
  hasDay: boolean;
  hasNight: boolean;
  hasUnspecified: boolean;
}

export function groupRidesByDate(rides: RideEntry[]): GroupedRideDateRow[] {
  const byDate = new Map<string, GroupedRideDateRow>();
  for (const ride of rides) {
    const existing = byDate.get(ride.date);
    if (existing) {
      if (ride.time_of_day === 'day') existing.hasDay = true;
      else if (ride.time_of_day === 'night') existing.hasNight = true;
      else existing.hasUnspecified = true;
    } else {
      byDate.set(ride.date, {
        date: ride.date,
        hasDay: ride.time_of_day === 'day',
        hasNight: ride.time_of_day === 'night',
        hasUnspecified: ride.time_of_day === 'unspecified',
      });
    }
  }
  return Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date));
}

export function orderRideDateRows(
  rows: GroupedRideDateRow[],
  pinnedDates: string[]
): GroupedRideDateRow[] {
  if (pinnedDates.length === 0) return rows;
  const byDate = new Map(rows.map((row) => [row.date, row]));
  const pinnedRows: GroupedRideDateRow[] = [];
  const seen = new Set<string>();
  for (const date of pinnedDates) {
    const match = byDate.get(date);
    if (match && !seen.has(date)) {
      pinnedRows.push(match);
      seen.add(date);
    }
  }
  const rest = rows.filter((row) => !seen.has(row.date));
  return [...pinnedRows, ...rest];
}

export function formatLocalDateIso(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export interface CoasterHouseholdSummary {
  members: MemberCoasterCreditSummary[];
  bothRidden: boolean;
  anyRidden: boolean;
  anyNeverAgain: boolean;
  allNeverAgain: boolean;
  hasAnyNotes: boolean;
}

const COASTER_TIER_ORDER: Record<CoasterTier, number> = {
  world_class: 0,
  standout: 1,
  solid: 2,
  filler: 3,
};

export function resolveParkIntel(park: Park): ParsedParkIntel {
  return {
    vibeMarkdown: park.overview.trim(),
    lineupSummary: park.lineup_summary.trim(),
    ropeDropMarkdown: park.rope_drop_strategy.trim(),
    shadeMarkdown: park.shade_and_heat_notes.trim(),
    shadeRatingTier: park.shade_rating ?? null,
    diningMarkdown: park.dining.overview.trim(),
    lodgingMarkdown: park.lodging_and_area.trim(),
    otherNotesMarkdown: park.other_notes.trim(),
  };
}

export function parseCoasterProfile(coaster: Coaster): ParsedCoasterProfile {
  const elements = coaster.ride_profile.trim() || null;
  const pedigree = coaster.records_and_pedigree.trim() || null;
  const operations = coaster.operations_notes.trim() || null;
  const historicalStatus = coaster.status_note.trim() || null;
  const otherNotes = coaster.other_notes.trim() || null;

  const combinedText = [elements, pedigree, operations, otherNotes]
    .filter(Boolean)
    .join(' ');

  return {
    highlight: elements ?? pedigree ?? coaster.type,
    rideProfile: elements,
    pedigree,
    operations,
    statusNote: historicalStatus,
    historicalStatus,
    otherNotes,
    nightRideTier: coaster.night_ride_tier,
    isNightRideNotable:
      coaster.night_ride_tier === 'legendary' ||
      coaster.night_ride_tier === 'great' ||
      /\bnight\s+ride/i.test(combinedText),
  };
}

export function sortParkCoasters(
  coasters: Coaster[],
  matchedCoasterIds: Set<string> = new Set<string>()
): SortedParkCoasters {
  const compare = (a: Coaster, b: Coaster): number => {
    const aMatched = matchedCoasterIds.has(a.id) ? 0 : 1;
    const bMatched = matchedCoasterIds.has(b.id) ? 0 : 1;
    if (aMatched !== bMatched) return aMatched - bMatched;

    const tierDiff = COASTER_TIER_ORDER[a.tier] - COASTER_TIER_ORDER[b.tier];
    if (tierDiff !== 0) return tierDiff;

    const aRating = a.consensus_rating ?? -1;
    const bRating = b.consensus_rating ?? -1;
    if (aRating !== bRating) return bRating - aRating;

    return a.name.localeCompare(b.name);
  };

  const operating: Coaster[] = [];
  const temporarilyClosed: Coaster[] = [];
  const defunct: Coaster[] = [];
  for (const coaster of coasters) {
    if (coaster.status === 'operating') operating.push(coaster);
    else if (coaster.status === 'defunct') defunct.push(coaster);
    else temporarilyClosed.push(coaster);
  }

  operating.sort(compare);
  temporarilyClosed.sort(compare);
  defunct.sort(compare);
  return { operating, temporarilyClosed, defunct };
}

export function getHouseholdRiddenByAllIds(household: Household): Set<string> {
  const ids = new Set<string>();
  const firstUid = household.members[0]?.uid;
  if (!firstUid) return ids;
  for (const [coasterId, entry] of Object.entries(household.credits[firstUid] ?? {})) {
    if (
      entry.rides.length > 0 &&
      household.members.every((m) => (household.credits[m.uid]?.[coasterId]?.rides.length ?? 0) > 0)
    ) {
      ids.add(coasterId);
    }
  }
  return ids;
}

export function getCoasterHouseholdSummary(
  coasterId: string,
  household: Household
): CoasterHouseholdSummary {
  const members: MemberCoasterCreditSummary[] = household.members.map((member) => {
    const entry = household.credits[member.uid]?.[coasterId];
    const rides = entry?.rides ?? [];
    return {
      uid: member.uid,
      displayName: member.displayName,
      rideCount: rides.length,
      rides,
      hasNightRide: rides.some((r) => r.time_of_day === 'night'),
      neverAgain: Boolean(entry?.never_again),
      notes: entry?.notes?.trim() ?? '',
    };
  });

  const bothRidden = members.length > 0 && members.every((m) => m.rideCount > 0);
  const anyRidden = members.some((m) => m.rideCount > 0);
  const anyNeverAgain = members.some((m) => m.neverAgain);
  const allNeverAgain = members.length > 0 && members.every((m) => m.neverAgain);
  const hasAnyNotes = members.some((m) => m.notes.length > 0);

  return { members, bothRidden, anyRidden, anyNeverAgain, allNeverAgain, hasAnyNotes };
}
