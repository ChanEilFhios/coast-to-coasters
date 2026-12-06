import { z } from 'zod';
import type { Coordinates } from '../domain/types';

export type GpsPermissionStatus = 'prompt' | 'granted' | 'denied';

export interface GpsReading {
  coords: Coordinates;
  accuracyMeters: number;
}

const NominatimResponseSchema = z.object({
  address: z
    .object({
      city: z.string().optional(),
      town: z.string().optional(),
      village: z.string().optional(),
      county: z.string().optional(),
      state: z.string().optional(),
    })
    .optional(),
});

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

export function parseNominatimCityState(raw: unknown): string | null {
  const parsed = NominatimResponseSchema.safeParse(raw);
  if (!parsed.success || !parsed.data.address) return null;

  const addr = parsed.data.address;
  const locality = addr.city || addr.town || addr.village || addr.county;
  const state = addr.state;
  if (!locality || !state) return null;
  return `${locality}, ${abbreviateRegion(state)}`;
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

export async function reverseGeocodeCityState(coords: Coordinates): Promise<string | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords.latitude}&lon=${coords.longitude}&zoom=12`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (!res.ok) return null;
    return parseNominatimCityState(await res.json());
  } catch {
    return null;
  }
}
