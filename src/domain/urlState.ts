import type { AppRoute, MapColorMode, UrlState, VisitLengthFilter } from './types';

const VALID_ROUTES: ReadonlySet<string> = new Set<AppRoute>([
  'explore',
  'trips',
  'log',
  'ai',
  'settings',
]);

const VALID_COLOR_MODES: ReadonlySet<string> = new Set<MapColorMode>([
  'chain',
  'duration',
  'pass',
  'visited',
]);

const VALID_VISIT_LENGTHS: ReadonlySet<string> = new Set<VisitLengthFilter>([
  'half_day',
  'single_day',
  'full_day',
  'multi_day',
]);

function isValidRoute(value: string): value is AppRoute {
  return VALID_ROUTES.has(value);
}

function isValidColorMode(value: string): value is MapColorMode {
  return VALID_COLOR_MODES.has(value);
}

function isValidVisitLength(value: string): value is VisitLengthFilter {
  return VALID_VISIT_LENGTHS.has(value);
}

export function parseUrlState(hash: string): UrlState {
  const cleaned = hash.replace(/^#\/?/, '').trim();
  if (!cleaned) return { route: 'explore' };

  const [rawPath = '', rawQuery = ''] = cleaned.split('?');
  const firstSegment = rawPath.split('/')[0] ?? '';
  const route: AppRoute = isValidRoute(firstSegment) ? firstSegment : 'explore';
  const params = new URLSearchParams(rawQuery);

  const state: UrlState = { route };
  const park = params.get('park')?.trim();
  const trip = params.get('trip')?.trim();
  const chain = params.get('chain')?.trim();
  const rawQ = params.get('q');
  const q = rawQ && rawQ.trim().length > 0 ? rawQ : undefined;
  const maxDriveRaw = params.get('maxDrive')?.trim();
  const visitLength = params.get('visitLength')?.trim();
  const colorBy = params.get('colorBy')?.trim();

  if (park) state.park = park;
  if (trip) state.trip = trip;
  if (chain) state.chain = chain;
  if (q) state.q = q;
  if (maxDriveRaw) {
    const parsed = Number(maxDriveRaw);
    if (Number.isFinite(parsed) && parsed > 0) state.maxDrive = parsed;
  }
  if (visitLength && isValidVisitLength(visitLength)) {
    state.visitLength = visitLength;
  }
  if (colorBy && isValidColorMode(colorBy)) {
    state.colorBy = colorBy;
  }

  return state;
}

export function serializeUrlState(state: UrlState): string {
  const route = isValidRoute(state.route) ? state.route : 'explore';
  const params = new URLSearchParams();

  if (state.park) params.set('park', state.park);
  if (state.trip) params.set('trip', state.trip);
  if (state.chain) params.set('chain', state.chain);
  if (state.q && state.q.trim().length > 0) params.set('q', state.q);
  if (typeof state.maxDrive === 'number' && Number.isFinite(state.maxDrive) && state.maxDrive > 0) {
    params.set('maxDrive', String(state.maxDrive));
  }
  if (state.visitLength && isValidVisitLength(state.visitLength)) {
    params.set('visitLength', state.visitLength);
  }
  if (state.colorBy && isValidColorMode(state.colorBy)) {
    params.set('colorBy', state.colorBy);
  }

  const query = params.toString();
  return query ? `#/${route}?${query}` : `#/${route}`;
}
