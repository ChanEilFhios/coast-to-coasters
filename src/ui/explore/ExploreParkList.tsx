import { MapPin, Star } from 'lucide-react';
import type { ExploreParkItem } from '../../domain/exploreFilters';
import { resolveParkPinColor } from '../../domain/parkColors';
import { formatVisitDaysLabel } from '../../domain/pacingMath';
import type { MapColorMode, SimpleVisitDuration } from '../../domain/types';

interface ExploreParkListProps {
  items: ExploreParkItem[];
  colorBy: MapColorMode;
  selectedParkSlug?: string;
  onSelectPark: (slug: string) => void;
  onResetFilters: () => void;
}

const DURATION_BADGE_CLASSES: Record<SimpleVisitDuration, string> = {
  '1/2 Day': 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300',
  'Full Day': 'bg-sky-500/15 border-sky-500/40 text-sky-300',
  '2 Days': 'bg-amber-500/15 border-amber-500/40 text-amber-300',
  '3 Days': 'bg-rose-500/15 border-rose-500/40 text-rose-300',
};

export default function ExploreParkList({
  items,
  colorBy,
  selectedParkSlug,
  onSelectPark,
  onResetFilters,
}: ExploreParkListProps) {
  if (items.length === 0) {
    return (
      <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 flex flex-col items-center justify-center text-center gap-3 h-full min-w-0 min-h-0">
        <p className="text-sm font-semibold text-slate-200">No parks match your current filters.</p>
        <p className="text-xs text-slate-400">
          Try widening the drive-time cap, changing visit length, or clearing your search.
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
        >
          Reset Filters
        </button>
      </section>
    );
  }

  return (
    <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-3 flex flex-col gap-2.5 h-full min-w-0 min-h-0 overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-1 shrink-0">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Parks ({items.length})
        </h2>
        <span className="text-[11px] text-slate-500">Closest first</span>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-0.5">
        {items.map((item) => {
          const pinColor = resolveParkPinColor(item, colorBy);
          const isSelected = item.park.slug === selectedParkSlug;
          const simpleDuration = formatVisitDaysLabel(item.effectiveVisitDays);

          return (
            <button
              key={item.park.id}
              type="button"
              onClick={() => onSelectPark(item.park.slug)}
              className={`w-full text-left rounded-xl border p-3 transition-colors cursor-pointer space-y-2 ${
                isSelected
                  ? 'bg-blue-950/50 border-blue-500/60'
                  : 'bg-slate-950/60 hover:bg-slate-800/70 border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: pinColor.fill,
                      border: `1px solid ${pinColor.stroke}`,
                    }}
                  />
                  <span className="text-sm font-bold text-white truncate">
                    {item.park.name}
                    {item.park.chain.trim().length > 0 &&
                      item.park.chain.trim().toLowerCase() !== 'independent' && (
                        <>
                          {' '}
                          <span className="font-normal text-slate-400">({item.park.chain})</span>
                        </>
                      )}
                  </span>
                </div>
                {typeof item.park.consensus_rating === 'number' && (
                  <span className="shrink-0 inline-flex items-center gap-0.5 text-xs text-slate-200 font-semibold tabular-nums">
                    <Star className="w-3 h-3 text-amber-400 shrink-0" aria-hidden="true" />
                    <span>{item.park.consensus_rating.toFixed(1)}</span>
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 text-xs text-slate-400 min-w-0">
                <span className="inline-flex items-center gap-1 min-w-0 truncate">
                  <MapPin className="w-3 h-3 text-slate-500 shrink-0" />
                  <span className="truncate">
                    {item.park.city}, {item.park.state}
                  </span>
                </span>
                <span className="text-amber-300 font-medium tabular-nums shrink-0">
                  {item.drive.formattedDriveTime} · {item.drive.roadMiles} mi
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`shrink-0 inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-semibold ${DURATION_BADGE_CLASSES[simpleDuration]}`}
                  >
                    {simpleDuration}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="tabular-nums">{item.operatingCoasterCount} coasters</span>
                  {item.worldClassCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[10px] font-semibold text-amber-300 tabular-nums">
                      {item.worldClassCount} World-Class
                    </span>
                  )}
                </div>
              </div>

              {item.matchedCoasters.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {item.matchedCoasters.slice(0, 3).map((hit) => (
                    <span
                      key={hit.coaster.id}
                      className="text-[11px] px-2 py-0.5 rounded-full bg-sky-950/70 border border-sky-500/40 text-sky-200 font-medium"
                    >
                      {hit.coaster.name}
                      {hit.matchedFormerName ? ` (fka ${hit.matchedFormerName})` : ''}
                    </span>
                  ))}
                  {item.matchedCoasters.length > 3 && (
                    <span className="text-[11px] text-sky-300 font-medium self-center">
                      +{item.matchedCoasters.length - 3} more
                    </span>
                  )}
                </div>
              )}
            </button>
          );
        })}

        <p className="px-1 pt-1 text-[10px] text-slate-500 leading-snug">
          Park & ride details are AI-gathered from public web sources and may be inaccurate or
          outdated — verify directly with each park before visiting.
        </p>
      </div>
    </section>
  );
}
