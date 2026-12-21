import { z } from 'zod';
import { CoordinatesSchema } from '../domain/schemas';
import type { Coordinates, HomeBase } from '../domain/types';

export type GpsPermissionStatus = 'prompt' | 'granted' | 'denied';

export interface GpsReading {
  coords: Coordinates;
  accuracyMeters: number;
}

const NominatimAddressSchema = z.object({
  city: z.string().optional(),
  town: z.string().optional(),
  village: z.string().optional(),
  hamlet: z.string().optional(),
  municipality: z.string().optional(),
  suburb: z.string().optional(),
  county: z.string().optional(),
  state: z.string().optional(),
});

const NominatimResponseSchema = z.object({
  address: NominatimAddressSchema.optional(),
});

const NominatimSearchSchema = z.array(
  z.object({
    lat: z.string(),
    lon: z.string(),
    address: NominatimAddressSchema.optional(),
  })
);

const STATE_ABBREVIATIONS: Record<string, string> = {
  alabama: 'AL',
  alaska: 'AK',
  arizona: 'AZ',
  arkansas: 'AR',
  california: 'CA',
  colorado: 'CO',
  connecticut: 'CT',
  delaware: 'DE',
  'district of columbia': 'DC',
  florida: 'FL',
  georgia: 'GA',
  hawaii: 'HI',
  idaho: 'ID',
  illinois: 'IL',
  indiana: 'IN',
  iowa: 'IA',
  kansas: 'KS',
  kentucky: 'KY',
  louisiana: 'LA',
  maine: 'ME',
  maryland: 'MD',
  massachusetts: 'MA',
  michigan: 'MI',
  minnesota: 'MN',
  mississippi: 'MS',
  missouri: 'MO',
  montana: 'MT',
  nebraska: 'NE',
  nevada: 'NV',
  'new hampshire': 'NH',
  'new jersey': 'NJ',
  'new mexico': 'NM',
  'new york': 'NY',
  'north carolina': 'NC',
  'north dakota': 'ND',
  ohio: 'OH',
  oklahoma: 'OK',
  oregon: 'OR',
  pennsylvania: 'PA',
  'rhode island': 'RI',
  'south carolina': 'SC',
  'south dakota': 'SD',
  tennessee: 'TN',
  texas: 'TX',
  utah: 'UT',
  vermont: 'VT',
  virginia: 'VA',
  washington: 'WA',
  'west virginia': 'WV',
  wisconsin: 'WI',
  wyoming: 'WY',
  alberta: 'AB',
  'british columbia': 'BC',
  manitoba: 'MB',
  'new brunswick': 'NB',
  'newfoundland and labrador': 'NL',
  'northwest territories': 'NT',
  'nova scotia': 'NS',
  nunavut: 'NU',
  ontario: 'ON',
  'prince edward island': 'PE',
  quebec: 'QC',
  québec: 'QC',
  saskatchewan: 'SK',
  yukon: 'YT',
};

function abbreviateRegion(region: string): string {
  const trimmed = region.trim();
  return STATE_ABBREVIATIONS[trimmed.toLowerCase()] ?? trimmed;
}

function roundCoord(value: number): number {
  return Number(value.toFixed(4));
}

export function parseNominatimCityStateParts(
  raw: unknown
): { city: string; state: string } | null {
  const parsed = NominatimResponseSchema.safeParse(raw);
  if (!parsed.success || !parsed.data.address) return null;

  const addr = parsed.data.address;
  const locality =
    addr.city ||
    addr.town ||
    addr.village ||
    addr.hamlet ||
    addr.municipality ||
    addr.suburb ||
    addr.county;
  const state = addr.state;
  if (!locality || !state) return null;
  return { city: locality, state: abbreviateRegion(state) };
}

export function parseNominatimCityState(raw: unknown): string | null {
  const parts = parseNominatimCityStateParts(raw);
  if (!parts) return null;
  return `${parts.city}, ${parts.state}`;
}

export function parseNominatimForwardHomeBase(
  raw: unknown,
  fallbackCity: string,
  fallbackState: string
): HomeBase | null {
  const parsed = NominatimSearchSchema.safeParse(raw);
  const first = parsed.success ? parsed.data[0] : undefined;
  if (!first) return null;

  const lat = Number(first.lat);
  const lon = Number(first.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

  const coordCheck = CoordinatesSchema.safeParse({
    latitude: roundCoord(lat),
    longitude: roundCoord(lon),
  });
  if (!coordCheck.success) return null;

  const parts = parseNominatimCityStateParts({ address: first.address });
  const city = parts?.city || fallbackCity.trim();
  const state = parts?.state || abbreviateRegion(fallbackState);
  if (!city || !state) return null;

  return {
    city,
    state,
    coordinates: coordCheck.data,
  };
}

export async function queryGpsPermission(): Promise<GpsPermissionStatus> {
  if (typeof navigator === 'undefined' || !navigator.permissions?.query) {
    return 'prompt';
  }
  try {
    const status = await navigator.permissions.query({ name: 'geolocation' });
    if (status.state === 'granted' || status.state === 'denied') {
      return status.state;
    }
    return 'prompt';
  } catch {
    return 'prompt';
  }
}

export function getCurrentCoordinates(
  forceFresh: boolean
): Promise<{ reading: GpsReading | null; denied: boolean }> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve({ reading: null, denied: false });
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          reading: {
            coords: {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
            },
            accuracyMeters: position.coords.accuracy,
          },
          denied: false,
        });
      },
      (err) => {
        resolve({
          reading: null,
          denied: err.code === 1,
        });
      },
      {
        enableHighAccuracy: true,
        maximumAge: forceFresh ? 0 : 90000,
        timeout: 6000,
      }
    );
  });
}

const NOMINATIM_HEADERS = {
  Accept: 'application/json',
  'Accept-Language': 'en',
};

async function fetchReverseGeocode(coords: Coordinates): Promise<unknown | null> {
  const lat = Number(coords.latitude.toFixed(3));
  const lon = Number(coords.longitude.toFixed(3));
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=12`,
      { headers: NOMINATIM_HEADERS, signal: AbortSignal.timeout(4000) }
    );
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function reverseGeocodeCityState(coords: Coordinates): Promise<string | null> {
  const raw = await fetchReverseGeocode(coords);
  return raw ? parseNominatimCityState(raw) : null;
}

export async function reverseGeocodeHomeBase(
  coords: Coordinates
): Promise<{ city: string; state: string } | null> {
  const raw = await fetchReverseGeocode(coords);
  return raw ? parseNominatimCityStateParts(raw) : null;
}

export async function forwardGeocodeCityState(
  city: string,
  state: string
): Promise<HomeBase | null> {
  const q = `${city.trim()}, ${state.trim()}`;
  if (!city.trim() || !state.trim()) return null;
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=1&countrycodes=us,ca&q=${encodeURIComponent(q)}`,
      { headers: NOMINATIM_HEADERS, signal: AbortSignal.timeout(4500) }
    );
    if (!res.ok) return null;
    return parseNominatimForwardHomeBase(await res.json(), city, state);
  } catch {
    return null;
  }
}
