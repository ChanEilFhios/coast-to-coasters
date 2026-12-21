import { BookOpen, Sparkles } from 'lucide-react';
import { useMemo } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { computeCreditStats } from '../../domain/pacingMath';
import type { UrlState } from '../../domain/types';
import { useCatalogStore, useHouseholdStore, useTripsStore } from '../../state/sync/syncStores';
import { useUiStore } from '../../state/ui/uiStore';
import ExploreWorkspace from '../explore/ExploreWorkspace';
import SettingsView from '../settings/SettingsView';
import { PaneErrorFallback } from '../shared/AppErrorFallback';
import type { NavigateOptions } from '../shared/useUrlRoute';
import DockedAiDrawer from './DockedAiDrawer';

interface WorkspaceGridProps {
  urlState: UrlState;
  onNavigate: (next: UrlState, options?: NavigateOptions) => void;
}

function PanePlaceholder({
  title,
  subtitle,
  badge = 'Coming Soon',
  children,
}: {
  title: string;
  subtitle: string;
  badge?: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 md:p-5 flex flex-col gap-3 min-w-0 min-h-0 h-full overflow-y-auto">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base md:text-lg font-bold text-white truncate">{title}</h2>
        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-amber-400 shrink-0">
          {badge}
        </span>
      </div>
      <p className="text-xs md:text-sm text-slate-300 leading-relaxed">{subtitle}</p>
      {children}
    </section>
  );
}

export default function WorkspaceGrid({ urlState, onNavigate }: WorkspaceGridProps) {
  const parks = useCatalogStore((s) => s.parks);
  const household = useHouseholdStore((s) => s.household);
  const trips = useTripsStore((s) => s.trips);
  const aiPanelOpen = useUiStore((s) => s.aiPanelOpen);
  const setAiPanelOpen = useUiStore((s) => s.setAiPanelOpen);

  const stats = useMemo(
    () => (urlState.route === 'log' ? computeCreditStats(parks, household) : null),
    [urlState.route, parks, household]
  );

  const effectiveAiOpen = aiPanelOpen || urlState.route === 'ai';
  const handleCloseAi = () => {
    setAiPanelOpen(false);
    if (urlState.route === 'ai') {
      onNavigate({ route: 'explore' });
    }
  };

  if (urlState.route === 'log' || urlState.route === 'settings') {
    const outerSingleCols = effectiveAiOpen
      ? 'grid-cols-1 md:grid-cols-[minmax(0,1fr)_22rem]'
      : 'grid-cols-1 md:grid-cols-[minmax(0,1fr)_0rem]';

    return (
      <main
        className={`grid ${outerSingleCols} grid-rows-1 transition-[grid-template-columns] duration-200 ease-out flex-1 min-w-0 min-h-0 overflow-hidden`}
      >
        <div className="p-3 md:p-4 min-w-0 min-h-0 overflow-hidden">
          <ErrorBoundary FallbackComponent={PaneErrorFallback} resetKeys={[urlState.route]}>
            {urlState.route === 'settings' ? (
              <SettingsView />
            ) : (
              <PanePlaceholder
                title="Shared Ride Log & Memory"
                subtitle={
                  household.members.length >= 2 && stats
                    ? `Wife-friendly history, credit gaps, and personal return-trip notes (${stats.bothCount} shared / ${stats.totalOperatingCoasters} operating coasters).`
                    : `Ride history and personal return-trip notes (${stats?.totalOperatingCoasters ?? 0} operating coasters tracked).`
                }
              >
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Route #log active inside locked CSS Grid shell.</span>
                </div>
              </PanePlaceholder>
            )}
          </ErrorBoundary>
        </div>

        <ErrorBoundary FallbackComponent={PaneErrorFallback}>
          <DockedAiDrawer open={effectiveAiOpen} onClose={handleCloseAi} />
        </ErrorBoundary>
      </main>
    );
  }

  const isTrips = urlState.route === 'trips';
  const isAiRoute = urlState.route === 'ai';
  const outerDualCols = effectiveAiOpen
    ? 'grid-cols-1 md:grid-cols-[minmax(0,55fr)_minmax(0,45fr)] lg:grid-cols-[minmax(0,1fr)_22rem]'
    : 'grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,0fr)] lg:grid-cols-[minmax(0,1fr)_0rem]';

  return (
    <>
      {isAiRoute && (
        <main className="md:hidden grid grid-cols-1 grid-rows-1 flex-1 min-w-0 min-h-0 p-3 overflow-hidden">
          <ErrorBoundary FallbackComponent={PaneErrorFallback}>
            <section className="bg-gradient-to-b from-blue-950/90 via-slate-900 to-slate-950 border border-blue-500/35 rounded-2xl p-4 flex flex-col gap-3 min-w-0 min-h-0 h-full overflow-y-auto">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-blue-700 text-blue-100 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </span>
                <h2 className="text-base font-bold text-blue-100">AI Co-Planner</h2>
              </div>
              <p className="text-xs text-blue-100/80 leading-relaxed">
                Context-aware Gemini assistant ready for Slice 4A/4B wiring. Tracks your open park or trip automatically without copy-paste context.
              </p>
            </section>
          </ErrorBoundary>
        </main>
      )}

      <main
        className={`${
          isAiRoute ? 'hidden md:grid' : 'grid'
        } ${outerDualCols} grid-rows-1 transition-[grid-template-columns] duration-200 ease-out flex-1 min-w-0 min-h-0 overflow-hidden`}
      >
        <div className="p-3 md:p-4 min-w-0 min-h-0 overflow-hidden">
          {isTrips ? (
            <div className="grid grid-cols-1 grid-rows-[minmax(16rem,55dvh)_auto] md:grid-rows-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-rows-1 lg:grid-cols-[minmax(0,1fr)_22rem] gap-3 h-full min-w-0 min-h-0 overflow-y-auto md:overflow-hidden">
              <ErrorBoundary FallbackComponent={PaneErrorFallback}>
                <PanePlaceholder
                  title="Trips — Route Map"
                  subtitle={`${trips.length} saved trip(s) ready for interactive loop polylines in Slice 3A.`}
                  badge="Slice 3A"
                />
              </ErrorBoundary>

              <ErrorBoundary FallbackComponent={PaneErrorFallback}>
                <PanePlaceholder
                  title="Day Plans & Feasibility"
                  subtitle="Leg drive times, corridor stepping-stones, and constraint checks land in Slice 3A/3B."
                  badge="Slice 3A"
                />
              </ErrorBoundary>
            </div>
          ) : (
            <ExploreWorkspace urlState={urlState} onNavigate={onNavigate} />
          )}
        </div>

        <ErrorBoundary FallbackComponent={PaneErrorFallback}>
          <DockedAiDrawer open={effectiveAiOpen} onClose={handleCloseAi} />
        </ErrorBoundary>
      </main>
    </>
  );
}
