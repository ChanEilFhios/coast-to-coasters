import type {
  CreditStats,
  ParkBaselineResult,
  ParkCompletionStats,
  PassPrivileges,
  UnriddenYield,
  VisitClassification,
} from './mathTypes';
import type {
  FastpassStrategy,
  Household,
  HouseholdCreditsMap,
  Park,
  PartyComposition,
  PartyPace,
  PrestigeTier,
  SeasonPass,
  TouringStyle,
} from './types';

const PRESTIGE_TIER_MINUTES: Record<PrestigeTier, number> = {
  anchor: 50,
  headliner: 30,
  supporting: 30,
  kiddie: 15,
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

export interface BaselineCalculationOptions {
  touringStyle?: TouringStyle;
  partyPace?: PartyPace;
  fastpassStrategy?: FastpassStrategy;
  partyComposition?: PartyComposition | null;
  neverAgainCoasterIds?: Set<string>;
}

export function classifyVisitDuration(durationHours: number): VisitClassification {
  if (durationHours <= 4.5) return 'Half-Day Squeeze (≤ 4.5h)';
  if (durationHours <= 8.5) return 'Solid Single Day (5–8.5h)';
  if (durationHours <= 12.0) return 'Full-Throttle Day (9–12h)';
  return 'Mandatory Multi-Day Anchor (12h+)';
}

export function evaluatePassPrivilegesForPark(
  park: Park | null | undefined,
  activeSeasonPasses: SeasonPass[] = []
): PassPrivileges {
  const empty: PassPrivileges = {
    hasPassAdmission: false,
    includesParking: false,
    includesDining: false,
    includesFastLane: false,
    diningExcluded: false,
    fastLaneExcluded: false,
  };
  if (!park) return empty;

  const matchingPass = activeSeasonPasses.find(
    (pass) => pass.chain.toLowerCase() === park.chain.toLowerCase()
  );
  if (!matchingPass) return empty;

  const diningExcluded = matchingPass.dining_excluded_park_ids.includes(park.id);
  const fastLaneExcluded = matchingPass.fastlane_excluded_park_ids.includes(park.id);

  return {
    hasPassAdmission: true,
    passTier: matchingPass.pass_tier,
    includesParking: matchingPass.includes_parking,
    includesDining: matchingPass.includes_all_park_dining && !diningExcluded,
    includesFastLane: matchingPass.includes_all_park_fastlane && !fastLaneExcluded,
    diningExcluded,
    fastLaneExcluded,
  };
}

export function calculateParkBaselineHours(
  park: Park,
  options: BaselineCalculationOptions = {}
): ParkBaselineResult {
  const {
    touringStyle = 'balanced',
    partyPace = 'agile_adults',
    fastpassStrategy = 'standby',
    partyComposition = null,
    neverAgainCoasterIds = new Set<string>(),
  } = options;

  const activeCoasters = park.coasters.filter(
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

  const childHeight =
    partyComposition && partyComposition.children > 0
      ? partyComposition.min_child_height_inches
      : null;
  const riderSwapEnabled = Boolean(childHeight !== null && partyComposition?.rider_swap_enabled);

  let eligibleChildCoasterCount = 0;
  let riderSwapCoasterCount = 0;

  const rawRideMinutes = activeCoasters.reduce((sum, coaster) => {
    const tierMinutes = PRESTIGE_TIER_MINUTES[coaster.prestige_tier];
    const capacityPenalty = coaster.capacity_tier === 'Low' ? 20 : 0;

    let riderSwapPenalty = 0;
    if (childHeight !== null) {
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
  const totalMinutes = Math.round(
    (rawRideMinutes + baseBufferMinutes) *
      STYLE_MULTIPLIERS[touringStyle] *
      PACE_MULTIPLIERS[partyPace] *
      FASTPASS_MULTIPLIERS[fastpassStrategy]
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
  let unriddenAnchors = 0;
  let unriddenHeadliners = 0;

  for (const coaster of operatingCoasters) {
    if (!isRiddenByAll(coaster.id)) {
      unriddenTotal += 1;
      if (coaster.prestige_tier === 'anchor') unriddenAnchors += 1;
      if (coaster.prestige_tier === 'headliner') unriddenHeadliners += 1;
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
    unriddenAnchors,
    unriddenHeadliners,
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
