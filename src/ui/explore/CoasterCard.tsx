import {
  AlertTriangle,
  Building2,
  ChevronDown,
  ChevronRight,
  Clock,
  Moon,
  Star,
  Zap,
} from 'lucide-react';
import { useMemo } from 'react';
import {
  getCoasterHouseholdSummary,
  parseCoasterProfile,
} from '../../domain/parkStrategy';
import type {
  Coaster,
  CoasterLooseArticlePolicy,
  CoasterStatus,
  CoasterTier,
  Household,
} from '../../domain/types';

const LOOSE_ARTICLE_PILLS: Partial<
  Record<CoasterLooseArticlePolicy, { label: string; className: string }>
> = {
  metal_detector: {
    label: 'Metal Detectors',
    className: 'bg-rose-500/15 border-rose-500/40 text-rose-200',
  },
  paid_lockers: {
    label: 'Paid Lockers',
    className: 'bg-amber-500/15 border-amber-500/40 text-amber-200',
  },
  free_lockers: {
    label: 'Free Lockers',
    className: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200',
  },
  zipper_pockets: {
    label: 'Zipper Pockets',
    className: 'bg-sky-500/15 border-sky-500/40 text-sky-200',
  },
};
import CoasterCardDetails from './CoasterCardDetails';

const TIER_BADGES: Record<CoasterTier, { label: string; className: string }> = {
  world_class: {
    label: 'World-Class',
    className: 'bg-amber-500/15 border-amber-500/40 text-amber-300',
  },
  standout: {
    label: 'Standout',
    className: 'bg-sky-500/15 border-sky-500/40 text-sky-300',
  },
  solid: {
    label: 'Solid',
    className: 'bg-slate-800 border-slate-700 text-slate-300',
  },
  filler: {
    label: 'Filler',
    className: 'bg-zinc-900 border-zinc-700 text-zinc-400',
  },
};

const NON_OPERATING_BADGES: Record<
  Exclude<CoasterStatus, 'operating'>,
  { label: string; className: string }
> = {
  sbno: { label: 'SBNO', className: 'bg-amber-500/15 border-amber-400/50 text-amber-200' },
  under_retrack: {
    label: 'Under Retrack',
    className: 'bg-amber-500/15 border-amber-400/50 text-amber-200',
  },
  closed_for_season: {
    label: 'Closed for Season',
    className: 'bg-sky-500/15 border-sky-400/45 text-sky-200',
  },
  defunct: { label: 'Defunct', className: 'bg-slate-800 border-slate-700 text-slate-400' },
};

function formatThrillDots(intensity: number): string {
  const clamped = Math.max(1, Math.min(5, Math.round(intensity)));
  return `${'●'.repeat(clamped)}${'○'.repeat(5 - clamped)}`;
}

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
  const profile = useMemo(() => parseCoasterProfile(coaster), [coaster]);
  const creditSummary = useMemo(
    () => getCoasterHouseholdSummary(coaster.id, household),
    [coaster.id, household]
  );
  const tierMeta = TIER_BADGES[coaster.tier];
  const statusMeta =
    coaster.status === 'operating' ? null : NON_OPERATING_BADGES[coaster.status];
  const looseArticlePill = coaster.loose_article_policy
    ? LOOSE_ARTICLE_PILLS[coaster.loose_article_policy]
    : undefined;

  return (
    <article
      className={`rounded-xl border transition-colors ${
        isMatched
          ? 'bg-sky-950/35 border-sky-500/50'
          : 'bg-slate-950/70 border-slate-800'
      }`}
    >
      <button
        type="button"
        aria-expanded={isExpanded}
        onClick={onToggle}
        className="w-full text-left p-2.5 space-y-1.5 cursor-pointer hover:bg-slate-800/35 rounded-xl transition-colors"
      >
        <div className="flex items-start justify-between gap-2 min-w-0">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span className="text-xs md:text-sm font-bold text-slate-100">{coaster.name}</span>
              {coaster.former_names.length > 0 && (
                <span className="text-[10px] text-slate-400">fka {coaster.former_names[0]}</span>
              )}
              {statusMeta && (
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-semibold ${statusMeta.className}`}
                >
                  {coaster.status !== 'defunct' && (
                    <AlertTriangle className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>{statusMeta.label}</span>
                </span>
              )}
              {isMatched && (
                <span className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/50 text-[10px] font-semibold text-sky-200">
                  Search Match
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-400">{coaster.type}</div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${tierMeta.className}`}
            >
              {tierMeta.label}
            </span>
            {isExpanded ? (
              <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
          {typeof coaster.thrill_intensity === 'number' && (
            <span
              className="inline-flex items-center gap-1 text-amber-300"
              title={`Thrill intensity ${coaster.thrill_intensity} of 5`}
            >
              <Zap className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span className="tracking-tight">{formatThrillDots(coaster.thrill_intensity)}</span>
            </span>
          )}
          {typeof coaster.consensus_rating === 'number' && (
            <span className="inline-flex items-center gap-1 text-slate-200 tabular-nums">
              <Star className="w-3 h-3 text-amber-400 shrink-0" aria-hidden="true" />
              <span>{coaster.consensus_rating.toFixed(1)}</span>
            </span>
          )}
          {coaster.is_indoor && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/35 text-[10px] font-medium text-cyan-200">
              <Building2 className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
              <span>Indoor</span>
            </span>
          )}
          {profile.isNightRideNotable && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-500/15 border border-indigo-400/35 text-[10px] font-medium text-indigo-200">
              <Moon className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
              <span>
                {profile.nightRideTier === 'legendary' ? 'Legendary Night Ride' : 'Night Ride'}
              </span>
            </span>
          )}
          {coaster.audience === 'family' && (
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35 text-[10px] font-medium text-emerald-200">
              Family
            </span>
          )}
          {coaster.audience === 'kiddie' && (
            <span className="px-1.5 py-0.5 rounded bg-teal-500/15 border border-teal-400/35 text-[10px] font-medium text-teal-200">
              Kiddie
            </span>
          )}
          {coaster.typical_wait === 'high' && coaster.status === 'operating' && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 text-[10px] font-medium text-rose-200">
              <Clock className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
              <span>Long Wait</span>
            </span>
          )}
          {looseArticlePill && (
            <span
              className={`px-1.5 py-0.5 rounded border text-[10px] font-medium ${looseArticlePill.className}`}
            >
              {looseArticlePill.label}
            </span>
          )}
          {coaster.clone_model && (
            <span
              title={coaster.clone_model}
              className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] font-medium text-slate-300"
            >
              Clone
            </span>
          )}
          {creditSummary.members.length >= 2 && creditSummary.bothRidden && (
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-semibold text-emerald-300">
              Both Ridden
            </span>
          )}
          {creditSummary.members.length === 1 && creditSummary.anyRidden && (
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-semibold text-emerald-300">
              Ridden
            </span>
          )}
          {creditSummary.members.length >= 2 && creditSummary.anyRidden && !creditSummary.bothRidden && (
            <span className="px-1.5 py-0.5 rounded bg-violet-500/15 border border-violet-500/35 text-[10px] font-semibold text-violet-300">
              Credit Gap
            </span>
          )}
          {creditSummary.anyNeverAgain && (
            <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 text-[10px] font-semibold text-rose-300">
              Never Again
            </span>
          )}
        </div>

        <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
          {coaster.status !== 'operating' && profile.statusNote
            ? profile.statusNote
            : profile.highlight}
        </p>
      </button>

      {isExpanded && (
        <CoasterCardDetails coaster={coaster} profile={profile} creditSummary={creditSummary} />
      )}
    </article>
  );
}
