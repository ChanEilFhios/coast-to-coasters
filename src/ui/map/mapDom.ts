import type { Coordinates, Park } from '../../domain/types';

export interface MapPinData {
  park: Park;
  fill: string;
  stroke: string;
}

export interface SisterParkLink {
  toParkSlug: string;
  from: Coordinates;
  to: Coordinates;
}

export interface PinDotOptions {
  fill: string;
  stroke: string;
}

export function buildPinDotElement(options: PinDotOptions): HTMLSpanElement {
  const dot = document.createElement('span');
  dot.className = 'c2c-pin-dot';
  dot.style.backgroundColor = options.fill;
  dot.style.borderColor = options.stroke;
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
