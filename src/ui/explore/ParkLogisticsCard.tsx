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
  const { park, effectiveVisitDays } = item;
  const { operating_calendar: calendar } = park;
  const touringStyle = household.preferences.default_pacing_style;
  const partyPace = household.preferences.party_transit_pace;
  const operatingCount = useMemo(() => countOperatingCoasters(park), [park]);

  return (
    <dl className="divide-y divide-slate-800/70 text-[11px]">
      <div className="py-1.5 first:pt-0 space-y-0.5">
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
        <div className="py-1.5 space-y-0.5">
          <dt className="text-slate-400">Reliability & Weather</dt>
          <dd className="text-slate-300 leading-snug">{park.reliability_and_weather_note}</dd>
        </div>
      )}

      {(calendar.summary || calendar.daily_window || calendar.weekend_only_windows) && (
        <div className="py-1.5 space-y-0.5">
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
        <div className="py-1.5 space-y-0.5">
          <dt className="text-slate-400">Skip-the-Line</dt>
          <dd className="text-slate-200 font-medium">{park.skip_the_line_name}</dd>
        </div>
      )}

      <div className="py-1.5 space-y-0.5">
        <dt className="text-slate-400">
          Loose Articles · {LOOSE_ARTICLE_LABELS[park.loose_article_policy]}
        </dt>
        {park.loose_article_note && (
          <dd className="text-slate-300 leading-snug">{park.loose_article_note}</dd>
        )}
      </div>

      {park.parking_note && (
        <div className="py-1.5 last:pb-0 space-y-0.5">
          <dt className="text-slate-400">Parking</dt>
          <dd className="text-slate-300 leading-snug">{park.parking_note}</dd>
        </div>
      )}
    </dl>
  );
}
