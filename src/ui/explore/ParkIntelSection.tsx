import { ChevronDown, ChevronRight, Info, Sparkles, Sun, Utensils } from 'lucide-react';
import { useMemo, useState } from 'react';
import { parseParkIntel, type ShadeRatingTier } from '../../domain/parkStrategy';
import type { Park } from '../../domain/types';
import MarkdownBlock from '../shared/MarkdownBlock';

interface ParkIntelSectionProps {
  park: Park;
}

const SHADE_BADGE_CLASSES: Record<ShadeRatingTier, string> = {
  Excellent: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300',
  Good: 'bg-sky-500/15 border-sky-500/40 text-sky-300',
  Moderate: 'bg-amber-500/15 border-amber-500/40 text-amber-300',
  Poor: 'bg-rose-500/15 border-rose-500/40 text-rose-300',
  Indoor: 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300',
};

export default function ParkIntelSection({ park }: ParkIntelSectionProps) {
  const [isOpen, setIsOpen] = useState(false);

  const intel = useMemo(
    () => parseParkIntel(park.intelligence_markdown),
    [park.intelligence_markdown]
  );

  return (
    <section
      aria-label="Park Intel"
      className="rounded-xl bg-slate-950/60 border border-slate-800 min-w-0"
    >
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 text-left hover:bg-slate-800/35 rounded-xl transition-colors cursor-pointer min-w-0"
      >
        <span className="inline-flex items-center gap-1.5 min-w-0">
          {isOpen ? (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
          )}
          <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
          <span className="text-xs font-bold text-slate-200 truncate">Park Intel</span>
        </span>

        <span className="flex items-center gap-1.5 shrink-0">
          {intel.shadeRatingTier && (
            <span
              className={`px-1.5 py-0.5 rounded-full border text-[10px] font-semibold ${SHADE_BADGE_CLASSES[intel.shadeRatingTier]}`}
            >
              {intel.shadeRatingTier === 'Indoor'
                ? 'Indoor'
                : `${intel.shadeRatingTier} Shade`}
            </span>
          )}
          <span className="text-[10px] text-slate-400 hidden sm:inline">Vibe · Dining</span>
        </span>
      </button>

      {isOpen && (
        <div className="px-2.5 pb-2.5 pt-1.5 border-t border-slate-800/80 space-y-2">
          {intel.vibeMarkdown && (
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5 space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Overview & Vibe</span>
              </div>
              <MarkdownBlock content={intel.vibeMarkdown} size="sm" />
            </div>
          )}

          {intel.shadeMarkdown && (
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-300">
                  <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Shade & Heat Strategy</span>
                </span>
                {intel.shadeRatingTier && (
                  <span
                    className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${SHADE_BADGE_CLASSES[intel.shadeRatingTier]}`}
                  >
                    {intel.shadeRatingTier === 'Indoor'
                      ? 'Indoor / Climate Controlled'
                      : `${intel.shadeRatingTier} Shade`}
                  </span>
                )}
              </div>
              <MarkdownBlock content={intel.shadeMarkdown} size="sm" />
            </div>
          )}

          {intel.diningMarkdown && (
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5 space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                <Utensils className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Curated Dining & Local Gems</span>
              </div>
              <MarkdownBlock content={intel.diningMarkdown} size="sm" />
            </div>
          )}

          {intel.extraSections.map((section) => (
            <div
              key={section.heading}
              className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5 space-y-1"
            >
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200">
                <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                <span>{section.heading}</span>
              </div>
              <MarkdownBlock content={section.markdown} size="sm" />
            </div>
          ))}

          <div className="text-[10px] text-slate-500 text-right">
            Catalog verified {park.freshness.last_verified_at}
          </div>
        </div>
      )}
    </section>
  );
}
