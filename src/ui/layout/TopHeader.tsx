import { useMemo } from 'react';
import { Award, Loader2, LogIn, MapPin, Settings, ShieldAlert } from 'lucide-react';
import { computeCreditStats } from '../../domain/pacingMath';
import type { UrlState } from '../../domain/types';
import { useActionStatus } from '../../state/actions/actionStatusStore';
import { signInWithGoogleCommand } from '../../state/actions/domainActions';
import { refreshLocationCommand } from '../../state/actions/locationActions';
import { useCatalogStore, useHouseholdStore } from '../../state/sync/syncStores';
import { useUiStore } from '../../state/ui/uiStore';

interface TopHeaderProps {
  urlState: UrlState;
  onNavigate: (next: UrlState) => void;
}

export default function TopHeader({ urlState, onNavigate }: TopHeaderProps) {
  const parks = useCatalogStore((s) => s.parks);
  const parksById = useCatalogStore((s) => s.parksById);
  const authUser = useHouseholdStore((s) => s.authUser);
  const isAuthReady = useHouseholdStore((s) => s.isAuthReady);
  const household = useHouseholdStore((s) => s.household);
  const isSigningIn = useActionStatus((s) => Boolean(s.pendingKeys['auth:signin']));

  const activeParkGeofenceId = useUiStore((s) => s.activeParkGeofenceId);
  const currentLocationLabel = useUiStore((s) => s.currentLocationLabel);
  const isLocating = useUiStore((s) => s.isLocating);
  const pendingApprovals = useUiStore((s) => s.pendingApprovals);
  const setAiPanelOpen = useUiStore((s) => s.setAiPanelOpen);

  const activePark = activeParkGeofenceId ? parksById[activeParkGeofenceId] : undefined;
  const homeLabel = `${household.home_base.city}, ${household.home_base.state}`;
  const currentMember = authUser
    ? household.members.find((m) => m.uid === authUser.uid)
    : undefined;
  const displayName = currentMember?.displayName ?? authUser?.displayName ?? 'Rider';

  const creditStats = useMemo(
    () => computeCreditStats(parks, household),
    [parks, household]
  );
  const userCreditCount = currentMember
    ? (creditStats.memberCounts[currentMember.uid] ?? 0)
    : 0;

  return (
    <header className="shrink-0 px-3 md:px-4 py-2.5 flex items-center justify-between gap-2 bg-slate-900 border-b border-slate-800 z-20 min-w-0">
      <button
        type="button"
        onClick={() => refreshLocationCommand(true)}
        disabled={isLocating}
        title="Tap to refresh current GPS location"
        className={`min-h-10 rounded-lg px-2.5 py-1.5 flex items-center gap-2 text-xs md:text-sm font-semibold transition-colors cursor-pointer min-w-0 max-w-[55vw] md:max-w-xs ${
          activePark
            ? 'bg-blue-700 hover:bg-blue-600 text-white font-bold ring-1 ring-blue-400/40 shadow-sm'
            : 'bg-slate-800/80 hover:bg-slate-800 text-slate-200 border border-slate-700/80'
        }`}
      >
        {isLocating ? (
          <Loader2 className="w-4 h-4 shrink-0 animate-spin text-amber-400" aria-hidden="true" />
        ) : (
          <MapPin
            className={`w-4 h-4 shrink-0 ${activePark ? 'text-white' : 'text-amber-400'}`}
            aria-hidden="true"
          />
        )}
        <span className="truncate">
          {isLocating ? 'Locating...' : activePark ? activePark.name : (currentLocationLabel ?? homeLabel)}
        </span>
      </button>

      <div className="flex items-center gap-2 shrink-0">
        {authUser ? (
          <button
            type="button"
            onClick={() => onNavigate({ route: 'log' })}
            title={`${displayName}'s Total Credits`}
            className="min-h-10 cursor-pointer bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 rounded-lg px-2.5 py-1.5 flex items-center gap-1.5 text-xs md:text-sm font-semibold text-slate-200 transition-colors"
          >
            <Award className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="tabular-nums font-bold text-amber-400">{userCreditCount}</span>
            <span className="text-slate-300 font-medium hidden sm:inline">{displayName}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={signInWithGoogleCommand}
            disabled={!isAuthReady || isSigningIn}
            title="Sign in with Google to sync and log rides"
            className="min-h-10 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg px-3 py-1.5 flex items-center gap-1.5 text-xs md:text-sm font-bold transition-colors"
          >
            <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isSigningIn ? 'Signing in...' : 'Sign In'}</span>
          </button>
        )}

        {pendingApprovals.length > 0 && (
          <>
            <button
              type="button"
              onClick={() => setAiPanelOpen(true)}
              title={`${pendingApprovals.length} pending AI approval(s)`}
              className="hidden md:flex min-h-10 px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded-lg items-center gap-1.5 text-xs md:text-sm font-bold shadow-sm cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{pendingApprovals.length} Pending</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ route: 'ai' })}
              title={`${pendingApprovals.length} pending AI approval(s)`}
              className="md:hidden min-h-10 px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded-lg flex items-center gap-1.5 text-xs font-bold shadow-sm cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{pendingApprovals.length} Pending</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => onNavigate({ route: 'settings' })}
          title="Household Settings"
          aria-label="Household Settings"
          aria-current={urlState.route === 'settings' ? 'page' : undefined}
          className={`md:hidden min-h-10 min-w-10 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
            urlState.route === 'settings'
              ? 'bg-amber-500 text-slate-950 font-bold shadow'
              : 'bg-slate-800 text-slate-300 hover:text-white border border-slate-700/80'
          }`}
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
