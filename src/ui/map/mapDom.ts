import { estimateRoadDrive } from '../../domain/geoMath';
import { countOperatingCoasters, getParkChainColor } from '../../domain/parkColors';
import type { HomeBase, Park } from '../../domain/types';

export interface PinDotOptions {
  fill: string;
  stroke: string;
  isHome?: boolean;
}

export function buildPinDotElement(options: PinDotOptions): HTMLSpanElement {
  const dot = document.createElement('span');
  dot.className = options.isHome ? 'c2c-pin-dot c2c-pin-dot-home' : 'c2c-pin-dot';
  dot.style.backgroundColor = options.fill;
  dot.style.borderColor = options.stroke;
  return dot;
}

export function buildTooltipElement(text: string): HTMLElement {
  const span = document.createElement('span');
  span.textContent = text;
  return span;
}

export function buildParkPopupElement(park: Park, homeBase: HomeBase): HTMLElement {
  const spec = getParkChainColor(park.chain);
  const operatingCount = countOperatingCoasters(park);
  const drive = estimateRoadDrive(homeBase.coordinates, park.coordinates);

  const root = document.createElement('div');
  root.className = 'min-w-48 max-w-60 space-y-1.5 text-slate-100';

  const title = document.createElement('div');
  title.className = 'text-sm font-bold leading-snug text-white';
  title.textContent = park.name;
  root.appendChild(title);

  const chainRow = document.createElement('div');
  chainRow.className = 'flex items-center gap-1.5 text-xs text-slate-300';

  const dot = document.createElement('span');
  dot.className = 'inline-block w-2.5 h-2.5 rounded-full shrink-0';
  dot.style.backgroundColor = spec.fill;
  dot.style.border = `1px solid ${spec.stroke}`;

  const chainText = document.createElement('span');
  chainText.className = 'font-medium';
  chainText.textContent = `${spec.label} · ${park.city}, ${park.state}`;

  chainRow.appendChild(dot);
  chainRow.appendChild(chainText);
  root.appendChild(chainRow);

  const metrics = document.createElement('div');
  metrics.className = 'pt-1 border-t border-slate-700/80 space-y-0.5 text-xs';

  const coastersLine = document.createElement('div');
  coastersLine.className = 'text-slate-200 font-medium';
  coastersLine.textContent = `${operatingCount} operating coaster${operatingCount === 1 ? '' : 's'}`;

  const driveLine = document.createElement('div');
  driveLine.className = 'text-amber-300 font-medium';
  driveLine.textContent = `${drive.formattedDriveTime} (${drive.roadMiles} mi) from ${homeBase.city}, ${homeBase.state}`;

  metrics.appendChild(coastersLine);
  metrics.appendChild(driveLine);
  root.appendChild(metrics);

  return root;
}
