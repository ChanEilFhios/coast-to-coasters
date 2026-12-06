import { LocateFixed, WifiOff } from 'lucide-react';
import type { MapLegendEntry } from '../../domain/parkColors';
import type { HomeBase } from '../../domain/types';

export interface MapOverlaysProps {
  tileOffline: boolean;
  homeBase: HomeBase;
  legend: MapLegendEntry[];
  visibleCount: number;
  totalCount: number;
  onResetView: () => void;
}

export default function MapOverlays({
  tileOffline,
  homeBase,
  legend,
  visibleCount,
  totalCount,
  onResetView,
}: MapOverlaysProps) {
  return (
    <>
      {tileOffline && (
        <div className="absolute top-3 left-14 z-10 inline-flex items-center gap-1.5 rounded-full bg-slate-950/90 border border-amber-500/40 px-2.5 py-1 text-xs font-medium text-amber-300 shadow">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>Offline basemap</span>
        </div>
      )}

      {visibleCount === 0 && totalCount > 0 && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 rounded-full bg-slate-950/90 border border-slate-700 px-3 py-1 text-xs font-semibold text-slate-200 shadow-lg whitespace-nowrap">
          0 parks match filters
        </div>
      )}

      <button
        type="button"
        onClick={onResetView}
        title={`Center on ${homeBase.city}, ${homeBase.state}`}
        aria-label={`Reset map view to ${homeBase.city}, ${homeBase.state}`}
        className="absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-xl bg-slate-950/90 hover:bg-slate-800 border border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-200 shadow-lg transition-colors cursor-pointer"
      >
        <LocateFixed className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        <span className="hidden sm:inline">Reset View</span>
      </button>

      <div
        aria-label="Park map legend"
        className="absolute bottom-3 left-3 z-10 max-w-[calc(100%-5.5rem)] flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-xl bg-slate-950/85 backdrop-blur border border-slate-800 px-2.5 py-1.5 text-[11px] text-slate-200 shadow-lg"
      >
        <span className="inline-flex items-center gap-1.5 font-medium text-amber-300">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400 border border-white shrink-0" />
          Home
        </span>
        {legend.map((entry) => (
          <span key={entry.label} className="inline-flex items-center gap-1.5 text-slate-300">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: entry.fill, border: `1px solid ${entry.stroke}` }}
            />
            <span>{entry.label}</span>
          </span>
        ))}
      </div>
    </>
  );
}
