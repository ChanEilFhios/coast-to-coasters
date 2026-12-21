import { describe, expect, it } from 'vitest';
import {
  parseNominatimCityState,
  parseNominatimCityStateParts,
  parseNominatimForwardHomeBase,
} from '../../src/services/locationService';

describe('services/locationService', () => {
  it('parses and abbreviates city, town, village, or county paired with state/province', () => {
    expect(
      parseNominatimCityState({ address: { city: 'Mason', state: 'Ohio' } })
    ).toBe('Mason, OH');
    expect(
      parseNominatimCityStateParts({ address: { city: 'Loveland', state: 'Ohio' } })
    ).toEqual({ city: 'Loveland', state: 'OH' });
    expect(
      parseNominatimCityState({ address: { town: 'Sandusky', state: 'Ohio' } })
    ).toBe('Sandusky, OH');
    expect(
      parseNominatimCityState({ address: { village: 'Hershey', state: 'Pennsylvania' } })
    ).toBe('Hershey, PA');
    expect(
      parseNominatimCityState({ address: { county: 'Warren County', state: 'Ohio' } })
    ).toBe('Warren County, OH');
    expect(
      parseNominatimCityState({ address: { city: 'Vaughan', state: 'Ontario' } })
    ).toBe('Vaughan, ON');
    expect(
      parseNominatimCityState({ address: { city: 'Rust', state: 'Baden-Württemberg' } })
    ).toBe('Rust, Baden-Württemberg');
  });

  it('returns null on missing locality, missing state, or invalid payloads', () => {
    expect(parseNominatimCityState({ address: { city: 'Mason' } })).toBeNull();
    expect(parseNominatimCityState({ address: { state: 'Ohio' } })).toBeNull();
    expect(parseNominatimCityState(null)).toBeNull();
    expect(parseNominatimCityState('unexpected')).toBeNull();
  });

  it('parses forward geocode results with rounded coordinates and fallback city/state', () => {
    expect(
      parseNominatimForwardHomeBase(
        [
          {
            lat: '39.2689412',
            lon: '-84.2638291',
            address: { city: 'Loveland', state: 'Ohio' },
          },
        ],
        'loveland',
        'ohio'
      )
    ).toEqual({
      city: 'Loveland',
      state: 'OH',
      coordinates: { latitude: 39.2689, longitude: -84.2638 },
    });

    // Falls back to trimmed input city and abbreviated state when address is missing
    expect(
      parseNominatimForwardHomeBase(
        [{ lat: '39.2689', lon: '-84.2638' }],
        ' Loveland ',
        'Ohio'
      )
    ).toEqual({
      city: 'Loveland',
      state: 'OH',
      coordinates: { latitude: 39.2689, longitude: -84.2638 },
    });

    // Rejects empty list or out-of-range/invalid coordinates
    expect(parseNominatimForwardHomeBase([], 'Loveland', 'OH')).toBeNull();
    expect(
      parseNominatimForwardHomeBase([{ lat: '999', lon: '-84.2' }], 'Loveland', 'OH')
    ).toBeNull();
    expect(
      parseNominatimForwardHomeBase([{ lat: 'abc', lon: '-84.2' }], 'Loveland', 'OH')
    ).toBeNull();
  });
});
