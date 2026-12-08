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

function errorMatchesCommandKey(errorKey: string | null, commandKey: string): boolean {
  if (!errorKey) return false;
  return errorKey === commandKey || commandKey.startsWith(`${errorKey}:`);
}

export function runCommand(key: string, task: () => Promise<void>): void {
  const current = actionStatusStore.getState();
  if (current.pendingKeys[key]) return;

  actionStatusStore.setState((s) => {
    const clearError = errorMatchesCommandKey(s.lastErrorKey, key);
    return {
      lastError: clearError ? null : s.lastError,
      lastErrorKey: clearError ? null : s.lastErrorKey,
      pendingKeys: { ...s.pendingKeys, [key]: true },
    };
  });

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
