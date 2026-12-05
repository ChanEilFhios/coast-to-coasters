import { useSyncExternalStore } from 'react';
import type { UrlState } from '../../domain/types';
import { parseUrlState, serializeUrlState } from '../../domain/urlState';

let lastHash = '';
let cachedUrlState: UrlState = { route: 'explore' };

function subscribe(onStoreChange: () => void): () => void {
  window.addEventListener('hashchange', onStoreChange);
  return () => {
    window.removeEventListener('hashchange', onStoreChange);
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

export function navigateUrlState(next: UrlState): void {
  const nextHash = serializeUrlState(next);
  if (window.location.hash !== nextHash) {
    window.location.hash = nextHash;
  }
}
