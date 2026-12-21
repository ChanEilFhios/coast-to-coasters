import { Ban, CheckCircle2, ChevronDown, ChevronRight } from 'lucide-react';
import { useMemo } from 'react';
import { getCoasterHouseholdSummary, parseCoasterProfile } from '../../domain/parkStrategy';
import type { Coaster, CoasterStatus, Household } from '../../domain/types';
import { useHouseholdStore } from '../../state/sync/syncStores';
import CoasterCardDetails from './CoasterCardDetails';

const NON_OPERATING_BADGES: Record<
  Exclude<CoasterStatus, 'operating'>,
  { label: string; className: string }
> = {
  sbno: { label: 'SBNO', className: 'bg-amber-500/15 border-amber-400/50 text-amber-200' },
  under_retrack: {
    label: 'Retrack',
    className: 'bg-amber-500/15 border-amber-400/50 text-amber-200',
  },
  closed_for_season: {
    label: 'Closed',
    className: 'bg-sky-500/15 border-sky-400/45 text-sky-200',
  },
  defunct: { label: 'Defunct', className: 'bg-slate-800 border-slate-700 text-slate-400' },
};

interface CoasterCardProps {
  coaster: Coaster;
  household: Household;
  isMatched: boolean;
  isExpanded: boolean;
  onToggle: () => void;
}

export default function CoasterCard({
  coaster,
  household,
  isMatched,
  isExpanded,
  onToggle,
}: CoasterCardProps) {
  const authUser = useHouseholdStore((s) => s.authUser);
  const profile = useMemo(() => parseCoasterProfile(coaster), [coaster]);
  const creditSummary = useMemo(
    () => getCoasterHouseholdSummary(coaster.id, household),
    [coaster.id, household]
  );
  const selfCredit = authUser
    ? creditSummary.members.find((m) => m.uid === authUser.uid)
    : undefined;
  const statusMeta =
    coaster.status === 'operating' ? null : NON_OPERATING_BADGES[coaster.status];

  const metaParts: string[] = [coaster.type];
  if (typeof coaster.consensus_rating === 'number') {
    metaParts.push(`★ ${coaster.consensus_rating.toFixed(1)}`);
  }
  if (profile.isNightRideNotable) {
    metaParts.push(
      profile.nightRideTier === 'legendary' ? 'Legendary Night Ride' : 'Night Ride'
    );
  }

  return (
    <article
      className={`rounded-xl border transition-colors ${
        isMatched
          ? 'bg-sky-950/35 border-sky-500/50'
          : isExpanded
            ? 'bg-slate-950/90 border-slate-700'
            : 'bg-slate-950/60 border-slate-800/90'
      }`}
    >
      <button
        type="button"
        aria-expanded={isExpanded}
        onClick={onToggle}
        className="w-full text-left px-3 py-2.5 space-y-0.5 cursor-pointer hover:bg-slate-800/35 rounded-xl transition-colors"
      >
        {/* Line 1: Name + personal status icon + highlight tier + chevron */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-xs md:text-sm font-semibold text-slate-100 truncate">
              {coaster.name}
            </span>
            {selfCredit && selfCredit.rideCount > 0 && (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                <span className="sr-only">Ridden</span>
              </>
            )}
            {selfCredit?.neverAgain && (
              <>
                <Ban className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />
                <span className="sr-only">Never Again</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {coaster.tier === 'world_class' && (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-[10px] font-semibold text-amber-300">
                World-Class
              </span>
            )}
            {coaster.tier === 'standout' && (
              <span className="px-1.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/35 text-[10px] font-semibold text-sky-300">
                Standout
              </span>
            )}
            {isExpanded ? (
              <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
            )}
          </div>
        </div>

        {/* Line 2: Quiet metadata + critical gotcha pills only */}
        <div className="flex flex-wrap items-center gap-1.5 min-w-0 text-[11px] text-slate-400">
          <span className="truncate">{metaParts.join(' · ')}</span>
          {statusMeta && (
            <span
              className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${statusMeta.className}`}
            >
              {statusMeta.label}
            </span>
          )}
          {coaster.loose_article_policy === 'metal_detector' && (
            <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 text-[10px] font-medium text-rose-200">
              Metal Detectors
            </span>
          )}
          {isMatched && (
            <span className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/50 text-[10px] font-semibold text-sky-200">
              Match
            </span>
          )}
        </div>
      </button>

      {isExpanded && (
        <CoasterCardDetails
          coaster={coaster}
          profile={profile}
          creditSummary={creditSummary}
        />
      )}
    </article>
  );
}
