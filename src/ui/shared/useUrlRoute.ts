import { useSyncExternalStore } from 'react';
import type { UrlState } from '../../domain/types';
import { parseUrlState, serializeUrlState } from '../../domain/urlState';

export interface NavigateOptions {
  replace?: boolean;
}

let lastHash = '';
let cachedUrlState: UrlState = { route: 'explore' };
const listeners = new Set<() => void>();

function subscribe(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange);
  window.addEventListener('hashchange', onStoreChange);
  window.addEventListener('popstate', onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
    window.removeEventListener('hashchange', onStoreChange);
    window.removeEventListener('popstate', onStoreChange);
  };
}

function getSnapshot(): UrlState {
  const currentHash = window.location.hash;
  if (currentHash !== lastHash) {
    lastHash = currentHash;
    cachedUrlState = parseUrlState(currentHash);
  }
  return cachedUrlState;
}

export function useUrlState(): UrlState {
  return useSyncExternalStore(subscribe, getSnapshot, () => cachedUrlState);
}

export function navigateUrlState(next: UrlState, options?: NavigateOptions): void {
  const nextHash = serializeUrlState(next);
  const currentNormalized = window.location.hash || '#/explore';
  if (currentNormalized !== nextHash) {
    if (options?.replace) {
      window.history.replaceState(null, '', nextHash);
    } else {
      window.history.pushState(null, '', nextHash);
    }
    lastHash = nextHash;
    cachedUrlState = parseUrlState(nextHash);
    for (const listener of listeners) {
      listener();
    }
  }
}
