import {
  BedDouble,
  Calendar,
  ChevronDown,
  ChevronRight,
  Compass,
  ExternalLink,
  Info,
  Sparkles,
  Sun,
  Utensils,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { parseParkIntel } from '../../domain/parkStrategy';
import type { LooseArticlePolicy, Park, ShadeRating } from '../../domain/types';
import MarkdownBlock from '../shared/MarkdownBlock';

interface ParkIntelSectionProps {
  park: Park;
}

const SHADE_BADGE_CLASSES: Record<ShadeRating, string> = {
  Excellent: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300',
  Good: 'bg-sky-500/15 border-sky-500/40 text-sky-300',
  Moderate: 'bg-amber-500/15 border-amber-500/40 text-amber-300',
  Poor: 'bg-rose-500/15 border-rose-500/40 text-rose-300',
  Indoor: 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300',
};

const LOOSE_ARTICLE_LABELS: Record<LooseArticlePolicy, string> = {
  bins: 'Station Bins',
  free_lockers: 'Free Lockers',
  paid_lockers: 'Paid Lockers',
  mixed: 'Mixed (Bins + Lockers)',
};

export default function ParkIntelSection({ park }: ParkIntelSectionProps) {
  const [isOpen, setIsOpen] = useState(false);

  const intel = useMemo(
    () => parseParkIntel(park.intelligence_markdown),
    [park.intelligence_markdown]
  );

  const effectiveShadeTier: ShadeRating | null = park.shade_rating ?? intel.shadeRatingTier;
  const hasLogistics = Boolean(
    park.operating_season ||
      park.seasonal_events.length > 0 ||
      park.skip_the_line_name ||
      park.loose_article_note ||
      park.parking_note ||
      park.website_url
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
          {effectiveShadeTier && (
            <span
              className={`px-1.5 py-0.5 rounded-full border text-[10px] font-semibold ${SHADE_BADGE_CLASSES[effectiveShadeTier]}`}
            >
              {effectiveShadeTier === 'Indoor' ? 'Indoor' : `${effectiveShadeTier} Shade`}
            </span>
          )}
          <span className="text-[10px] text-slate-400 hidden sm:inline">Vibe · Dining</span>
        </span>
      </button>

      {isOpen && (
        <div className="px-2.5 pb-2.5 pt-1.5 border-t border-slate-800/80 space-y-2">
          {hasLogistics && (
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-sky-300">
                  <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Logistics & Seasonality</span>
                </span>
                {park.website_url && (
                  <a
                    href={park.website_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 hover:text-amber-200"
                  >
                    <span>Official Site</span>
                    <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                  </a>
                )}
              </div>

              <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                {park.operating_season && (
                  <div className="col-span-2">
                    <dt className="text-slate-400">Operating Season</dt>
                    <dd className="text-slate-200 font-medium">{park.operating_season}</dd>
                  </div>
                )}
                {park.skip_the_line_name && (
                  <div>
                    <dt className="text-slate-400">Skip-the-Line</dt>
                    <dd className="text-slate-200 font-medium">{park.skip_the_line_name}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-slate-400">Topography</dt>
                  <dd className="text-slate-200 font-medium">{park.topography}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-slate-400">
                    Loose Articles · {LOOSE_ARTICLE_LABELS[park.loose_article_policy]}
                  </dt>
                  {park.loose_article_note && (
                    <dd className="text-slate-300">{park.loose_article_note}</dd>
                  )}
                </div>
                {park.parking_note && (
                  <div className="col-span-2">
                    <dt className="text-slate-400">Parking</dt>
                    <dd className="text-slate-300">{park.parking_note}</dd>
                  </div>
                )}
              </dl>

              {park.seasonal_events.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {park.seasonal_events.map((event) => (
                    <span
                      key={event}
                      className="px-1.5 py-0.5 rounded-full bg-indigo-500/15 border border-indigo-400/35 text-[10px] font-medium text-indigo-200"
                    >
                      {event}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {intel.vibeMarkdown && (
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5 space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Overview & Vibe</span>
              </div>
              <MarkdownBlock content={intel.vibeMarkdown} size="sm" />
            </div>
          )}

          {intel.ropeDropMarkdown && (
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5 space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-300">
                <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Rope-Drop & Touring Strategy</span>
              </div>
              <MarkdownBlock content={intel.ropeDropMarkdown} size="sm" />
            </div>
          )}

          {intel.shadeMarkdown && (
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-300">
                  <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Shade & Heat Strategy</span>
                </span>
                {effectiveShadeTier && (
                  <span
                    className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${SHADE_BADGE_CLASSES[effectiveShadeTier]}`}
                  >
                    {effectiveShadeTier === 'Indoor'
                      ? 'Indoor / Climate Controlled'
                      : `${effectiveShadeTier} Shade`}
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

          {intel.lodgingMarkdown && (
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5 space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-300">
                <BedDouble className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Lodging & Nearby Area</span>
              </div>
              <MarkdownBlock content={intel.lodgingMarkdown} size="sm" />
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
