import type { SisterParkSummary } from './mathTypes';
import type { Coaster, CoasterTier, Household, NightRideTier, Park, ShadeRating, SimpleVisitDuration } from './types';

export interface SisterParkItem extends SisterParkSummary {
  slug: string;
  isOutsideFilter: boolean;
}

export type ShadeRatingTier = ShadeRating;

export interface ParsedParkIntel {
  vibeMarkdown: string;
  lineupSummary: string;
  ropeDropMarkdown: string;
  shadeMarkdown: string;
  shadeRatingTier: ShadeRatingTier | null;
  diningMarkdown: string;
  lodgingMarkdown: string;
  otherNotesMarkdown: string;
  extraSections: Array<{ heading: string; markdown: string }>;
  catalogClassification: string | null;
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
  hasNightRide: boolean;
  neverAgain: boolean;
  notes: string;
}

export interface CoasterHouseholdSummary {
  members: MemberCoasterCreditSummary[];
  bothRidden: boolean;
  anyRidden: boolean;
  anyNeverAgain: boolean;
  allNeverAgain: boolean;
  hasAnyNotes: boolean;
}

const SHADE_TIER_LINE_RE = /^[-*]\s+\*\*Shade Rating\*\*:\s*(Excellent|Good|Moderate|Poor|Indoor)\b/i;
const VISIT_CLASS_LINE_RE = /^[-*]\s+\*\*Visit Classification\*\*:\s*(.+)$/i;
const LABELED_BULLET_RE = /^[-*]\s+\*\*([^*]+)\*\*:\s*(.+)$/;

const SHADE_TIER_CANONICAL: Record<string, ShadeRatingTier> = {
  excellent: 'Excellent', good: 'Good', moderate: 'Moderate', poor: 'Poor', indoor: 'Indoor',
};
const COASTER_TIER_ORDER: Record<CoasterTier, number> = {
  world_class: 0, standout: 1, solid: 2, filler: 3,
};

function appendMarkdown(existing: string, next: string): string {
  if (!next) return existing;
  return existing ? `${existing}\n\n${next}` : next;
}

export function parseParkIntel(markdown: string): ParsedParkIntel {
  const result: ParsedParkIntel = {
    vibeMarkdown: '', lineupSummary: '', ropeDropMarkdown: '', shadeMarkdown: '', shadeRatingTier: null,
    diningMarkdown: '', lodgingMarkdown: '', otherNotesMarkdown: '', extraSections: [], catalogClassification: null,
  };

  if (!markdown.trim()) return result;

  const lines = markdown.split(/\r?\n/);
  const sections: Array<{ heading: string | null; lines: string[] }> = [];
  let current: { heading: string | null; lines: string[] } = { heading: null, lines: [] };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith('### ')) {
      if (current.heading !== null || current.lines.some((line) => line.trim().length > 0)) {
        sections.push(current);
      }
      current = { heading: trimmed.replace(/^###\s+/, '').trim(), lines: [] };
    } else {
      current.lines.push(rawLine);
    }
  }
  if (current.heading !== null || current.lines.some((line) => line.trim().length > 0)) {
    sections.push(current);
  }

  for (const section of sections) {
    const heading = section.heading;
    const rawBody = section.lines.join('\n').trim();
    if (!heading) {
      if (rawBody) result.vibeMarkdown = appendMarkdown(result.vibeMarkdown, rawBody);
      continue;
    }
    if (/overview|vibe|why\s+(?:you\s+should\s+)?visit/i.test(heading)) {
      result.vibeMarkdown = appendMarkdown(result.vibeMarkdown, rawBody);
      continue;
    }
    if (/rope.?drop|touring/i.test(heading)) {
      result.ropeDropMarkdown = appendMarkdown(result.ropeDropMarkdown, rawBody);
      continue;
    }
    if (/shade|heat|topography/i.test(heading)) {
      const keptLines: string[] = [];
      for (const line of section.lines) {
        const trimmed = line.trim();
        const shadeMatch = trimmed.match(SHADE_TIER_LINE_RE);
        if (shadeMatch?.[1] && result.shadeRatingTier === null) {
          result.shadeRatingTier = SHADE_TIER_CANONICAL[shadeMatch[1].toLowerCase()] ?? null;
        }
        const classMatch = trimmed.match(VISIT_CLASS_LINE_RE);
        if (classMatch?.[1]) { result.catalogClassification = classMatch[1].trim(); continue; }
        keptLines.push(line);
      }
      result.shadeMarkdown = appendMarkdown(result.shadeMarkdown, keptLines.join('\n').trim());
      continue;
    }
    if (/dining|food|gems/i.test(heading)) {
      result.diningMarkdown = appendMarkdown(result.diningMarkdown, rawBody);
      continue;
    }
    if (/lodging|nearby area|stay/i.test(heading)) {
      result.lodgingMarkdown = appendMarkdown(result.lodgingMarkdown, rawBody);
      continue;
    }
    if (rawBody) result.extraSections.push({ heading, markdown: rawBody });
  }

  return result;
}

