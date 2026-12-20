import type {
  CreditStats,
  ParkBaselineResult,
  ParkCompletionStats,
  PassPrivileges,
  UnriddenYield,
  VisitClassification,
} from './mathTypes';
import type {
  CrowdLevel,
  CreditScope,
  FastpassStrategy,
  Household,
  HouseholdCreditsMap,
  Park,
  PartyComposition,
  PartyPace,
  SeasonPass,
  TouringStyle,
  TypicalWaitTier,
} from './types';

const TYPICAL_WAIT_MINUTES: Record<TypicalWaitTier, number> = {
  high: 50,
  moderate: 30,
  low: 15,
};

const STYLE_MULTIPLIERS: Record<TouringStyle, number> = {
  credit_run: 0.65,
  balanced: 1.0,
  completionist: 1.35,
};

const PACE_MULTIPLIERS: Record<PartyPace, number> = {
  agile_adults: 1.0,
  relaxed_cruisers: 1.2,
  stroller_family: 1.3,
};

const FASTPASS_MULTIPLIERS: Record<FastpassStrategy, number> = {
  express: 0.55,
  standby: 1.0,
};

const CROWD_MULTIPLIERS: Record<CrowdLevel, number> = {
  weekday_offpeak: 0.8,
  typical_weekend: 1.0,
  peak_saturday: 1.25,
};

export interface BaselineCalculationOptions {
  touringStyle?: TouringStyle;
  partyPace?: PartyPace;
  fastpassStrategy?: FastpassStrategy;
  crowdLevel?: CrowdLevel;
  creditScope?: CreditScope;
  partyComposition?: PartyComposition | null;
  neverAgainCoasterIds?: Set<string>;
  riddenCoasterIds?: Set<string>;
}

export function classifyVisitDuration(durationHours: number): VisitClassification {
  if (durationHours <= 4.5) return 'Half-Day Squeeze (≤ 4.5h)';
  if (durationHours <= 8.5) return 'Solid Single Day (5–8.5h)';
  if (durationHours <= 12.0) return 'Full-Throttle Day (9–12h)';
  return 'Mandatory Multi-Day Anchor (12h+)';
}

const EMPTY_PASS_PRIVILEGES: PassPrivileges = {
  hasPassAdmission: false, includesParking: false, includesDining: false,
  includesFastLane: false, diningExcluded: false, fastLaneExcluded: false,
};

export function countOperatingCoasters(park: Park): number {
  return park.coasters.reduce((n, c) => (c.status === 'operating' ? n + 1 : n), 0);
}

export function countWorldClassCoasters(park: Park): number {
  return park.coasters.reduce((n, c) => (c.status === 'operating' && c.tier === 'world_class' ? n + 1 : n), 0);
}

export function getHouseholdNeverAgainIds(household: Household): Set<string> {
  const ids = new Set<string>();
  const firstUid = household.members[0]?.uid;
  if (!firstUid) return ids;
  for (const [coasterId, entry] of Object.entries(household.credits[firstUid] ?? {})) {
    if (entry.never_again && household.members.every((m) => household.credits[m.uid]?.[coasterId]?.never_again)) {
      ids.add(coasterId);
    }
  }
  return ids;
}

export function evaluatePassPrivilegesForPark(
  park: Park | null | undefined,
  activeSeasonPasses: SeasonPass[] = []
): PassPrivileges {
  if (!park) return EMPTY_PASS_PRIVILEGES;
  const parkChain = park.chain.trim().toLowerCase();
  let best: PassPrivileges | null = null;
  let bestScore = -1;

  for (const pass of activeSeasonPasses) {
    if (pass.chain.trim().toLowerCase() !== parkChain) continue;
    const diningExcluded = pass.dining_excluded_park_ids.includes(park.id);
    const fastLaneExcluded = pass.fastlane_excluded_park_ids.includes(park.id);
    const priv: PassPrivileges = {
      hasPassAdmission: true,
      passTier: pass.pass_tier,
      includesParking: pass.includes_parking,
      includesDining: pass.includes_all_park_dining && !diningExcluded,
      includesFastLane: pass.includes_all_park_fastlane && !fastLaneExcluded,
      diningExcluded,
      fastLaneExcluded,
    };
    const score =
      (priv.includesFastLane ? 4 : 0) +
      (priv.includesDining ? 2 : 0) +
      (priv.includesParking ? 1 : 0) +
      pass.valid_year / 10000;
    if (score > bestScore) {
      best = priv;
      bestScore = score;
    }
  }
  return best ?? EMPTY_PASS_PRIVILEGES;
}

