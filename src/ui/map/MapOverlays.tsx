import { CircleDot, Home, LocateFixed, WifiOff } from 'lucide-react';
import type { MapLegendEntry } from '../../domain/parkColors';
import type { HomeBase } from '../../domain/types';

export interface MapOverlaysProps {
  tileOffline: boolean;
  homeBase: HomeBase;
  legend: MapLegendEntry[];
  visibleCount: number;
  hasOutsideFilterPin: boolean;
  totalCount: number;
  showDriveRings: boolean;
  ringAnchorLabel: string;
  onToggleDriveRings: () => void;
  onResetView: () => void;
}

export default function MapOverlays({
  tileOffline,
  homeBase,
  legend,
  visibleCount,
  hasOutsideFilterPin,
  totalCount,
  showDriveRings,
  ringAnchorLabel,
  onToggleDriveRings,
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
        <div
          role="status"
          className="absolute top-3 left-1/2 -translate-x-1/2 z-10 rounded-full bg-slate-950/90 border border-slate-700 px-3 py-1 text-xs font-semibold text-slate-200 shadow-lg whitespace-nowrap"
        >
          {hasOutsideFilterPin
            ? '0 parks match filters · showing selected park'
            : '0 parks match filters'}
        </div>
      )}

      <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleDriveRings}
          aria-pressed={showDriveRings}
          title={
            showDriveRings
              ? `Hide drive-time rings around ${ringAnchorLabel}`
              : `Show drive-time rings around ${ringAnchorLabel}`
          }
          aria-label={`Toggle drive-time rings (${showDriveRings ? 'on' : 'off'})`}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold shadow-lg transition-colors cursor-pointer ${
            showDriveRings
              ? 'bg-blue-950/90 hover:bg-blue-900 border-blue-500/60 text-blue-100'
              : 'bg-slate-950/90 hover:bg-slate-800 border-slate-700 text-slate-300'
          }`}
        >
          <CircleDot className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span className="hidden sm:inline">Rings</span>
        </button>

        <button
          type="button"
          onClick={onResetView}
          title={`Center on ${homeBase.city}, ${homeBase.state}`}
          aria-label={`Reset map view to ${homeBase.city}, ${homeBase.state}`}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950/90 hover:bg-slate-800 border border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-200 shadow-lg transition-colors cursor-pointer"
        >
          <LocateFixed className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="hidden sm:inline">Reset View</span>
        </button>
      </div>

      <div
        aria-label="Park map legend"
        className="absolute bottom-3 left-3 z-10 max-w-[calc(100%-5.5rem)] flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-xl bg-slate-950/85 backdrop-blur border border-slate-800 px-2.5 py-1.5 text-[11px] text-slate-200 shadow-lg"
      >
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-100">
          <span className="w-4 h-4 rounded bg-slate-50 text-slate-950 border border-slate-900 inline-flex items-center justify-center shrink-0">
            <Home className="w-2.5 h-2.5" strokeWidth={2.75} aria-hidden="true" />
          </span>
          Home
        </span>
        {hasOutsideFilterPin && (
          <span className="inline-flex items-center gap-1.5 font-medium text-amber-200">
            <span
              aria-hidden="true"
              className="w-3 h-3 rounded-full border border-dashed border-amber-400 bg-slate-800/80 shrink-0"
            />
            <span>Outside filter</span>
          </span>
        )}
        {legend.map((entry) => (
          <span key={entry.label} className="inline-flex items-center gap-1.5 text-slate-300">
            {entry.monogram ? (
              <span
                className="w-5 h-5 rounded-full inline-flex items-center justify-center text-[9px] font-semibold tracking-wide leading-none shrink-0"
                style={{
                  backgroundColor: entry.fill,
                  border: `1px solid ${entry.stroke}`,
                  color: entry.textColor,
                }}
              >
                {entry.monogram}
              </span>
            ) : (
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: entry.fill, border: `1px solid ${entry.stroke}` }}
              />
            )}
            <span>{entry.label}</span>
          </span>
        ))}
      </div>
    </>
  );
}
