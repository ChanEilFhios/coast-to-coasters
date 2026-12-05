import { create } from 'zustand';

export interface ActionStatusState {
  readonly pendingKeys: Record<string, boolean>;
  readonly lastError: string | null;
}

const actionStatusStore = create<ActionStatusState>(() => ({
  pendingKeys: {},
  lastError: null,
}));

export function useActionStatus<T>(selector: (state: ActionStatusState) => T): T {
  return actionStatusStore(selector);
}

export function getActionStatusSnapshot(): ActionStatusState {
  return actionStatusStore.getState();
}

export const actionStatusInternal = {
  setError(message: string | null): void {
    actionStatusStore.setState({ lastError: message });
  },
  clearError(): void {
    actionStatusStore.setState({ lastError: null });
  },
  reset(): void {
    actionStatusStore.setState({ pendingKeys: {}, lastError: null });
  },
};

export function runCommand(key: string, task: () => Promise<void>): void {
  const current = actionStatusStore.getState();
  if (current.pendingKeys[key]) return;

  actionStatusStore.setState((s) => ({
    lastError: null,
    pendingKeys: { ...s.pendingKeys, [key]: true },
  }));

  void task()
    .catch((err: unknown) => {
      const message = err instanceof Error ? err.message : 'Unexpected command failure.';
      actionStatusStore.setState({ lastError: message });
    })
    .finally(() => {
      actionStatusStore.setState((s) => {
        const next = { ...s.pendingKeys };
        delete next[key];
        return { pendingKeys: next };
      });
    });
}
