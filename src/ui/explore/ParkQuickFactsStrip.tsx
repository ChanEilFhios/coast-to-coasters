import { Ticket } from 'lucide-react';
import { useMemo } from 'react';
import { getVisitLengthTier, type ExploreParkItem } from '../../domain/exploreFilters';
import type { PassPrivileges } from '../../domain/mathTypes';
import { calculateParkBaselineHours, countOperatingCoasters } from '../../domain/pacingMath';
import type { Household, PartyPace, TouringStyle, VisitLengthFilter } from '../../domain/types';

interface ParkQuickFactsStripProps {
  item: ExploreParkItem;
  household: Household;
  neverAgainIds: Set<string>;
}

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

const TIER_SHORT_LABELS: Record<VisitLengthFilter, { label: string; className: string }> = {
  half_day: { label: 'Half-Day', className: 'text-emerald-300' },
  single_day: { label: 'Single Day', className: 'text-sky-300' },
  full_day: { label: 'Full Day', className: 'text-amber-300' },
  multi_day: { label: 'Multi-Day', className: 'text-rose-300' },
};

function formatPassPerksLine(priv: PassPrivileges): string {
  const parts: string[] = [];
  if (priv.includesFastLane) parts.push('FL');
  else if (priv.fastLaneExcluded) parts.push('No FL');
  if (priv.includesDining) parts.push('Dining');
  else if (priv.diningExcluded) parts.push('No Dining');
  if (priv.includesParking) parts.push('Parking');
  return parts.length > 0 ? parts.join(' · ') : 'Admission only';
}

export default function ParkQuickFactsStrip({
  item,
  household,
  neverAgainIds,
}: ParkQuickFactsStripProps) {
  const operatingCount = useMemo(() => countOperatingCoasters(item.park), [item.park]);
  const visitTier = getVisitLengthTier(item.baseline.durationHours);
  const tierMeta = TIER_SHORT_LABELS[visitTier];
  const touringStyle = household.preferences.default_pacing_style;
  const partyPace = household.preferences.party_transit_pace;

  const altBaseline = useMemo(
    () =>
      calculateParkBaselineHours(item.park, {
        touringStyle,
        partyPace,
        fastpassStrategy: item.passPrivileges.includesFastLane ? 'standby' : 'express',
        neverAgainCoasterIds: neverAgainIds,
      }),
    [item.park, touringStyle, partyPace, item.passPrivileges.includesFastLane, neverAgainIds]
  );

  const altEstimateLabel = item.passPrivileges.includesFastLane
    ? `${altBaseline.durationHours}h standby`
    : `${altBaseline.durationHours}h w/ FL`;

  return (
    <section
      aria-label="Park Quick Facts"
      className="rounded-xl bg-slate-950/75 border border-slate-800 px-2.5 py-2 space-y-1.5 min-w-0"
    >
      <div className="grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.05fr)_minmax(0,1.1fr)] gap-2 min-w-0">
        <div className="min-w-0">
          <div className="text-[10px] text-slate-400 truncate">
            From {household.home_base.city}
          </div>
          <div className="text-xs md:text-sm font-bold text-amber-300 tabular-nums truncate">
            {item.drive.formattedDriveTime}
          </div>
          <div className="text-[10px] text-slate-400 tabular-nums truncate">
            {item.drive.roadMiles} road mi
          </div>
        </div>

        <div className="min-w-0">
          <div className="text-[10px] text-slate-400 truncate">Est. Visit</div>
          <div className="flex flex-wrap items-baseline gap-x-1 min-w-0">
            <span className="text-xs md:text-sm font-bold text-sky-300 tabular-nums">
              {item.baseline.durationHours}h
            </span>
            <span className={`text-[10px] font-semibold truncate ${tierMeta.className}`}>
              {tierMeta.label}
            </span>
          </div>
          <div className="text-[10px] text-slate-400 tabular-nums truncate">
            {altEstimateLabel}
          </div>
        </div>

        <div className="min-w-0">
          <div className="text-[10px] text-slate-400 truncate">Pass</div>
          {item.passPrivileges.hasPassAdmission ? (
            <>
              <div className="inline-flex items-center gap-1 text-xs md:text-sm font-bold text-amber-300 max-w-full">
                <Ticket className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span className="truncate">Covered</span>
              </div>
              <div className="text-[10px] text-slate-300 leading-tight truncate">
                {formatPassPerksLine(item.passPrivileges)}
              </div>
            </>
          ) : (
            <>
              <div className="text-xs md:text-sm font-semibold text-slate-300 truncate">
                Ticket
              </div>
              <div className="text-[10px] text-slate-500 truncate">Not on pass</div>
            </>
          )}
        </div>
      </div>

      <div className="border-t border-slate-800/70 pt-1 text-[10px] text-slate-400 truncate">
        {item.baseline.activeCoasterCount} of {operatingCount} operating coasters ·{' '}
        {STYLE_LABELS[touringStyle]} · {PACE_LABELS[partyPace]}
      </div>
    </section>
  );
}
