import { describe, expect, it } from 'vitest';
import { parseUrlState, serializeUrlState } from '../../src/domain/urlState';

describe('domain/urlState', () => {
  it('defaults empty or unknown routes to explore', () => {
    expect(parseUrlState('')).toEqual({ route: 'explore' });
    expect(parseUrlState('#/unknown/path')).toEqual({ route: 'explore' });
  });

  it('round-trips special characters and filters cleanly', () => {
    const hash = serializeUrlState({
      route: 'explore',
      park: 'kings-island',
      chain: 'Six Flags',
      q: 'Steel & Vengeance',
      maxDrive: 6,
      visitLength: 'full_day',
      colorBy: 'duration',
    });

    const parsed = parseUrlState(hash);
    expect(parsed).toEqual({
      route: 'explore',
      park: 'kings-island',
      chain: 'Six Flags',
      q: 'Steel & Vengeance',
      maxDrive: 6,
      visitLength: 'full_day',
      colorBy: 'duration',
    });
  });

  it('omits empty params and rejects invalid maxDrive, visitLength, or colorBy values', () => {
    expect(serializeUrlState({ route: 'trips' })).toBe('#/trips');
    expect(parseUrlState('#/log?maxDrive=-5&visitLength=decade&colorBy=rainbow&q=')).toEqual({
      route: 'log',
    });
    expect(parseUrlState('#/explore?q=Cedar+')).toEqual({
      route: 'explore',
      q: 'Cedar ',
    });
    expect(parseUrlState('#/explore?q=+++')).toEqual({
      route: 'explore',
    });
  });
});
