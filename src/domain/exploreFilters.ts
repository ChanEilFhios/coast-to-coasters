import { estimateRoadDrive } from './geoMath';
import type { ParkBaselineResult, RoadDriveEstimate } from './mathTypes';
import {
  calculateParkBaselineHours,
  countOperatingCoasters,
  countWorldClassCoasters,
  getHouseholdNeverAgainIds,
  resolveEffectiveVisitDays,
  visitDaysToFilterTier,
} from './pacingMath';
import type { Coaster, Household, Park, RecommendedVisitDays, VisitLengthFilter } from './types';

export interface ExploreFilters {
  q?: string;
  chain?: string;
  maxDriveHours?: number;
  visitLength?: VisitLengthFilter;
}

export interface MatchedCoasterHit {
  coaster: Coaster;
  matchedFormerName?: string;
}

export interface ExploreParkItem {
  park: Park;
  drive: RoadDriveEstimate;
  baseline: ParkBaselineResult;
  effectiveVisitDays: RecommendedVisitDays;
  visitTier: VisitLengthFilter;
  operatingCoasterCount: number;
  worldClassCount: number;
  bothRiddenCount: number;
  completionPct: number;
  hasAnyVisit: boolean;
  matchedCoasters: MatchedCoasterHit[];
}

export function getVisitLengthTier(durationHours: number): VisitLengthFilter {
  if (durationHours <= 4.5) return 'half_day';
  if (durationHours <= 12.0) return 'full_day';
  if (durationHours <= 20.0) return 'two_days';
  return 'three_days';
}

export function buildExploreParkItems(parks: Park[], household: Household): ExploreParkItem[] {
  const memberUids = household.members.map((m) => m.uid);
  const neverAgainCoasterIds = getHouseholdNeverAgainIds(household);

  return parks
    .map((park): ExploreParkItem => {
      const drive = estimateRoadDrive(household.home_base.coordinates, park.coordinates);
      const baseline = calculateParkBaselineHours(park, {
        touringStyle: household.preferences.default_pacing_style,
        partyPace: household.preferences.party_transit_pace,
        neverAgainCoasterIds,
      });

      const effectiveVisitDays = resolveEffectiveVisitDays(
        park.recommended_days,
        household.preferences.default_pacing_style
      );
      const operatingCount = countOperatingCoasters(park);
      const worldClassCount = countWorldClassCoasters(park);
      const operatingCoasters = park.coasters.filter((c) => c.status === 'operating');
      let bothRiddenCount = 0;
      for (const coaster of operatingCoasters) {
        if (
          memberUids.length > 0 &&
          memberUids.every((uid) => (household.credits[uid]?.[coaster.id]?.rides.length ?? 0) > 0)
        ) {
          bothRiddenCount += 1;
        }
      }

      const hasAnyVisit = park.coasters.some((coaster) =>
        memberUids.some((uid) => (household.credits[uid]?.[coaster.id]?.rides.length ?? 0) > 0)
      );

      return {
        park,
        drive,
        baseline,
        effectiveVisitDays,
        visitTier: visitDaysToFilterTier(effectiveVisitDays),
        operatingCoasterCount: operatingCount,
        worldClassCount,
        bothRiddenCount,
        completionPct:
          operatingCount > 0
            ? Math.round((bothRiddenCount / operatingCount) * 100)
            : 0,
        hasAnyVisit,
        matchedCoasters: [],
      };
    })
    .sort((a, b) => a.drive.driveMinutes - b.drive.driveMinutes || a.park.name.localeCompare(b.park.name));
}

function matchCoasters(park: Park, query: string): MatchedCoasterHit[] {
  const hits: MatchedCoasterHit[] = [];
  for (const coaster of park.coasters) {
    if (coaster.name.toLowerCase().includes(query)) {
      hits.push({ coaster });
      continue;
    }
    const formerMatch = coaster.former_names.find((name) => name.toLowerCase().includes(query));
    if (formerMatch) {
      hits.push({ coaster, matchedFormerName: formerMatch });
    }
  }
  return hits;
}

function matchesParkMetadata(park: Park, query: string): boolean {
  return (
    park.name.toLowerCase().includes(query) ||
    park.city.toLowerCase().includes(query) ||
    park.state.toLowerCase().includes(query) ||
    park.chain.toLowerCase().includes(query) ||
    park.former_names.some((name) => name.toLowerCase().includes(query))
  );
}

export function filterExploreParkItems(
  items: ExploreParkItem[],
  filters: ExploreFilters
): ExploreParkItem[] {
  const query = filters.q?.trim().toLowerCase() ?? '';
  const chainFilter = filters.chain?.trim().toLowerCase() ?? '';
  const maxDrive =
    typeof filters.maxDriveHours === 'number' &&
    Number.isFinite(filters.maxDriveHours) &&
    filters.maxDriveHours > 0
      ? filters.maxDriveHours
      : null;

  const filtered: ExploreParkItem[] = [];

  for (const item of items) {
    if (chainFilter && item.park.chain.trim().toLowerCase() !== chainFilter) continue;
    if (maxDrive !== null && item.drive.driveHours > maxDrive) continue;
    if (filters.visitLength && item.visitTier !== filters.visitLength) continue;

    if (!query) {
      filtered.push(item.matchedCoasters.length > 0 ? { ...item, matchedCoasters: [] } : item);
      continue;
    }

    const coasterHits = matchCoasters(item.park, query);
    if (matchesParkMetadata(item.park, query) || coasterHits.length > 0) {
      filtered.push({ ...item, matchedCoasters: coasterHits });
    }
  }

  return filtered;
}

export function getAvailableChains(parks: Park[]): string[] {
  const counts = new Map<string, { label: string; count: number }>();
  for (const park of parks) {
    const label = park.chain.trim() || 'Other';
    const key = label.toLowerCase();
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(key, { label, count: 1 });
    }
  }
  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .map((entry) => entry.label);
}

export interface SelectedExploreResult {
  item: ExploreParkItem | undefined;
  isOutsideFilter: boolean;
}

export function resolveSelectedParkItem(
  filteredItems: ExploreParkItem[],
  allItems: ExploreParkItem[],
  selectedSlug: string | undefined
): SelectedExploreResult {
  if (!selectedSlug) {
    return { item: undefined, isOutsideFilter: false };
  }
  const matched = filteredItems.find((entry) => entry.park.slug === selectedSlug);
  if (matched) {
    return { item: matched, isOutsideFilter: false };
  }
  const fallback = allItems.find((entry) => entry.park.slug === selectedSlug);
  return { item: fallback, isOutsideFilter: Boolean(fallback) };
}

export function resolveOverlapCycleTarget(
  clusterIds: string[],
  clickedId: string,
  currentSelectedId: string | undefined
): string {
  if (clusterIds.length <= 1) {
    return clusterIds[0] ?? clickedId;
  }
  if (currentSelectedId !== undefined) {
    const activeIdx = clusterIds.indexOf(currentSelectedId);
    if (activeIdx >= 0) {
      return clusterIds[(activeIdx + 1) % clusterIds.length] ?? clickedId;
    }
  }
  return clusterIds.includes(clickedId) ? clickedId : (clusterIds[0] ?? clickedId);
}
