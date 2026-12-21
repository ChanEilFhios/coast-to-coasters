import type { DriveRingSpec } from '../../domain/geoMath';
import type { MapLegendEntry } from '../../domain/parkColors';
import type { Coordinates, HomeBase, Park, SimpleVisitDuration } from '../../domain/types';

export interface MapPinData {
  park: Park;
  fill: string;
  stroke: string;
  textColor?: string;
  monogram?: string;
  outsideFilter?: boolean;
  visitLabel: SimpleVisitDuration;
  operatingCoasterCount: number;
  worldClassCount: number;
}

export interface SisterParkLink {
  toParkSlug: string;
  from: Coordinates;
  to: Coordinates;
}

export interface ParkMapProps {
  pins: MapPinData[];
  totalParkCount: number;
  legend: MapLegendEntry[];
  sisterLinks: SisterParkLink[];
  driveRings: DriveRingSpec[];
  ringAnchor: Coordinates;
  ringAnchorLabel: string;
  showDriveRings: boolean;
  onToggleDriveRings: () => void;
  homeBase: HomeBase;
  selectedParkSlug?: string;
  onSelectPark: (slug: string | undefined) => void;
}

export interface PinDotOptions {
  fill: string;
  stroke: string;
  textColor?: string;
  monogram?: string;
  outsideFilter?: boolean;
}

export const MAP_DEFAULTS = {
  zoom: 5,
  minZoom: 3,
  maxZoom: 16,
  zoomSnap: 0.5,
  zoomDelta: 0.5,
  wheelPxPerZoomLevel: 120,
  overlapRadiusPx: 18,
  homeZIndexOffset: -50,
  selectedZIndexOffset: 1000,
} as const;

export const PIN_ICON_BOX: [number, number] = [26, 26];
export const PIN_ICON_ANCHOR: [number, number] = [13, 13];
export const PIN_TOOLTIP_ANCHOR: [number, number] = [0, -10];
export const RING_LABEL_SIZE: [number, number] = [44, 18];
export const RING_LABEL_ANCHOR: [number, number] = [22, 9];

export const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';

export const RING_TONE_STYLES: Record<DriveRingSpec['tone'], { color: string; opacity: number }> = {
  short: { color: '#38bdf8', opacity: 0.72 },
  park: { color: '#fbbf24', opacity: 0.7 },
  travel: { color: '#cbd5e1', opacity: 0.62 },
  max: { color: '#a78bfa', opacity: 0.62 },
};

export function buildPinLabel(parkName: string, outsideFilter?: boolean): string {
  return outsideFilter ? `${parkName} (selected, outside active filters)` : parkName;
}

export function buildPinDotElement(options: PinDotOptions): HTMLSpanElement {
  const dot = document.createElement('span');
  const classes = ['c2c-pin-dot'];
  if (options.monogram) classes.push('c2c-pin-dot-monogram');
  if (options.outsideFilter) classes.push('c2c-pin-dot-outside-filter');
  dot.className = classes.join(' ');
  dot.style.backgroundColor = options.fill;
  dot.style.borderColor = options.stroke;
  if (options.monogram) {
    dot.textContent = options.monogram;
    dot.style.color = options.textColor ?? '#ffffff';
  }
  return dot;
}

const TOOLTIP_DURATION_CLASS: Record<SimpleVisitDuration, string> = {
  '1/2 Day': 'c2c-tooltip-days-half',
  'Full Day': 'c2c-tooltip-days-full',
  '2 Days': 'c2c-tooltip-days-two',
  '3 Days': 'c2c-tooltip-days-three',
};

export function buildTooltipElement(text: string): HTMLElement {
  const span = document.createElement('span');
  span.textContent = text;
  return span;
}

export function buildPinTooltipKey(pin: MapPinData): string {
  return [
    pin.park.name,
    pin.park.chain.trim(),
    pin.park.consensus_rating ?? '',
    pin.visitLabel,
    pin.operatingCoasterCount,
    pin.worldClassCount,
    pin.park.overview.trim(),
    pin.outsideFilter ? '1' : '0',
  ].join('|');
}

export function buildParkTooltipElement(pin: MapPinData): HTMLElement {
  const root = document.createElement('div');
  root.className = 'c2c-park-tooltip';

  const header = document.createElement('div');
  header.className = 'c2c-tooltip-header';

  const title = document.createElement('span');
  title.className = 'c2c-tooltip-title';
  title.textContent = pin.park.name;
  const trimmedChain = pin.park.chain.trim();
  if (trimmedChain.length > 0 && trimmedChain.toLowerCase() !== 'independent') {
    const chain = document.createElement('span');
    chain.className = 'c2c-tooltip-chain';
    chain.textContent = ` (${trimmedChain})`;
    title.appendChild(chain);
  }
  header.appendChild(title);

  if (typeof pin.park.consensus_rating === 'number') {
    const rating = document.createElement('span');
    rating.className = 'c2c-tooltip-rating';
    rating.textContent = `★ ${pin.park.consensus_rating.toFixed(1)}`;
    header.appendChild(rating);
  }
  root.appendChild(header);

  const meta = document.createElement('div');
  meta.className = 'c2c-tooltip-meta';

  const days = document.createElement('span');
  days.className = `c2c-tooltip-pill c2c-tooltip-days ${TOOLTIP_DURATION_CLASS[pin.visitLabel]}`;
  days.textContent = pin.visitLabel;
  meta.appendChild(days);

  const counts = document.createElement('span');
  counts.className = 'c2c-tooltip-counts';

  const coasters = document.createElement('span');
  coasters.className = 'c2c-tooltip-coasters';
  coasters.textContent = `${pin.operatingCoasterCount} coasters`;
  counts.appendChild(coasters);

  if (pin.worldClassCount > 0) {
    const worldClass = document.createElement('span');
    worldClass.className = 'c2c-tooltip-pill c2c-tooltip-worldclass';
    worldClass.textContent = `${pin.worldClassCount} World-Class`;
    counts.appendChild(worldClass);
  }
  meta.appendChild(counts);
  root.appendChild(meta);

  const overviewText = pin.park.overview.trim();
  if (overviewText.length > 0) {
    const overview = document.createElement('p');
    overview.className = 'c2c-tooltip-overview';
    overview.textContent = overviewText;
    root.appendChild(overview);
  }

  if (pin.outsideFilter) {
    const outside = document.createElement('div');
    outside.className = 'c2c-tooltip-outside';
    outside.textContent = 'Outside active filters';
    root.appendChild(outside);
  }

  return root;
}

export function buildRingLabelElement(text: string): HTMLSpanElement {
  const span = document.createElement('span');
  span.className = 'c2c-ring-label';
  span.textContent = text;
  return span;
}

export function setMarkerAccessibleLabel(el: HTMLElement | undefined, label: string): void {
  if (!el) return;
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', label);
}
