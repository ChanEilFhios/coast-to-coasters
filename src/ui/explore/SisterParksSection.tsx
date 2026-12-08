import { ChevronDown, ChevronRight, Compass } from 'lucide-react';
import { useState } from 'react';
import { formatDriveMinutes } from '../../domain/geoMath';
import { getParkChainColor } from '../../domain/parkColors';
import type { SisterParkItem } from '../../domain/parkStrategy';

interface SisterParksSectionProps {
  sisterParks: SisterParkItem[];
  sisterRadiusMiles: number;
  onChangeSisterRadius: (miles: number) => void;
  onSelectPark: (slug: string) => void;
}

const SISTER_RADIUS_PRESETS = [60, 85, 120, 150];

export default function SisterParksSection({
  sisterParks,
  sisterRadiusMiles,
  onChangeSisterRadius,
  onSelectPark,
}: SisterParksSectionProps) {
  const [isOpen, setIsOpen] = useState(false);

  const radiusOptions = SISTER_RADIUS_PRESETS.includes(sisterRadiusMiles)
    ? SISTER_RADIUS_PRESETS
    : [...SISTER_RADIUS_PRESETS, sisterRadiusMiles].sort((a, b) => a - b);

  return (
    <section
      aria-label="Sister Parks"
      className="rounded-xl bg-slate-950/60 border border-slate-800 min-w-0"
    >
      <div className="flex items-center justify-between gap-2 px-2.5 py-2 min-w-0">
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((prev) => !prev)}
          className="flex-1 flex items-center gap-1.5 min-w-0 text-left cursor-pointer hover:text-white transition-colors"
        >
          {isOpen ? (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
          )}
          <Compass className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
          <span className="text-xs font-bold text-slate-200 truncate">Sister Parks</span>
          <span className="text-[11px] text-slate-400 shrink-0">
            ({sisterParks.length} nearby)
          </span>
        </button>

        <select
          aria-label="Sister park distance radius"
          value={String(sisterRadiusMiles)}
          onChange={(e) => {
            onChangeSisterRadius(Number(e.target.value));
            setIsOpen(true);
          }}
          className="bg-slate-950/90 border border-slate-700/80 text-amber-200 text-[11px] font-semibold rounded-lg px-2 py-0.5 cursor-pointer shrink-0 outline-none focus:border-amber-400 focus:ring-1 focus:ring-inset focus:ring-amber-400 transition-colors"
        >
          {radiusOptions.map((miles) => (
            <option key={miles} value={miles}>
              ≤ {miles} mi
            </option>
          ))}
        </select>
      </div>

      {isOpen && (
        <div className="px-2.5 pb-2.5 pt-1.5 border-t border-slate-800/80 space-y-1.5">
          {sisterParks.length === 0 ? (
            <p className="text-xs text-slate-500">
              No other catalog parks within {sisterRadiusMiles} road miles.
            </p>
          ) : (
            sisterParks.map((sister) => {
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
            })
          )}
        </div>
      )}
    </section>
  );
}
