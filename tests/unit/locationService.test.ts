import { describe, expect, it } from 'vitest';
import { parseNominatimCityState } from '../../src/services/locationService';

describe('services/locationService', () => {
  it('parses city, town, village, or county paired with state', () => {
    expect(
      parseNominatimCityState({ address: { city: 'Mason', state: 'Ohio' } })
    ).toBe('Mason, Ohio');
    expect(
      parseNominatimCityState({ address: { town: 'Sandusky', state: 'Ohio' } })
    ).toBe('Sandusky, Ohio');
    expect(
      parseNominatimCityState({ address: { village: 'Hershey', state: 'Pennsylvania' } })
    ).toBe('Hershey, Pennsylvania');
    expect(
      parseNominatimCityState({ address: { county: 'Warren County', state: 'Ohio' } })
    ).toBe('Warren County, Ohio');
  });

  it('returns null on missing locality, missing state, or invalid payloads', () => {
    expect(parseNominatimCityState({ address: { city: 'Mason' } })).toBeNull();
    expect(parseNominatimCityState({ address: { state: 'Ohio' } })).toBeNull();
    expect(parseNominatimCityState(null)).toBeNull();
    expect(parseNominatimCityState('unexpected')).toBeNull();
  });
});
