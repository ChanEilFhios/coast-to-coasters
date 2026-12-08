import type { ExploreParkItem } from './exploreFilters';
import type { MapColorMode, Park, VisitLengthFilter } from './types';

export interface PinColorSpec {
  label: string;
  fill: string;
  stroke: string;
  textColor: string;
  monogram?: string;
}

export interface ChainColorSpec extends PinColorSpec {
  chain: string;
  monogram: string;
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
    monogram: 'SF',
    fill: '#2563eb',
    stroke: '#93c5fd',
    textColor: '#ffffff',
  },
  'enchanted parks': {
    chain: 'Enchanted Parks',
    label: 'Enchanted Parks',
    monogram: 'EP',
    fill: '#0d9488',
    stroke: '#99f6e4',
    textColor: '#ffffff',
  },
  herschend: {
    chain: 'Herschend',
    label: 'Herschend',
    monogram: 'H',
    fill: '#f59e0b',
    stroke: '#fde68a',
    textColor: '#0f172a',
  },
  'ib parks': {
    chain: 'IB Parks',
    label: 'IB Parks',
    monogram: 'IB',
    fill: '#a855f7',
    stroke: '#e9d5ff',
    textColor: '#ffffff',
  },
  'united parks': {
    chain: 'United Parks',
    label: 'United Parks',
    monogram: 'UP',
    fill: '#0284c7',
    stroke: '#bae6fd',
    textColor: '#ffffff',
  },
  'united parks & resorts': {
    chain: 'United Parks',
    label: 'United Parks',
    monogram: 'UP',
    fill: '#0284c7',
    stroke: '#bae6fd',
    textColor: '#ffffff',
  },
  seaworld: {
    chain: 'United Parks',
    label: 'United Parks',
    monogram: 'UP',
    fill: '#0284c7',
    stroke: '#bae6fd',
    textColor: '#ffffff',
  },
  'seaworld parks': {
    chain: 'United Parks',
    label: 'United Parks',
    monogram: 'UP',
    fill: '#0284c7',
    stroke: '#bae6fd',
    textColor: '#ffffff',
  },
  'busch gardens': {
    chain: 'United Parks',
    label: 'United Parks',
    monogram: 'UP',
    fill: '#0284c7',
    stroke: '#bae6fd',
    textColor: '#ffffff',
  },
  disney: {
    chain: 'Disney',
    label: 'Disney',
    monogram: 'D',
    fill: '#4f46e5',
    stroke: '#c7d2fe',
    textColor: '#ffffff',
  },
  'walt disney': {
    chain: 'Disney',
    label: 'Disney',
    monogram: 'D',
    fill: '#4f46e5',
    stroke: '#c7d2fe',
    textColor: '#ffffff',
  },
  universal: {
    chain: 'Universal',
    label: 'Universal',
    monogram: 'U',
    fill: '#0891b2',
    stroke: '#a5f3fc',
    textColor: '#ffffff',
  },
  merlin: {
    chain: 'Merlin / LEGOLAND',
    label: 'Merlin / LEGOLAND',
    monogram: 'LL',
    fill: '#ea580c',
    stroke: '#fed7aa',
    textColor: '#ffffff',
  },
  legoland: {
    chain: 'Merlin / LEGOLAND',
    label: 'Merlin / LEGOLAND',
    monogram: 'LL',
    fill: '#ea580c',
    stroke: '#fed7aa',
    textColor: '#ffffff',
  },
  independent: {
    chain: 'Independent',
    label: 'Independent',
    monogram: '',
    fill: '#f43f5e',
    stroke: '#fecdd3',
    textColor: '#ffffff',
  },
};

const FALLBACK_CHAIN_PALETTE: Array<Pick<PinColorSpec, 'fill' | 'stroke' | 'textColor'>> = [
  { fill: '#0284c7', stroke: '#bae6fd', textColor: '#ffffff' },
  { fill: '#c026d3', stroke: '#f5d0fe', textColor: '#ffffff' },
  { fill: '#d97706', stroke: '#fde68a', textColor: '#ffffff' },
  { fill: '#0f766e', stroke: '#99f6e4', textColor: '#ffffff' },
  { fill: '#6366f1', stroke: '#c7d2fe', textColor: '#ffffff' },
];

const DURATION_COLOR_SPECS: Record<VisitLengthFilter, PinColorSpec> = {
  half_day: { label: 'Half-Day (≤ 4.5h)', fill: '#10b981', stroke: '#a7f3d0', textColor: '#0f172a' },
  single_day: { label: 'Single Day (5–8.5h)', fill: '#0ea5e9', stroke: '#bae6fd', textColor: '#0f172a' },
  full_day: { label: 'Full Day (9–12h)', fill: '#f59e0b', stroke: '#fde68a', textColor: '#0f172a' },
  multi_day: { label: 'Multi-Day (12h+)', fill: '#f43f5e', stroke: '#fecdd3', textColor: '#ffffff' },
};

const PASS_SPECS = {
  fastLane: { label: 'Pass + Fast Lane', fill: '#f59e0b', stroke: '#fef08a', textColor: '#0f172a' },
  admission: { label: 'Pass Covered', fill: '#2563eb', stroke: '#93c5fd', textColor: '#ffffff' },
  none: { label: 'Separate Ticket', fill: '#64748b', stroke: '#cbd5e1', textColor: '#ffffff' },
} as const;

const VISITED_SPECS = {
  complete: { label: '100% Coasters', fill: '#10b981', stroke: '#a7f3d0', textColor: '#0f172a' },
  visited: { label: 'Visited', fill: '#8b5cf6', stroke: '#ddd6fe', textColor: '#ffffff' },
  unvisited: { label: 'Unvisited', fill: '#64748b', stroke: '#cbd5e1', textColor: '#ffffff' },
} as const;

function hashChainName(normalized: string): number {
  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function deriveChainMonogram(chain: string): string {
  const trimmed = chain.trim();
  const normalized = trimmed.toLowerCase();
  if (!trimmed || normalized === 'independent' || normalized === 'other') return '';

  const words = trimmed
    .split(/[\s/&_-]+/)
    .map((part) => part.replace(/[^a-zA-Z0-9]/g, ''))
    .filter((part) => part.length > 0);

  if (words.length >= 2) {
    return `${words[0]?.[0] ?? ''}${words[1]?.[0] ?? ''}`.toUpperCase();
  }
  const single = words[0] ?? '';
  return single.slice(0, 2).toUpperCase();
}

export function getParkChainColor(chain: string): ChainColorSpec {
  const trimmed = chain.trim();
  const normalized = trimmed.toLowerCase();
  const matched = CHAIN_COLOR_MAP[normalized];
  if (matched) return matched;

  const fallbackLabel = trimmed || 'Other';
  const paletteColor = normalized
    ? (FALLBACK_CHAIN_PALETTE[hashChainName(normalized) % FALLBACK_CHAIN_PALETTE.length] ??
        FALLBACK_CHAIN_PALETTE[0])
    : FALLBACK_CHAIN_PALETTE[0];
  const color = paletteColor ?? { fill: '#0284c7', stroke: '#bae6fd', textColor: '#ffffff' };

  return {
    chain: fallbackLabel,
    label: fallbackLabel,
    monogram: deriveChainMonogram(fallbackLabel),
    fill: color.fill,
    stroke: color.stroke,
    textColor: color.textColor,
  };
}

export function getParkChainMonogram(chain: string): string {
  return getParkChainColor(chain).monogram;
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

export { countOperatingCoasters } from './pacingMath';
