import type { Park } from './types';

export interface ChainColorSpec {
  chain: string;
  label: string;
  fill: string;
  stroke: string;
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

export function countOperatingCoasters(park: Park): number {
  let count = 0;
  for (const coaster of park.coasters) {
    if (coaster.status === 'operating') count += 1;
  }
  return count;
}
