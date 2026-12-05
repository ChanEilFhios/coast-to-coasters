import initialCatalogRaw from '../data/initialCatalog.json';
import { ParkSchema } from './schemas';
import type { Park } from './types';

let cachedCatalog: Park[] | null = null;

export function loadSeedCatalog(): Park[] {
  if (!cachedCatalog) {
    cachedCatalog = initialCatalogRaw.map((raw) => ParkSchema.parse(raw));
  }
  return cachedCatalog;
}
