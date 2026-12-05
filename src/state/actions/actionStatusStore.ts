import { create } from 'zustand';

export interface ActionStatusState {
  pendingKeys: Record<string, boolean>;
  lastError: string | null;
  setError: (message: string | null) => void;
  clearError: () => void;
  reset: () => void;
}

export const useActionStatusStore = create<ActionStatusState>((set) => ({
  pendingKeys: {},
  lastError: null,
  setError: (message) => set({ lastError: message }),
  clearError: () => set({ lastError: null }),
  reset: () => set({ pendingKeys: {}, lastError: null }),
}));

export function runCommand(key: string, task: () => Promise<void>): void {
  const current = useActionStatusStore.getState();
  if (current.pendingKeys[key]) return;

  useActionStatusStore.setState((s) => ({
    lastError: null,
    pendingKeys: { ...s.pendingKeys, [key]: true },
  }));

  void task()
    .catch((err: unknown) => {
      const message = err instanceof Error ? err.message : 'Unexpected command failure.';
      useActionStatusStore.setState({ lastError: message });
    })
    .finally(() => {
      useActionStatusStore.setState((s) => {
        const next = { ...s.pendingKeys };
        delete next[key];
        return { pendingKeys: next };
      });
    });
}
