import { ExternalLink } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ExploreParkItem } from '../../domain/exploreFilters';
import { resolveParkIntel, type SisterParkItem } from '../../domain/parkStrategy';
import type { FlatRideCategory, Household, LooseArticlePolicy } from '../../domain/types';
import MarkdownBlock from '../shared/MarkdownBlock';
import ParkBeforeYouGoSection from './ParkBeforeYouGoSection';
import ParkCalendarSection from './ParkCalendarSection';
import ParkDiningCard from './ParkDiningCard';
import ParkInfoAccordionRow from './ParkInfoAccordionRow';
import SisterParksSection from './SisterParksSection';

type ParkInfoSectionId = 'calendar' | 'before_you_go' | 'strategy' | 'dining' | 'beyond' | 'nearby';

const FLAT_CATEGORY_LABELS: Record<FlatRideCategory, string> = {
  thrill_flat: 'Thrill Flat',
  dark_ride: 'Dark Ride',
  classic_flat: 'Classic',
  water_ride: 'Water Ride',
  observation: 'Observation',
};

const LOOSE_ARTICLE_SHORT: Record<LooseArticlePolicy, string> = {
  bins: 'Station Bins',
  free_lockers: 'Free Lockers',
  paid_lockers: 'Paid Lockers',
  mixed: 'Mixed',
};

interface ParkIntelSectionProps {
  item: ExploreParkItem;
  household: Household;
  sisterParks: SisterParkItem[];
  sisterRadiusMiles: number;
  onChangeSisterRadius: (miles: number) => void;
  onSelectPark: (slug: string) => void;
}

