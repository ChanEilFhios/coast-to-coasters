import {
  BedDouble,
  Calendar,
  ChevronDown,
  ChevronRight,
  Compass,
  ExternalLink,
  FerrisWheel,
  Info,
  Sparkles,
  Sun,
  Trees,
  Trophy,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ExploreParkItem } from '../../domain/exploreFilters';
import { resolveParkIntel } from '../../domain/parkStrategy';
import type { FlatRideCategory, Household, ShadeRating } from '../../domain/types';
import MarkdownBlock from '../shared/MarkdownBlock';
import ParkDiningCard from './ParkDiningCard';
import ParkLogisticsCard from './ParkLogisticsCard';

const FLAT_CATEGORY_META: Record<FlatRideCategory, { label: string; className: string }> = {
  thrill_flat: { label: 'Thrill Flat', className: 'bg-rose-500/15 border-rose-400/35 text-rose-200' },
  dark_ride: { label: 'Dark Ride', className: 'bg-indigo-500/15 border-indigo-400/35 text-indigo-200' },
  classic_flat: { label: 'Classic', className: 'bg-amber-500/15 border-amber-400/35 text-amber-200' },
  water_ride: { label: 'Water Ride', className: 'bg-cyan-500/15 border-cyan-400/35 text-cyan-200' },
  observation: { label: 'Observation', className: 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200' },
};

interface ParkIntelSectionProps {
  item: ExploreParkItem;
  household: Household;
}

const SHADE_BADGE_CLASSES: Record<ShadeRating, string> = {
  Excellent: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300',
  Good: 'bg-sky-500/15 border-sky-500/40 text-sky-300',
  Moderate: 'bg-amber-500/15 border-amber-500/40 text-amber-300',
  Poor: 'bg-rose-500/15 border-rose-500/40 text-rose-300',
  Indoor: 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300',
};

export default function ParkIntelSection({
  item,
  household,
}: ParkIntelSectionProps) {
  const { park, worldClassCount } = item;
  const [isOpen, setIsOpen] = useState(false);

  const intel = useMemo(() => resolveParkIntel(park), [park]);
  const effectiveShadeTier = intel.shadeRatingTier;
  const hotelSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(
    `hotels near ${park.name} ${park.city} ${park.state}`
  )}`;
  const headerMeta =
    park.seasonal_events.length > 0
      ? `Drive · Logistics · ${park.seasonal_events.length} event${park.seasonal_events.length > 1 ? 's' : ''}`
      : 'Drive · Logistics · Tips';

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
        <span className="text-[10px] text-slate-400 shrink-0">{headerMeta}</span>
      </button>

      {isOpen && (
        <div className="px-2.5 pb-2.5 pt-1.5 border-t border-slate-800/80 space-y-2">
          <ParkLogisticsCard item={item} household={household} />

          {park.beyond_coasters.length > 0 && (
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5 space-y-1.5 text-xs">
              <div className="inline-flex items-center gap-1.5 font-bold text-emerald-300">
                <Trees className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Beyond the Coasters</span>
              </div>
              <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-200">
                {park.beyond_coasters.map((highlight) => (
                  <li key={highlight} className="leading-snug">
                    {highlight}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {park.notable_flat_rides.length > 0 && (
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5 space-y-1.5 text-xs">
              <div className="inline-flex items-center gap-1.5 font-bold text-cyan-300">
                <FerrisWheel className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Notable Flat & Dark Rides</span>
              </div>
              <div className="space-y-1.5">
                {park.notable_flat_rides.map((ride) => {
                  const meta = FLAT_CATEGORY_META[ride.category];
                  return (
                    <div
                      key={ride.name}
                      className="rounded-lg bg-slate-900/90 border border-slate-800/90 px-2 py-1.5 space-y-0.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-[11px] font-semibold text-slate-100">{ride.name}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded-full border text-[10px] font-medium ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-snug">{ride.note}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {intel.lineupSummary && (
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-200">
                  <Trophy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Coaster Collection</span>
                </span>
                {worldClassCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-[10px] font-semibold text-amber-300">
                    {worldClassCount} World-Class
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{intel.lineupSummary}</p>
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

          <ParkDiningCard dining={park.dining} fallbackOverview={intel.diningMarkdown} />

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

          {intel.lodgingMarkdown && (
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-300">
                  <BedDouble className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Lodging & Nearby Area</span>
                </span>
                <a
                  href={hotelSearchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 hover:text-amber-200"
                >
                  <span>Search Hotels</span>
                  <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                </a>
              </div>
              <MarkdownBlock content={intel.lodgingMarkdown} size="sm" />
            </div>
          )}

          {park.seasonal_events.length > 0 && (
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-300">
                <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Seasonal Events</span>
              </div>
              <div className="space-y-1.5">
                {park.seasonal_events.map((event) => (
                  <div
                    key={event.name}
                    className="rounded-lg bg-slate-900/90 border border-slate-800/90 px-2 py-1.5 space-y-0.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-[11px] font-semibold text-indigo-200">
                        {event.name}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-full bg-indigo-500/15 border border-indigo-400/35 text-[10px] font-medium text-indigo-200">
                        {event.when}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-snug">{event.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {intel.otherNotesMarkdown && (
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5 space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200">
                <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                <span>Other Notes</span>
              </div>
              <MarkdownBlock content={intel.otherNotesMarkdown} size="sm" />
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

          <p className="text-[10px] text-slate-500 leading-snug pt-1 border-t border-slate-800/70">
            AI-gathered from public web sources ({park.freshness.last_verified_at}) and may be
            inaccurate or outdated — verify hours, ride status, and policies directly with the park.
          </p>
        </div>
      )}
    </section>
  );
}
