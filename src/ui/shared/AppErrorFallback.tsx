import type { FallbackProps } from 'react-error-boundary';

export default function AppErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  const message =
    error instanceof Error ? error.message : 'An unexpected rendering error occurred.';

  return (
    <div className="min-h-dvh w-full bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-slate-900 border border-rose-500/40 rounded-2xl p-6 space-y-4">
        <h1 className="text-xl font-bold text-rose-400">Something went wrong</h1>
        <p className="text-sm text-slate-300 leading-relaxed">{message}</p>
        <button
          type="button"
          onClick={resetErrorBoundary}
          className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400 transition-colors cursor-pointer"
        >
          Retry
        </button>
      </div>
    </div>
  );
}