export default function ParkIntelSection({
  item,
  household,
  sisterParks,
  sisterRadiusMiles,
  onChangeSisterRadius,
  onSelectPark,
}: ParkIntelSectionProps) {
  const { park, drive } = item;
  const [openSection, setOpenSection] = useState<ParkInfoSectionId | null>(null);
  const intel = useMemo(() => resolveParkIntel(park), [park]);

  const toggle = (id: ParkInfoSectionId) => {
    setOpenSection((prev) => (prev === id ? null : id));
  };

  const hasCalendar = Boolean(
    park.operating_calendar.summary ||
      park.operating_calendar.daily_window ||
      park.operating_calendar.weekend_only_windows ||
      park.seasonal_events.length > 0
  );
  const hasStrategy = Boolean(
    intel.ropeDropMarkdown ||
      park.reliability_and_weather_note ||
      intel.shadeMarkdown ||
      intel.otherNotesMarkdown
  );
  const hasDining = Boolean(
    park.dining.overview.trim() ||
      intel.diningMarkdown ||
      park.dining.must_eats.length > 0 ||
      park.dining.best_times_and_tips.trim()
  );
  const hasBeyond = park.beyond_coasters.length > 0 || park.notable_flat_rides.length > 0;
  const hotelSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(
    `hotels near ${park.name} ${park.city} ${park.state}`
  )}`;

  const shadeLabel = intel.shadeRatingTier ?? '—';
  const calendarPreview =
    park.seasonal_events.length > 0
      ? `${park.seasonal_events.length} event${park.seasonal_events.length === 1 ? '' : 's'}`
      : 'Operating season';
  const strategyPreview =
    intel.shadeRatingTier === 'Indoor'
      ? 'Indoor'
      : intel.shadeRatingTier
        ? `${intel.shadeRatingTier} shade`
        : 'Rope-drop & tips';
  const diningPreview = park.dining.must_eats.length > 0 ? `${park.dining.must_eats.length} must-eats` : 'Food & tips';
  const beyondPreview =
    park.notable_flat_rides.length > 0 ? `${park.notable_flat_rides.length} flat rides` : `${park.beyond_coasters.length} highlights`;
  const beforeYouGoPreview =
    park.loose_article_policy === 'bins'
      ? park.parking_note ? 'Parking · Bins' : 'Station Bins'
      : park.parking_note ? 'Parking · Lockers' : 'Lockers · Policies';

  return (
    <div className="space-y-3 pb-2 min-w-0">
      {intel.vibeMarkdown && (
        <p className="text-xs md:text-sm text-slate-200 leading-relaxed">
          {intel.vibeMarkdown}
        </p>
      )}

      {/* Always-visible compact Quick Facts strip */}
      <div className="rounded-xl bg-slate-950/60 border border-slate-800 px-3 py-2.5 space-y-2">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
          <div className="min-w-0">
            <dt className="text-[10px] text-slate-500">Drive from {household.home_base.city}</dt>
            <dd className="text-amber-300 font-semibold tabular-nums truncate">
              {drive.formattedDriveTime} · {drive.roadMiles} mi
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[10px] text-slate-500">Loose Articles</dt>
            <dd className="text-slate-200 font-medium truncate">
              {LOOSE_ARTICLE_SHORT[park.loose_article_policy]}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[10px] text-slate-500">Shade</dt>
            <dd className="text-slate-200 font-medium truncate">{shadeLabel}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[10px] text-slate-500">Topography</dt>
            <dd className="text-slate-200 font-medium truncate">{park.topography}</dd>
          </div>
        </dl>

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

      {/* Single-open purpose-driven accordion stack */}
      <div className="rounded-xl bg-slate-950/60 border border-slate-800 divide-y divide-slate-800/80 overflow-hidden">
        {hasCalendar && (
          <ParkInfoAccordionRow
            title="Calendar & Events"
            preview={calendarPreview}
            isOpen={openSection === 'calendar'}
            onToggle={() => toggle('calendar')}
          >
            <ParkCalendarSection park={park} />
          </ParkInfoAccordionRow>
        )}

        <ParkInfoAccordionRow
          title="Before You Go"
          preview={beforeYouGoPreview}
          isOpen={openSection === 'before_you_go'}
          onToggle={() => toggle('before_you_go')}
        >
          <ParkBeforeYouGoSection park={park} />
        </ParkInfoAccordionRow>

        {hasStrategy && (
          <ParkInfoAccordionRow
            title="Strategy & Tips"
            preview={strategyPreview}
            isOpen={openSection === 'strategy'}
            onToggle={() => toggle('strategy')}
          >
            <div className="divide-y divide-slate-800/70">
              {intel.ropeDropMarkdown && (
                <div className="space-y-1 py-2 first:pt-0 last:pb-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Rope-Drop & Touring</div>
                  <MarkdownBlock content={intel.ropeDropMarkdown} size="sm" />
                </div>
              )}
              {park.reliability_and_weather_note && (
                <div className="space-y-1 py-2 first:pt-0 last:pb-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Reliability & Weather</div>
                  <p className="text-[11px] text-slate-300 leading-snug">{park.reliability_and_weather_note}</p>
                </div>
              )}
              {intel.shadeMarkdown && (
                <div className="space-y-1 py-2 first:pt-0 last:pb-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Shade & Heat</div>
                  <MarkdownBlock content={intel.shadeMarkdown} size="sm" />
                </div>
              )}
              {intel.otherNotesMarkdown && (
                <div className="space-y-1 py-2 first:pt-0 last:pb-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Other Notes</div>
                  <MarkdownBlock content={intel.otherNotesMarkdown} size="sm" />
                </div>
              )}
            </div>
          </ParkInfoAccordionRow>
        )}

        {hasDining && (
          <ParkInfoAccordionRow
            title="Dining"
            preview={diningPreview}
            isOpen={openSection === 'dining'}
            onToggle={() => toggle('dining')}
          >
            <ParkDiningCard dining={park.dining} fallbackOverview={intel.diningMarkdown} />
          </ParkInfoAccordionRow>
        )}

        {hasBeyond && (
          <ParkInfoAccordionRow
            title="Flat Rides & Beyond"
            preview={beyondPreview}
            isOpen={openSection === 'beyond'}
            onToggle={() => toggle('beyond')}
          >
            <div className="space-y-2.5">
              {park.beyond_coasters.length > 0 && (
                <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-200">
                  {park.beyond_coasters.map((highlight) => (
                    <li key={highlight} className="leading-snug">
                      {highlight}
                    </li>
                  ))}
                </ul>
              )}
              {park.notable_flat_rides.length > 0 && (
                <div className="divide-y divide-slate-800/70">
                  {park.notable_flat_rides.map((ride) => (
                    <div key={ride.name} className="py-1.5 first:pt-0 last:pb-0 space-y-0.5">
                      <div className="text-[11px]">
                        <span className="font-semibold text-slate-100">{ride.name}</span>
                        <span className="text-slate-400">
                          {' '}
                          · {FLAT_CATEGORY_LABELS[ride.category]}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-snug">{ride.note}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </ParkInfoAccordionRow>
        )}

        <ParkInfoAccordionRow
          title="Lodging & Sister Parks"
          preview={`${sisterParks.length} nearby`}
          isOpen={openSection === 'nearby'}
          onToggle={() => toggle('nearby')}
        >
          <div className="space-y-3">
            <div className="space-y-1.5 pb-2 border-b border-slate-800/70">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Lodging & Area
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
              {intel.lodgingMarkdown && (
                <MarkdownBlock content={intel.lodgingMarkdown} size="sm" />
              )}
            </div>
            <SisterParksSection
              sisterParks={sisterParks}
              sisterRadiusMiles={sisterRadiusMiles}
              onChangeSisterRadius={onChangeSisterRadius}
              onSelectPark={onSelectPark}
            />
          </div>
        </ParkInfoAccordionRow>
      </div>

      <p className="text-[10px] text-slate-500 leading-snug">
        AI-gathered from public web sources ({park.freshness.last_verified_at}) and may be
        inaccurate or outdated — verify hours, ride status, and policies directly with the park.
      </p>
    </div>
  );
}
