import { create } from 'zustand';

export interface ActionStatusState {
  readonly pendingKeys: Record<string, boolean>;
  readonly lastError: string | null;
  readonly lastErrorKey: string | null;
}

const actionStatusStore = create<ActionStatusState>(() => ({
  pendingKeys: {},
  lastError: null,
  lastErrorKey: null,
}));

export function useActionStatus<T>(selector: (state: ActionStatusState) => T): T {
  return actionStatusStore(selector);
}

export function getActionStatusSnapshot(): ActionStatusState {
  return actionStatusStore.getState();
}

export const actionStatusInternal = {
  setError(message: string | null, key: string | null = null): void {
    actionStatusStore.setState({ lastError: message, lastErrorKey: message ? key : null });
  },
  clearError(): void {
    actionStatusStore.setState({ lastError: null, lastErrorKey: null });
  },
  reset(): void {
    actionStatusStore.setState({ pendingKeys: {}, lastError: null, lastErrorKey: null });
  },
};

export function runCommand(key: string, task: () => Promise<void>): void {
  const current = actionStatusStore.getState();
  if (current.pendingKeys[key]) return;

  actionStatusStore.setState((s) => ({
    lastError: s.lastErrorKey === key ? null : s.lastError,
    lastErrorKey: s.lastErrorKey === key ? null : s.lastErrorKey,
    pendingKeys: { ...s.pendingKeys, [key]: true },
  }));

  void task()
    .catch((err: unknown) => {
      const message = err instanceof Error ? err.message : 'Unexpected command failure.';
      actionStatusStore.setState({ lastError: message, lastErrorKey: key });
    })
    .finally(() => {
      actionStatusStore.setState((s) => {
        const next = { ...s.pendingKeys };
        delete next[key];
        return { pendingKeys: next };
      });
    });
}
