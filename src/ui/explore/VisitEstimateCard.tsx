import { Clock } from 'lucide-react';
import { useMemo } from 'react';
import { getVisitLengthTier } from '../../domain/exploreFilters';
import type { ParkBaselineResult, PassPrivileges } from '../../domain/mathTypes';
import { calculateParkBaselineHours, countOperatingCoasters } from '../../domain/pacingMath';
import type {
  Household,
  Park,
  PartyPace,
  TouringStyle,
  VisitLengthFilter,
} from '../../domain/types';

interface VisitEstimateCardProps {
  park: Park;
  household: Household;
  passPrivileges: PassPrivileges;
  baseline: ParkBaselineResult;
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

const TIER_BADGE_STYLES: Record<VisitLengthFilter, string> = {
  half_day: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300',
  single_day: 'bg-sky-500/15 border-sky-500/40 text-sky-300',
  full_day: 'bg-amber-500/15 border-amber-500/40 text-amber-300',
  multi_day: 'bg-rose-500/15 border-rose-500/40 text-rose-300',
};

const TIER_SEGMENTS: Array<{ tier: VisitLengthFilter; label: string; activeClass: string }> = [
  { tier: 'half_day', label: '≤4.5h', activeClass: 'bg-emerald-400' },
  { tier: 'single_day', label: '5–8.5h', activeClass: 'bg-sky-400' },
  { tier: 'full_day', label: '9–12h', activeClass: 'bg-amber-400' },
  { tier: 'multi_day', label: '12h+', activeClass: 'bg-rose-400' },
];

export default function VisitEstimateCard({
  park,
  household,
  passPrivileges,
  baseline,
  neverAgainIds,
}: VisitEstimateCardProps) {
  const operatingCount = useMemo(() => countOperatingCoasters(park), [park]);
  const visitTier = getVisitLengthTier(baseline.durationHours);
  const touringStyle = household.preferences.default_pacing_style;
  const partyPace = household.preferences.party_transit_pace;

  const altBaseline = useMemo(
    () =>
      calculateParkBaselineHours(park, {
        touringStyle,
        partyPace,
        fastpassStrategy: passPrivileges.includesFastLane ? 'standby' : 'express',
        neverAgainCoasterIds: neverAgainIds,
      }),
    [park, touringStyle, partyPace, passPrivileges.includesFastLane, neverAgainIds]
  );

  const queueComparison = passPrivileges.includesFastLane
    ? `Pass Fast Lane · ${altBaseline.durationHours}h standby`
    : `Standby · ${altBaseline.durationHours}h w/ Fast Lane`;

  return (
    <section
      aria-label="Estimated Visit"
      className="rounded-xl bg-slate-950/75 border border-slate-800 p-3 space-y-2 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200">
          <Clock className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
          <span>Estimated Visit</span>
        </div>
        <span
          className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${TIER_BADGE_STYLES[visitTier]}`}
        >
          {baseline.visitClassification}
        </span>
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-2 min-w-0">
        <span className="text-xl font-black text-sky-300 tabular-nums">
          {baseline.durationHours} hrs
        </span>
        <span className="text-[11px] text-slate-300 tabular-nums">{queueComparison}</span>
      </div>

      <div className="grid grid-cols-4 gap-1" aria-hidden="true">
        {TIER_SEGMENTS.map((segment) => (
          <div key={segment.tier} className="space-y-0.5">
            <div
              className={`h-1.5 rounded-full transition-colors ${
                segment.tier === visitTier ? segment.activeClass : 'bg-slate-800'
              }`}
            />
            <div className="text-[9px] text-center text-slate-400 tabular-nums">
              {segment.label}
            </div>
          </div>
        ))}
      </div>

      <div className="text-[11px] text-slate-400">
        {baseline.activeCoasterCount} of {operatingCount} operating coasters ·{' '}
        {STYLE_LABELS[touringStyle]} · {PACE_LABELS[partyPace]}
      </div>
    </section>
  );
}
