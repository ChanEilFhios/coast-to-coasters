import type { DataTransport } from './dataTransport';
import { createFirestoreTransport } from './firestoreTransport';

let activeTransport: DataTransport | null = null;

export function getDataTransport(): DataTransport {
  if (!activeTransport) {
    activeTransport = createFirestoreTransport();
  }
  return activeTransport;
}

export function setDataTransport(transport: DataTransport): void {
  activeTransport = transport;
}

export function resetDataTransport(): void {
  activeTransport = null;
}
