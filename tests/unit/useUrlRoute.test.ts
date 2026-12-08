import { afterEach, describe, expect, it, vi } from 'vitest';
import { navigateUrlState } from '../../src/ui/shared/useUrlRoute';

describe('ui/shared/useUrlRoute', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('skips pushing spurious #/explore history entries on cold empty-hash load and supports push/replace', () => {
    const pushCalls: string[] = [];
    const replaceCalls: string[] = [];
    const fakeLocation = { hash: '' };

    vi.stubGlobal('window', {
      location: fakeLocation,
      history: {
        pushState: (_state: unknown, _title: string, url: string) => {
          pushCalls.push(url);
          fakeLocation.hash = url;
        },
        replaceState: (_state: unknown, _title: string, url: string) => {
          replaceCalls.push(url);
          fakeLocation.hash = url;
        },
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    });

    // Empty hash '' already represents '#/explore'
    navigateUrlState({ route: 'explore' });
    expect(pushCalls).toEqual([]);
    expect(replaceCalls).toEqual([]);

    // Replacing while typing does not push history entries
    navigateUrlState({ route: 'explore', q: 'Cedar ' }, { replace: true });
    expect(replaceCalls).toEqual(['#/explore?q=Cedar+']);
    expect(pushCalls).toEqual([]);
    expect(fakeLocation.hash).toBe('#/explore?q=Cedar+');

    // Navigating to a park pushes a history entry
    navigateUrlState({ route: 'explore', q: 'Cedar ', park: 'cedar-point' });
    expect(pushCalls).toEqual(['#/explore?park=cedar-point&q=Cedar+']);
  });
});