export function calculateParkBaselineHours(
  park: Park,
  options: BaselineCalculationOptions = {}
): ParkBaselineResult {
  const {
    touringStyle = 'balanced', partyPace = 'agile_adults',
    fastpassStrategy = 'standby', crowdLevel = 'typical_weekend', creditScope = 'all_operating',
    partyComposition = null, neverAgainCoasterIds = new Set<string>(), riddenCoasterIds = new Set<string>(),
  } = options;

  const activeCoasters = park.coasters.filter((c) => {
    if (c.status !== 'operating') return false;
    if (neverAgainCoasterIds.has(c.id)) return false;
    if (creditScope === 'unridden_only' && riddenCoasterIds.has(c.id)) return false;
    return true;
  });
  if (activeCoasters.length === 0) {
    return {
      durationHours: 0, durationMinutes: 0, visitClassification: 'Half-Day Squeeze (≤ 4.5h)',
      activeCoasterCount: 0, eligibleChildCoasterCount: 0, riderSwapCoasterCount: 0,
    };
  }

  const childHeight = partyComposition && partyComposition.children > 0 ? partyComposition.min_child_height_inches : null;
  const riderSwapEnabled = Boolean(childHeight !== null && partyComposition?.rider_swap_enabled);
  let eligibleChildCoasterCount = 0;
  let riderSwapCoasterCount = 0;

  const rawRideMinutes = activeCoasters.reduce((sum, coaster) => {
    const waitMinutes = TYPICAL_WAIT_MINUTES[coaster.typical_wait];
    let riderSwapPenalty = 0;
    if (childHeight !== null) {
      if (childHeight >= (coaster.min_height_inches ?? 48)) eligibleChildCoasterCount += 1;
      else if (riderSwapEnabled && coaster.audience !== 'kiddie') { riderSwapPenalty = 25; riderSwapCoasterCount += 1; }
    } else {
      eligibleChildCoasterCount += 1;
    }
    return sum + waitMinutes + riderSwapPenalty;
  }, 0);

  const totalMinutes = Math.round(
    (rawRideMinutes + 90) *
      STYLE_MULTIPLIERS[touringStyle] *
      PACE_MULTIPLIERS[partyPace] *
      FASTPASS_MULTIPLIERS[fastpassStrategy] *
      CROWD_MULTIPLIERS[crowdLevel]
  );
  const durationHours = Number((totalMinutes / 60).toFixed(1));
  return {
    durationHours, durationMinutes: totalMinutes, visitClassification: classifyVisitDuration(durationHours),
    activeCoasterCount: activeCoasters.length, eligibleChildCoasterCount, riderSwapCoasterCount,
  };
}

export function calculateUnriddenYield(
  park: Park,
  householdCredits: HouseholdCreditsMap = {},
  memberUids: string[] = []
): UnriddenYield {
  const operatingCoasters = park.coasters.filter((c) => c.status === 'operating');
  const effectiveUids = memberUids.length > 0 ? memberUids : Object.keys(householdCredits);

  const isRiddenByAll = (coasterId: string): boolean => {
    if (effectiveUids.length === 0) return false;
    return effectiveUids.every((uid) => {
      const entry = householdCredits[uid]?.[coasterId];
      return Boolean(entry?.never_again) || (entry?.rides.length ?? 0) > 0;
    });
  };

  let unriddenTotal = 0;
  let unriddenWorldClass = 0;
  let unriddenStandouts = 0;

  for (const coaster of operatingCoasters) {
    if (!isRiddenByAll(coaster.id)) {
      unriddenTotal += 1;
      if (coaster.tier === 'world_class') unriddenWorldClass += 1;
      if (coaster.tier === 'standout') unriddenStandouts += 1;
    }
  }

  const unriddenByMember: Record<string, number> = {};
  for (const uid of effectiveUids) {
    unriddenByMember[uid] = operatingCoasters.filter((coaster) => {
      const entry = householdCredits[uid]?.[coaster.id];
      const hasRidden = (entry?.rides.length ?? 0) > 0;
      return !hasRidden && !entry?.never_again;
    }).length;
  }

  return {
    operatingTotal: operatingCoasters.length,
    unriddenTotal,
    unriddenWorldClass,
    unriddenStandouts,
    unriddenByMember,
  };
}

export function computeCreditStats(parks: Park[], household: Household): CreditStats {
  const memberCounts: Record<string, number> = {};
  for (const m of household.members) {
    memberCounts[m.uid] = 0;
  }

  let bothCount = 0;
  let totalOperatingCoasters = 0;
  const parkCompletionById: Record<string, ParkCompletionStats> = {};

  for (const park of parks) {
    const operatingCoasters = park.coasters.filter((c) => c.status === 'operating');
    totalOperatingCoasters += operatingCoasters.length;

    let parkBothRidden = 0;
    const parkMemberRidden: Record<string, number> = {};
    for (const m of household.members) {
      parkMemberRidden[m.uid] = 0;
    }

    for (const coaster of park.coasters) {
      let riddenByAllMembers = household.members.length > 0;
      const isOperating = coaster.status === 'operating';
      for (const m of household.members) {
        const entry = household.credits[m.uid]?.[coaster.id];
        const hasRidden = (entry?.rides.length ?? 0) > 0;
        if (hasRidden) {
          memberCounts[m.uid] = (memberCounts[m.uid] ?? 0) + 1;
          if (isOperating) {
            parkMemberRidden[m.uid] = (parkMemberRidden[m.uid] ?? 0) + 1;
          }
        } else {
          riddenByAllMembers = false;
        }
      }
      if (riddenByAllMembers) {
        bothCount += 1;
        if (isOperating) {
          parkBothRidden += 1;
        }
      }
    }

    parkCompletionById[park.id] = {
      operatingCount: operatingCoasters.length,
      bothRiddenCount: parkBothRidden,
      memberRiddenCounts: parkMemberRidden,
      completionPct:
        operatingCoasters.length > 0
          ? Math.round((parkBothRidden / operatingCoasters.length) * 100)
          : 0,
    };
  }

  const primaryUid = household.members[0]?.uid ?? '';
  const partnerUid = household.members[1]?.uid ?? '';

  return {
    userCount: memberCounts[primaryUid] ?? 0,
    wifeCount: memberCounts[partnerUid] ?? 0,
    bothCount,
    memberCounts,
    totalOperatingCoasters,
    parkCompletionById,
  };
}