export function formatSimpleVisitDays(durationHours: number): SimpleVisitDuration {
  if (durationHours <= 4.5) return '1/2 Day';
  if (durationHours <= 12.0) return 'Full Day';
  if (durationHours <= 20.0) return '2 Days';
  return '3 Days';
}

export function resolveParkIntel(park: Park): ParsedParkIntel {
  const legacy = park.intelligence_markdown ? parseParkIntel(park.intelligence_markdown) : null;
  return {
    vibeMarkdown: park.overview.trim() || legacy?.vibeMarkdown || '',
    lineupSummary: park.lineup_summary.trim(),
    ropeDropMarkdown: park.rope_drop_strategy.trim() || legacy?.ropeDropMarkdown || '',
    shadeMarkdown: park.shade_and_heat_notes.trim() || legacy?.shadeMarkdown || '',
    shadeRatingTier: park.shade_rating ?? legacy?.shadeRatingTier ?? null,
    diningMarkdown: park.dining.overview.trim() || legacy?.diningMarkdown || '',
    lodgingMarkdown: park.lodging_and_area.trim() || legacy?.lodgingMarkdown || '',
    otherNotesMarkdown: park.other_notes.trim(),
    extraSections: legacy?.extraSections ?? [],
    catalogClassification: legacy?.catalogClassification ?? null,
  };
}

export function parseCoasterProfile(coaster: Coaster): ParsedCoasterProfile {
  const markdown = coaster.intelligence_markdown ?? '';
  let elements: string | null = coaster.ride_profile.trim() || null;
  let pedigree: string | null = coaster.records_and_pedigree.trim() || null;
  let operations: string | null = coaster.operations_notes.trim() || null;
  let historicalStatus: string | null = coaster.status_note.trim() || null;
  const otherNotes = coaster.other_notes.trim() || null;
  let fallbackLine: string | null = null;

  if (markdown && (!elements || !pedigree || !operations || !historicalStatus)) {
    for (const rawLine of markdown.split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      if (!trimmed) continue;
      const labeled = trimmed.match(LABELED_BULLET_RE);
      if (labeled?.[1] && labeled[2]) {
        const label = labeled[1].trim();
        const value = labeled[2].trim();
        if (/notable elements|ride profile/i.test(label) && !elements) {
          elements = value;
        } else if (/records|pedigree/i.test(label) && !pedigree) {
          pedigree = value;
        } else if (/operations|reliability/i.test(label) && !operations) {
          operations = value;
        } else if (/historical status/i.test(label) && !historicalStatus) {
          historicalStatus = value;
        } else if (!fallbackLine) {
          fallbackLine = value;
        }
      } else if (!fallbackLine) {
        fallbackLine = trimmed.replace(/^[-*]\s+/, '');
      }
    }
  }

  const combinedText = [elements, pedigree, operations, otherNotes, markdown]
    .filter(Boolean)
    .join(' ');

  return {
    highlight: elements ?? pedigree ?? fallbackLine ?? coaster.type,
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
