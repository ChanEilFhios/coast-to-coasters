import { ArrowLeft, FilterX, Map as MapIcon, Maximize2, Star } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ExploreParkItem } from '../../domain/exploreFilters';
import { formatVisitDaysLabel } from '../../domain/pacingMath';
import { getParkChainMonogram, resolveParkPinColor } from '../../domain/parkColors';
import { resolveParkIntel, type SisterParkItem } from '../../domain/parkStrategy';
import type { Household, MapColorMode, SimpleVisitDuration } from '../../domain/types';
import type { MobileExploreMode } from '../../state/ui/uiStore';
import CoasterRosterSection from './CoasterRosterSection';
import ParkIntelSection from './ParkIntelSection';
import SisterParksSection from './SisterParksSection';

type ParkSheetTab = 'coasters' | 'info';

interface ParkStrategySheetProps {
  item: ExploreParkItem;
  colorBy: MapColorMode;
  household: Household;
  sisterParks: SisterParkItem[];
  sisterRadiusMiles: number;
  filteredCount: number;
  isOutsideFilter: boolean;
  mobileExploreMode: MobileExploreMode;
  onChangeSisterRadius: (miles: number) => void;
  onShowOnMap: () => void;
  onExpandMobileSheet: () => void;
  onResetFilters: () => void;
  onSelectPark: (slug: string | undefined) => void;
}

const DURATION_BADGE_CLASSES: Record<SimpleVisitDuration, string> = {
  '1/2 Day': 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300',
  'Full Day': 'bg-sky-500/15 border-sky-500/40 text-sky-300',
  '2 Days': 'bg-amber-500/15 border-amber-500/40 text-amber-300',
  '3 Days': 'bg-rose-500/15 border-rose-500/40 text-rose-300',
};

