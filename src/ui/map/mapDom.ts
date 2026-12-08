import type { DriveRingSpec } from '../../domain/geoMath';
import type { MapLegendEntry } from '../../domain/parkColors';
import type { Coordinates, HomeBase, Park } from '../../domain/types';

export interface MapPinData {
  park: Park;
  fill: string;
  stroke: string;
  textColor?: string;
  monogram?: string;
  outsideFilter?: boolean;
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

export function buildTooltipElement(text: string): HTMLElement {
  const span = document.createElement('span');
  span.textContent = text;
  return span;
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
