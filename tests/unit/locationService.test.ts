import { describe, expect, it } from 'vitest';
import { parseNominatimCityState } from '../../src/services/locationService';

describe('services/locationService', () => {
  it('parses and abbreviates city, town, village, or county paired with state/province', () => {
    expect(
      parseNominatimCityState({ address: { city: 'Mason', state: 'Ohio' } })
    ).toBe('Mason, OH');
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
});
