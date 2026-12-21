import type { Park } from '../../domain/types';

interface ParkCalendarSectionProps {
  park: Park;
}

export default function ParkCalendarSection({ park }: ParkCalendarSectionProps) {
  const { operating_calendar: calendar, seasonal_events: events } = park;
  const hasCalendar = Boolean(
    calendar.summary || calendar.daily_window || calendar.weekend_only_windows
  );

  return (
    <div className="divide-y divide-slate-800/70 text-[11px]">
      {hasCalendar && (
        <div className="pb-2 space-y-0.5">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Operating Calendar
          </div>
          {calendar.summary && (
            <p className="text-slate-200 font-medium">{calendar.summary}</p>
          )}
          {calendar.daily_window && (
            <p className="text-slate-300">
              <span className="text-emerald-300 font-medium">Daily:</span> {calendar.daily_window}
            </p>
          )}
          {calendar.weekend_only_windows && (
            <p className="text-slate-300">
              <span className="text-amber-300 font-medium">Weekends / Select:</span>{' '}
              {calendar.weekend_only_windows}
            </p>
          )}
        </div>
      )}

      {events.length > 0 && (
        <div className="pt-2 first:pt-0 space-y-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Seasonal Events
          </div>
          <div className="divide-y divide-slate-800/60">
            {events.map((event) => (
              <div key={event.name} className="py-1.5 first:pt-0 last:pb-0 space-y-0.5">
                <div>
                  <span className="font-semibold text-slate-100">{event.name}</span>
                  <span className="text-slate-400"> · {event.when}</span>
                </div>
                <p className="text-slate-300 leading-snug">{event.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
