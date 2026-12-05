import { BookOpen, Map, Route, Settings, Sparkles } from 'lucide-react';
import { ErrorBoundary } from 'react-error-boundary';
import { computeCreditStats } from '../../domain/pacingMath';
import type { UrlState } from '../../domain/types';
import { useCatalogStore, useHouseholdStore, useTripsStore } from '../../state/sync/syncStores';
import { useUiStore } from '../../state/ui/uiStore';
import AppErrorFallback from '../shared/AppErrorFallback';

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
  const toggleAiPanel = useUiStore((s) => s.toggleAiPanel);

  const stats = computeCreditStats(parks, household);
  const isMapWorkspace = urlState.route === 'explore' || urlState.route === 'trips';

  if (urlState.route === 'ai') {
    return (
      <main className="grid grid-cols-1 grid-rows-1 flex-1 min-w-0 min-h-0 p-3 md:p-4 overflow-hidden">
        <ErrorBoundary FallbackComponent={AppErrorFallback}>
          <PanePlaceholder
            title="AI Co-Planner"
            subtitle="Context-aware Gemini assistant ready for Slice 4A/4B wiring."
          >
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Tracks open park or trip automatically without copy-paste context.</span>
            </div>
          </PanePlaceholder>
        </ErrorBoundary>
      </main>
    );
  }

  if (!isMapWorkspace) {
    const outerSingleCols = aiPanelOpen
      ? 'grid-cols-1 md:grid-cols-[minmax(0,1fr)_22rem]'
      : 'grid-cols-1';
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
      <main className={`grid ${outerSingleCols} grid-rows-1 gap-3 p-3 md:p-4 flex-1 min-w-0 min-h-0 overflow-hidden`}>
        <ErrorBoundary FallbackComponent={AppErrorFallback}>
          <PanePlaceholder title={viewMeta.title} subtitle={viewMeta.subtitle}>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <ViewIcon className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Route #{urlState.route} active inside locked CSS Grid shell.</span>
            </div>
          </PanePlaceholder>
        </ErrorBoundary>

        {aiPanelOpen && (
          <ErrorBoundary FallbackComponent={AppErrorFallback}>
            <aside className="hidden md:flex flex-col min-w-0 min-h-0">
              <PanePlaceholder
                title="Docked AI Co-Planner"
                subtitle="Side-by-side Gemini drawer open on unfolded Fold & Desktop."
              />
            </aside>
          </ErrorBoundary>
        )}
      </main>
    );
  }

  const outerDualCols = aiPanelOpen
    ? 'grid-cols-1 md:grid-cols-[minmax(0,55fr)_minmax(0,45fr)] lg:grid-cols-[minmax(0,1fr)_22rem]'
    : 'grid-cols-1';

  const isTrips = urlState.route === 'trips';

  return (
    <main className={`grid ${outerDualCols} grid-rows-1 gap-3 p-3 md:p-4 flex-1 min-w-0 min-h-0 overflow-hidden`}>
      <div className="grid grid-cols-1 grid-rows-[auto_auto] md:grid-rows-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-rows-1 lg:grid-cols-[minmax(0,1fr)_22rem] gap-3 min-w-0 min-h-0 overflow-y-auto md:overflow-hidden">
        <ErrorBoundary FallbackComponent={AppErrorFallback}>
          <PanePlaceholder
            title={isTrips ? 'Route Loop Map' : 'Interactive Park Atlas'}
            subtitle={
              isTrips
                ? `${trips.length} saved trip(s) ready for interactive loop polylines in Slice 3A.`
                : `Centered on ${household.home_base.city}, ${household.home_base.state} — ${parks.length} curated parks ready for Leaflet pins in Slice 1B.`
            }
          >
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              <button
                type="button"
                onClick={toggleAiPanel}
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>{aiPanelOpen ? 'Hide Docked AI' : 'Show Docked AI'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ route: isTrips ? 'explore' : 'trips' })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium cursor-pointer"
              >
                {isTrips ? <Map className="w-3.5 h-3.5 text-amber-400" /> : <Route className="w-3.5 h-3.5 text-amber-400" />}
                <span>{isTrips ? 'Switch to Atlas' : 'Open Trips'}</span>
              </button>
            </div>
          </PanePlaceholder>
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

      {aiPanelOpen && (
        <ErrorBoundary FallbackComponent={AppErrorFallback}>
          <aside className="hidden md:flex flex-col min-w-0 min-h-0">
            <PanePlaceholder
              title="Docked AI Co-Planner"
              subtitle="Live side-by-side workspace across Unfolded Fold (right col) & Desktop (3rd pane)."
            />
          </aside>
        </ErrorBoundary>
      )}
    </main>
  );
}
