import { computeCreditStats } from './domain/pacingMath';
import { clearActionErrorCommand } from './state/actions/domainActions';
import { useActionStatusStore } from './state/actions/actionStatusStore';
import {
  useCatalogStore,
  useHouseholdStore,
  useTripsStore,
} from './state/sync/syncStores';

export default function App() {
  const parks = useCatalogStore((s) => s.parks);
  const authUser = useHouseholdStore((s) => s.authUser);
  const isAuthReady = useHouseholdStore((s) => s.isAuthReady);
  const household = useHouseholdStore((s) => s.household);
  const trips = useTripsStore((s) => s.trips);
  const lastError = useActionStatusStore((s) => s.lastError);

  const stats = computeCreditStats(parks, household);
  const transportMode = !isAuthReady
    ? 'Initializing...'
    : authUser?.isLocalMode || !authUser
      ? 'LocalStorage Demo Mode'
      : `Firebase Sync (${authUser.displayName})`;

  return (
    <div className="min-h-dvh w-full bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-xl font-bold text-amber-400">Coast to Coasters</h1>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-800 text-slate-300">
            Slice 0B Ready
          </span>
        </div>
        <p className="text-sm text-slate-300">
          Unified DataTransport &amp; Zustand sync active. Ready for Slice 1A responsive shell.
        </p>
        {lastError && (
          <div className="bg-rose-950/60 border border-rose-500/40 rounded-lg p-3 text-xs text-rose-200 flex items-center justify-between gap-2">
            <span>{lastError}</span>
            <button
              type="button"
              onClick={clearActionErrorCommand}
              className="text-rose-300 underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
        <dl className="grid grid-cols-2 gap-3 text-sm pt-2">
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3">
            <dt className="text-xs text-slate-400">Household</dt>
            <dd className="font-semibold text-white mt-0.5">{household.name}</dd>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3">
            <dt className="text-xs text-slate-400">Transport</dt>
            <dd className="font-semibold text-white mt-0.5 truncate">{transportMode}</dd>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3">
            <dt className="text-xs text-slate-400">Seed Catalog</dt>
            <dd className="font-semibold text-white mt-0.5">
              {parks.length} parks / {stats.totalOperatingCoasters} coasters
            </dd>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3">
            <dt className="text-xs text-slate-400">Saved Trips &amp; Credits</dt>
            <dd className="font-semibold text-white mt-0.5">
              {trips.length} trip(s) / {stats.bothCount} shared
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
