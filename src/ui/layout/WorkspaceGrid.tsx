import { BookOpen, Settings, Sparkles } from 'lucide-react';
import { useMemo } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { computeCreditStats } from '../../domain/pacingMath';
import type { UrlState } from '../../domain/types';
import { useCatalogStore, useHouseholdStore, useTripsStore } from '../../state/sync/syncStores';
import { useUiStore } from '../../state/ui/uiStore';
import AppErrorFallback from '../shared/AppErrorFallback';
import DockedAiDrawer from './DockedAiDrawer';

interface WorkspaceGridProps {
  urlState: UrlState;
  onNavigate: (next: UrlState) => void;
}

function PanePlaceholder({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 md:p-5 flex flex-col gap-3 min-w-0 min-h-0 h-full overflow-y-auto">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base md:text-lg font-bold text-white truncate">{title}</h2>
        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-amber-400 shrink-0">
          Slice 1A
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
    () => computeCreditStats(parks, household),
    [parks, household]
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
    const viewMeta =
      urlState.route === 'log'
        ? {
            title: 'Shared Ride Log & Memory',
            subtitle: `Wife-friendly history, credit gaps, and personal return-trip notes (${stats.bothCount} shared / ${stats.totalOperatingCoasters} operating coasters).`,
            icon: BookOpen,
          }
        : {
            title: 'Household Settings',
            subtitle: `Google Sign-In, Home Base (${household.home_base.city}, ${household.home_base.state}), season passes, and BYOK Gemini key.`,
            icon: Settings,
          };
    const ViewIcon = viewMeta.icon;

    return (
      <main
        className={`grid ${outerSingleCols} grid-rows-1 transition-[grid-template-columns] duration-200 ease-out flex-1 min-w-0 min-h-0 overflow-hidden`}
      >
        <div className="p-3 md:p-4 min-w-0 min-h-0 overflow-hidden">
          <ErrorBoundary FallbackComponent={AppErrorFallback}>
            <PanePlaceholder title={viewMeta.title} subtitle={viewMeta.subtitle}>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <ViewIcon className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Route #{urlState.route} active inside locked CSS Grid shell.</span>
              </div>
            </PanePlaceholder>
          </ErrorBoundary>
        </div>

        <ErrorBoundary FallbackComponent={AppErrorFallback}>
          <DockedAiDrawer open={effectiveAiOpen} onClose={handleCloseAi} />
        </ErrorBoundary>
      </main>
    );
  }

  const isTrips = urlState.route === 'trips';
  const isAiRoute = urlState.route === 'ai';
  const outerDualCols = effectiveAiOpen
    ? 'grid-cols-1 md:grid-cols-[minmax(0,55fr)_minmax(0,45fr)] lg:grid-cols-[minmax(0,1fr)_22rem]'
    : 'grid-cols-1 md:grid-cols-[minmax(0,1fr)_0fr] lg:grid-cols-[minmax(0,1fr)_0rem]';

  return (
    <>
      {isAiRoute && (
        <main className="md:hidden grid grid-cols-1 grid-rows-1 flex-1 min-w-0 min-h-0 p-3 overflow-hidden">
          <ErrorBoundary FallbackComponent={AppErrorFallback}>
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
          <div className="grid grid-cols-1 grid-rows-[minmax(16rem,55dvh)_auto] md:grid-rows-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-rows-1 lg:grid-cols-[minmax(0,1fr)_22rem] gap-3 h-full min-w-0 min-h-0 overflow-y-auto md:overflow-hidden">
            <ErrorBoundary FallbackComponent={AppErrorFallback}>
              <PanePlaceholder
                title={isTrips ? 'Trips — Route Map' : 'Explore — Park Map'}
                subtitle={
                  isTrips
                    ? `${trips.length} saved trip(s) ready for interactive loop polylines in Slice 3A.`
                    : `Centered on ${household.home_base.city}, ${household.home_base.state} — ${parks.length} curated parks ready for Leaflet pins in Slice 1B.`
                }
              />
            </ErrorBoundary>

            <ErrorBoundary FallbackComponent={AppErrorFallback}>
              <PanePlaceholder
                title={isTrips ? 'Day Plans & Feasibility' : 'Park Strategy Sheet'}
                subtitle={
                  isTrips
                    ? 'Leg drive times, corridor stepping-stones, and constraint checks land in Slice 3A/3B.'
                    : 'Time-to-Conquer pacing dial, food/shade intel, and experience-first rides land in Slice 2A/2B.'
                }
              />
            </ErrorBoundary>
          </div>
        </div>

        <ErrorBoundary FallbackComponent={AppErrorFallback}>
          <DockedAiDrawer open={effectiveAiOpen} onClose={handleCloseAi} />
        </ErrorBoundary>
      </main>
    </>
  );
}
