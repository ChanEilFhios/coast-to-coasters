import { ArrowLeft, Compass, FilterX, Map as MapIcon, Ticket } from 'lucide-react';
import type { ExploreParkItem } from '../../domain/exploreFilters';
import { formatDriveMinutes } from '../../domain/geoMath';
import type { SisterParkSummary } from '../../domain/mathTypes';
import { getParkChainColor, resolveParkPinColor } from '../../domain/parkColors';
import type { HomeBase, MapColorMode } from '../../domain/types';
import type { MobileExploreMode } from '../../state/ui/uiStore';

export interface SisterParkItem extends SisterParkSummary {
  slug: string;
  isOutsideFilter: boolean;
}

interface ExploreParkSummaryProps {
  item: ExploreParkItem;
  colorBy: MapColorMode;
  homeBase: HomeBase;
  sisterParks: SisterParkItem[];
  sisterRadiusMiles: number;
  filteredCount: number;
  isOutsideFilter: boolean;
  mobileExploreMode: MobileExploreMode;
  onChangeSisterRadius: (miles: number) => void;
  onShowOnMap: () => void;
  onResetFilters: () => void;
  onSelectPark: (slug: string | undefined) => void;
}

const SISTER_RADIUS_PRESETS = [60, 85, 120, 150];

export default function ExploreParkSummary({
  item,
  colorBy,
  homeBase,
  sisterParks,
  sisterRadiusMiles,
  filteredCount,
  isOutsideFilter,
  mobileExploreMode,
  onChangeSisterRadius,
  onShowOnMap,
  onResetFilters,
  onSelectPark,
}: ExploreParkSummaryProps) {
  const headerDotColor = resolveParkPinColor(item, colorBy);
  const radiusOptions = SISTER_RADIUS_PRESETS.includes(sisterRadiusMiles)
    ? SISTER_RADIUS_PRESETS
    : [...SISTER_RADIUS_PRESETS, sisterRadiusMiles].sort((a, b) => a - b);

  return (
    <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5 md:p-4 flex flex-col gap-3 h-full min-w-0 min-h-0 overflow-y-auto">
      <div className="flex items-start justify-between gap-2 min-w-0">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-3 h-3 rounded-full shrink-0"
              style={{
                backgroundColor: headerDotColor.fill,
                border: `1.5px solid ${headerDotColor.stroke}`,
              }}
            />
            <h2 className="text-base md:text-lg font-bold text-white truncate">
              {item.park.name}
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            {item.park.chain} · {item.park.city}, {item.park.state}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {mobileExploreMode === 'list' && (
            <button
              type="button"
              onClick={onShowOnMap}
              className="md:hidden inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer"
            >
              <MapIcon className="w-3.5 h-3.5 shrink-0" />
              <span>Map</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onSelectPark(undefined)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>All ({filteredCount})</span>
          </button>
        </div>
      </div>

      {isOutsideFilter && (
        <div
          role="status"
          className="rounded-xl bg-amber-500/10 border border-amber-500/40 px-2.5 py-2 flex items-center justify-between gap-2 text-xs text-amber-200"
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <FilterX className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
            <span>Shown on map because it is selected — outside active filters.</span>
          </span>
          <button
            type="button"
            onClick={onResetFilters}
            className="shrink-0 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 px-2 py-0.5 text-[11px] font-semibold text-amber-100 transition-colors cursor-pointer"
          >
            Clear filters
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5">
          <div className="text-[11px] text-slate-400">Drive from {homeBase.city}</div>
          <div className="font-bold text-amber-300 mt-0.5">{item.drive.formattedDriveTime}</div>
          <div className="text-[11px] text-slate-400">{item.drive.roadMiles} road mi</div>
        </div>

        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5">
          <div className="text-[11px] text-slate-400">Est. Visit</div>
          <div className="font-bold text-sky-300 mt-0.5">{item.baseline.durationHours} hrs</div>
          <div className="text-[11px] text-slate-400 truncate">
            {item.operatingCoasterCount} operating coasters
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-200 font-medium">
          {item.baseline.visitClassification}
        </span>
        {item.passPrivileges.hasPassAdmission ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 font-semibold">
            <Ticket className="w-3 h-3 shrink-0" />
            Pass Covered{item.passPrivileges.includesFastLane ? ' + Fast Lane' : ''}
          </span>
        ) : (
          <span className="px-2 py-0.5 rounded-full bg-slate-800/80 text-slate-400">
            Separate Ticket
          </span>
        )}
      </div>

      {item.matchedCoasters.length > 0 && (
        <div className="rounded-xl bg-sky-950/35 border border-sky-500/35 p-2.5 space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
            Matched Coasters
          </div>
          <div className="flex flex-wrap gap-1.5">
            {item.matchedCoasters.map((hit) => (
              <span
                key={hit.coaster.id}
                className="text-xs px-2 py-0.5 rounded-full bg-sky-950/80 border border-sky-500/40 text-sky-100 font-medium"
              >
                {hit.coaster.name}
                {hit.matchedFormerName ? ` (fka ${hit.matchedFormerName})` : ''}
                <span className="text-sky-300/80 ml-1">· {hit.coaster.prestige_tier}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-1.5 pt-1 border-t border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200">
            <Compass className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            Sister Parks
          </span>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-400">{sisterParks.length} nearby</span>
            <select
              aria-label="Sister park distance radius"
              value={String(sisterRadiusMiles)}
              onChange={(e) => onChangeSisterRadius(Number(e.target.value))}
              className="bg-slate-950/90 border border-slate-700/80 text-amber-200 text-[11px] font-semibold rounded-lg px-2 py-0.5 cursor-pointer"
            >
              {radiusOptions.map((miles) => (
                <option key={miles} value={miles}>
                  ≤ {miles} mi
                </option>
              ))}
            </select>
          </div>
        </div>

        {sisterParks.length === 0 ? (
          <p className="text-xs text-slate-500">
            No other catalog parks within {sisterRadiusMiles} road miles.
          </p>
        ) : (
          <div className="space-y-1.5">
            {sisterParks.map((sister) => {
              const sisterColor = getParkChainColor(sister.chain);
              return (
                <button
                  key={sister.id}
                  type="button"
                  onClick={() => onSelectPark(sister.slug)}
                  className="w-full flex items-center justify-between gap-2 rounded-xl bg-slate-950/70 hover:bg-slate-800/80 border border-slate-800 hover:border-amber-500/40 px-2.5 py-2 text-left transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: sisterColor.fill,
                        border: `1px solid ${sisterColor.stroke}`,
                      }}
                    />
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold text-slate-100 truncate">
                        {sister.name}
                      </span>
                      {sister.isOutsideFilter && (
                        <span className="block text-[10px] font-medium text-amber-300/85">
                          Outside filter
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="shrink-0 text-[11px] font-medium text-amber-300 tabular-nums">
                    {sister.distance_miles} mi · {formatDriveMinutes(sister.drive_minutes)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <p className="text-[11px] text-slate-500 pt-1">
        Full Time-to-Conquer dial, park intel, and ride cards land in Slice 2A.
      </p>
    </section>
  );
}
