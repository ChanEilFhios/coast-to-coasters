import { Calendar, ExternalLink } from 'lucide-react';
import { useMemo } from 'react';
import type { ExploreParkItem } from '../../domain/exploreFilters';
import { countOperatingCoasters, formatVisitDaysLabel } from '../../domain/pacingMath';
import type { Household, LooseArticlePolicy, PartyPace, TouringStyle } from '../../domain/types';

interface ParkLogisticsCardProps {
  item: ExploreParkItem;
  household: Household;
}

const LOOSE_ARTICLE_LABELS: Record<LooseArticlePolicy, string> = {
  bins: 'Station Bins',
  free_lockers: 'Free Lockers',
  paid_lockers: 'Paid Lockers',
  mixed: 'Mixed (Bins + Lockers)',
};

const STYLE_LABELS: Record<TouringStyle, string> = {
  credit_run: 'Credit Run',
  balanced: 'Balanced',
  completionist: 'Completionist',
};

const PACE_LABELS: Record<PartyPace, string> = {
  agile_adults: 'Agile',
  relaxed_cruisers: 'Relaxed',
  stroller_family: 'Family',
};

export default function ParkLogisticsCard({
  item,
  household,
}: ParkLogisticsCardProps) {
  const { park, drive, effectiveVisitDays } = item;
  const { operating_calendar: calendar } = park;
  const touringStyle = household.preferences.default_pacing_style;
  const partyPace = household.preferences.party_transit_pace;
  const operatingCount = useMemo(() => countOperatingCoasters(park), [park]);

  return (
    <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5 space-y-2 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-bold text-sky-300">
          <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Logistics & Calendar</span>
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
        <div>
          <dt className="text-slate-400">Drive from {household.home_base.city}</dt>
          <dd className="text-amber-300 font-semibold tabular-nums">
            {drive.formattedDriveTime} · {drive.roadMiles} mi
          </dd>
        </div>

        <div>
          <dt className="text-slate-400">
            Recommended Visit ({STYLE_LABELS[touringStyle]} / {PACE_LABELS[partyPace]})
          </dt>
          <dd className="text-slate-200 font-semibold tabular-nums">
            <span className="text-sky-300">{formatVisitDaysLabel(effectiveVisitDays)}</span>
            <span className="text-slate-400 font-normal">
              {' '}
              · {operatingCount} operating coasters
            </span>
          </dd>
        </div>

        {park.reliability_and_weather_note && (
          <div className="col-span-2 space-y-0.5 pt-1 border-t border-slate-800/70">
            <dt className="text-slate-400">Reliability & Weather</dt>
            <dd className="text-slate-300 leading-snug">{park.reliability_and_weather_note}</dd>
          </div>
        )}

        {(calendar.summary || calendar.daily_window || calendar.weekend_only_windows) && (
          <div className="col-span-2 space-y-0.5 pt-1 border-t border-slate-800/70">
            <dt className="text-slate-400">Operating Calendar</dt>
            {calendar.summary && (
              <dd className="text-slate-200 font-medium">{calendar.summary}</dd>
            )}
            {calendar.daily_window && (
              <dd className="text-slate-300">
                <span className="text-emerald-300 font-medium">Daily:</span> {calendar.daily_window}
              </dd>
            )}
            {calendar.weekend_only_windows && (
              <dd className="text-slate-300">
                <span className="text-amber-300 font-medium">Weekends / Select:</span>{' '}
                {calendar.weekend_only_windows}
              </dd>
            )}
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
    </div>
  );
}
