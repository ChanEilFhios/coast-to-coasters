import { Calendar, ExternalLink } from 'lucide-react';
import type { LooseArticlePolicy, Park } from '../../domain/types';

interface ParkLogisticsCardProps {
  park: Park;
}

const LOOSE_ARTICLE_LABELS: Record<LooseArticlePolicy, string> = {
  bins: 'Station Bins',
  free_lockers: 'Free Lockers',
  paid_lockers: 'Paid Lockers',
  mixed: 'Mixed (Bins + Lockers)',
};

export default function ParkLogisticsCard({ park }: ParkLogisticsCardProps) {
  const { operating_calendar: calendar } = park;
  const hasAny = Boolean(
    calendar.summary ||
      calendar.daily_window ||
      calendar.weekend_only_windows ||
      park.seasonal_events.length > 0 ||
      park.skip_the_line_name ||
      park.loose_article_note ||
      park.parking_note ||
      park.website_url
  );
  if (!hasAny) return null;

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
        {(calendar.summary || calendar.daily_window || calendar.weekend_only_windows) && (
          <div className="col-span-2 space-y-0.5">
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

      {park.seasonal_events.length > 0 && (
        <div className="space-y-1.5 pt-1.5 border-t border-slate-800/80">
          <div className="text-[11px] font-semibold text-slate-300">Seasonal Events</div>
          {park.seasonal_events.map((event) => (
            <div
              key={event.name}
              className="rounded-lg bg-slate-900/90 border border-slate-800/90 px-2 py-1.5 space-y-0.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-[11px] font-semibold text-indigo-200">{event.name}</span>
                <span className="px-1.5 py-0.5 rounded-full bg-indigo-500/15 border border-indigo-400/35 text-[10px] font-medium text-indigo-200">
                  {event.when}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-snug">{event.description}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
