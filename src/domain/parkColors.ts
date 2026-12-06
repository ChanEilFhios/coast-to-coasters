import type { ExploreParkItem } from './exploreFilters';
import type { MapColorMode, Park, VisitLengthFilter } from './types';

export interface PinColorSpec {
  label: string;
  fill: string;
  stroke: string;
}

export interface ChainColorSpec extends PinColorSpec {
  chain: string;
}

export interface MapLegendEntry extends PinColorSpec {
  count: number;
}

export interface ChainLegendEntry extends ChainColorSpec {
  count: number;
}

const CHAIN_COLOR_MAP: Record<string, ChainColorSpec> = {
  'six flags': {
    chain: 'Six Flags',
    label: 'Six Flags',
    fill: '#2563eb',
    stroke: '#93c5fd',
  },
  herschend: {
    chain: 'Herschend',
    label: 'Herschend',
    fill: '#f59e0b',
    stroke: '#fde68a',
  },
  'ib parks': {
    chain: 'IB Parks',
    label: 'IB Parks',
    fill: '#a855f7',
    stroke: '#e9d5ff',
  },
  independent: {
    chain: 'Independent',
    label: 'Independent',
    fill: '#f43f5e',
    stroke: '#fecdd3',
  },
};

const DURATION_COLOR_SPECS: Record<VisitLengthFilter, PinColorSpec> = {
  half_day: { label: 'Half-Day (≤ 4.5h)', fill: '#10b981', stroke: '#a7f3d0' },
  single_day: { label: 'Single Day (5–8.5h)', fill: '#0ea5e9', stroke: '#bae6fd' },
  full_day: { label: 'Full Day (9–12h)', fill: '#f59e0b', stroke: '#fde68a' },
  multi_day: { label: 'Multi-Day (12h+)', fill: '#f43f5e', stroke: '#fecdd3' },
};

const PASS_SPECS = {
  fastLane: { label: 'Pass + Fast Lane', fill: '#f59e0b', stroke: '#fef08a' },
  admission: { label: 'Pass Covered', fill: '#2563eb', stroke: '#93c5fd' },
  none: { label: 'Separate Ticket', fill: '#64748b', stroke: '#cbd5e1' },
} as const;

const VISITED_SPECS = {
  complete: { label: '100% Coasters', fill: '#10b981', stroke: '#a7f3d0' },
  visited: { label: 'Visited', fill: '#8b5cf6', stroke: '#ddd6fe' },
  unvisited: { label: 'Unvisited', fill: '#64748b', stroke: '#cbd5e1' },
} as const;

export function getParkChainColor(chain: string): ChainColorSpec {
  const trimmed = chain.trim();
  const normalized = trimmed.toLowerCase();
  const matched = CHAIN_COLOR_MAP[normalized];
  if (matched) return matched;

  const fallbackLabel = trimmed || 'Other';
  return {
    chain: fallbackLabel,
    label: fallbackLabel,
    fill: '#38bdf8',
    stroke: '#bae6fd',
  };
}

export function buildChainLegend(parks: Park[]): ChainLegendEntry[] {
  const grouped = new Map<string, ChainLegendEntry>();

  for (const park of parks) {
    const spec = getParkChainColor(park.chain);
    const key = spec.label.toLowerCase();
    const existing = grouped.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      grouped.set(key, { ...spec, count: 1 });
    }
  }

  return Array.from(grouped.values()).sort(
    (a, b) => b.count - a.count || a.label.localeCompare(b.label)
  );
}

export function resolveParkPinColor(item: ExploreParkItem, colorBy: MapColorMode): PinColorSpec {
  if (colorBy === 'duration') {
    return DURATION_COLOR_SPECS[item.visitTier];
  }
  if (colorBy === 'pass') {
    if (item.passPrivileges.hasPassAdmission && item.passPrivileges.includesFastLane) {
      return PASS_SPECS.fastLane;
    }
    if (item.passPrivileges.hasPassAdmission) {
      return PASS_SPECS.admission;
    }
    return PASS_SPECS.none;
  }
  if (colorBy === 'visited') {
    if (item.operatingCoasterCount > 0 && item.completionPct >= 100) {
      return VISITED_SPECS.complete;
    }
    if (item.hasAnyVisit) {
      return VISITED_SPECS.visited;
    }
    return VISITED_SPECS.unvisited;
  }
  return getParkChainColor(item.park.chain);
}

export function buildMapLegend(items: ExploreParkItem[], colorBy: MapColorMode): MapLegendEntry[] {
  if (colorBy === 'chain') {
    return buildChainLegend(items.map((item) => item.park));
  }

  const orderedSpecs: PinColorSpec[] =
    colorBy === 'duration'
      ? [
          DURATION_COLOR_SPECS.half_day,
          DURATION_COLOR_SPECS.single_day,
          DURATION_COLOR_SPECS.full_day,
          DURATION_COLOR_SPECS.multi_day,
        ]
      : colorBy === 'pass'
        ? [PASS_SPECS.fastLane, PASS_SPECS.admission, PASS_SPECS.none]
        : [VISITED_SPECS.complete, VISITED_SPECS.visited, VISITED_SPECS.unvisited];

  const counts = new Map<string, number>();
  for (const item of items) {
    const spec = resolveParkPinColor(item, colorBy);
    counts.set(spec.label, (counts.get(spec.label) ?? 0) + 1);
  }

  return orderedSpecs
    .map((spec) => ({ ...spec, count: counts.get(spec.label) ?? 0 }))
    .filter((entry) => entry.count > 0);
}

export function countOperatingCoasters(park: Park): number {
  let count = 0;
  for (const coaster of park.coasters) {
    if (coaster.status === 'operating') count += 1;
  }
  return count;
}