export default function ParkStrategySheet({
  item,
  colorBy,
  household,
  sisterParks,
  sisterRadiusMiles,
  filteredCount,
  isOutsideFilter,
  mobileExploreMode,
  onChangeSisterRadius,
  onShowOnMap,
  onExpandMobileSheet,
  onResetFilters,
  onSelectPark,
}: ParkStrategySheetProps) {
  const [tabState, setTabState] = useState<{ parkId: string; tab: ParkSheetTab }>({
    parkId: item.park.id,
    tab: 'coasters',
  });
  const activeTab: ParkSheetTab = tabState.parkId === item.park.id ? tabState.tab : 'coasters';

  const headerDotColor = resolveParkPinColor(item, colorBy);
  const headerMonogram = getParkChainMonogram(item.park.chain);
  const intel = useMemo(() => resolveParkIntel(item.park), [item.park]);
  const simpleDuration = formatVisitDaysLabel(item.effectiveVisitDays);
  const isMobileFullSheet = mobileExploreMode === 'list';

  const sheetClasses = isMobileFullSheet
    ? 'grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] overflow-hidden md:flex md:flex-col md:overflow-y-auto lg:grid lg:grid-rows-[auto_minmax(0,1fr)] lg:overflow-hidden'
    : 'flex flex-col overflow-y-auto lg:grid lg:grid-cols-1 lg:grid-rows-[auto_minmax(0,1fr)] lg:overflow-hidden';

  const bodyClasses = isMobileFullSheet
    ? 'min-w-0 min-h-0 overflow-y-auto pr-0.5 md:overflow-visible md:shrink-0 md:pr-0 lg:min-h-0 lg:overflow-y-auto lg:pr-0.5'
    : 'min-w-0 shrink-0 lg:min-h-0 lg:overflow-y-auto lg:pr-0.5';

  return (
    <section
      aria-label={`${item.park.name} Strategy Sheet`}
      className={`bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5 md:p-4 h-full min-w-0 min-h-0 gap-3 ${sheetClasses}`}
    >
      <div className="space-y-2.5 min-w-0 shrink-0">
        <div className="flex items-start justify-between gap-2 min-w-0">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 min-w-0">
              {headerMonogram ? (
                <span
                  className="w-6 h-6 rounded-full inline-flex items-center justify-center text-[10px] font-semibold tracking-wide leading-none shrink-0"
                  style={{
                    backgroundColor: headerDotColor.fill,
                    border: `1.5px solid ${headerDotColor.stroke}`,
                    color: headerDotColor.textColor,
                  }}
                >
                  {headerMonogram}
                </span>
              ) : (
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{
                    backgroundColor: headerDotColor.fill,
                    border: `1.5px solid ${headerDotColor.stroke}`,
                  }}
                />
              )}
              <h2 className="text-base md:text-lg font-bold text-white truncate">
                {item.park.name}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
              <span className="truncate">
                {item.park.chain} · {item.park.city}, {item.park.state}
              </span>
              {typeof item.park.consensus_rating === 'number' && (
                <span className="inline-flex items-center gap-0.5 text-slate-200 font-semibold tabular-nums shrink-0">
                  <Star className="w-3 h-3 text-amber-400 shrink-0" aria-hidden="true" />
                  <span>{item.park.consensus_rating.toFixed(1)}</span>
                </span>
              )}
              <span
                className={`px-1.5 py-0.5 rounded-full border text-[10px] font-semibold shrink-0 ${DURATION_BADGE_CLASSES[simpleDuration]}`}
              >
                {simpleDuration}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isMobileFullSheet ? (
              <button
                type="button"
                onClick={onShowOnMap}
                className="md:hidden inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer"
              >
                <MapIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Map</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onExpandMobileSheet}
                className="md:hidden inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-500/20 border border-sky-400/50 text-sky-200 text-xs font-semibold cursor-pointer"
              >
                <Maximize2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Full</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectPark(undefined)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>All ({filteredCount})</span>
            </button>
          </div>
        </div>

        {isOutsideFilter && (
          <div
            role="status"
            className="rounded-xl bg-amber-500/10 border border-amber-500/40 px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs text-amber-200"
          >
            <span className="flex items-center gap-1.5 min-w-0">
              <FilterX className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
              <span className="truncate">Outside active filters</span>
            </span>
            <button
              type="button"
              onClick={onResetFilters}
              className="shrink-0 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 px-2 py-0.5 text-[11px] font-semibold text-amber-100 transition-colors cursor-pointer"
            >
              Clear
            </button>
          </div>
        )}

        <div
          role="tablist"
          aria-label="Park details view"
          className="grid grid-cols-2 gap-1 rounded-xl bg-slate-950/75 border border-slate-800 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'coasters'}
            onClick={() => setTabState({ parkId: item.park.id, tab: 'coasters' })}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'coasters'
                ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            Coasters ({item.operatingCoasterCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'info'}
            onClick={() => setTabState({ parkId: item.park.id, tab: 'info' })}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'info'
                ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            Park Info
          </button>
        </div>
      </div>

      <div className={bodyClasses}>
        {activeTab === 'coasters' ? (
          <CoasterRosterSection
            key={`roster-${item.park.id}`}
            park={item.park}
            household={household}
            matchedCoasters={item.matchedCoasters}
          />
        ) : (
          <div className="space-y-3 pb-2 min-w-0">
            {intel.vibeMarkdown && (
              <p className="text-xs md:text-sm text-slate-200 leading-relaxed">
                {intel.vibeMarkdown}
              </p>
            )}

            <ParkIntelSection
              key={`intel-${item.park.id}`}
              item={item}
              household={household}
            />

            <SisterParksSection
              key={`sisters-${item.park.id}`}
              sisterParks={sisterParks}
              sisterRadiusMiles={sisterRadiusMiles}
              onChangeSisterRadius={onChangeSisterRadius}
              onSelectPark={(slug) => onSelectPark(slug)}
            />
          </div>
        )}
      </div>
    </section>
  );
}
