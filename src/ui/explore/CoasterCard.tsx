import { Building2, ChevronDown, ChevronRight, Gauge, Moon, Star, Zap } from 'lucide-react';
import { useMemo } from 'react';
import {
  getCoasterHouseholdSummary,
  parseCoasterProfile,
} from '../../domain/parkStrategy';
import type { Coaster, Household, PrestigeTier } from '../../domain/types';
import MarkdownBlock from '../shared/MarkdownBlock';

const PRESTIGE_BADGES: Record<PrestigeTier, { label: string; className: string }> = {
  anchor: {
    label: 'Anchor',
    className: 'bg-amber-500/15 border-amber-500/40 text-amber-300',
  },
  headliner: {
    label: 'Headliner',
    className: 'bg-sky-500/15 border-sky-500/40 text-sky-300',
  },
  supporting: {
    label: 'Supporting',
    className: 'bg-slate-800 border-slate-700 text-slate-300',
  },
  kiddie: {
    label: 'Kiddie',
    className: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300',
  },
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
  const tierMeta = PRESTIGE_BADGES[coaster.prestige_tier];

  const secondarySpecs: Array<{ label: string; value: string }> = [];
  if (typeof coaster.height_ft === 'number') {
    secondarySpecs.push({ label: 'Height', value: `${coaster.height_ft} ft` });
  }
  if (typeof coaster.drop_ft === 'number') {
    secondarySpecs.push({ label: 'Drop', value: `${coaster.drop_ft} ft` });
  }
  if (typeof coaster.speed_mph === 'number') {
    secondarySpecs.push({ label: 'Speed', value: `${coaster.speed_mph} mph` });
  }
  if (typeof coaster.length_ft === 'number') {
    secondarySpecs.push({ label: 'Length', value: `${coaster.length_ft.toLocaleString()} ft` });
  }
  if (typeof coaster.min_height_inches === 'number') {
    secondarySpecs.push({ label: 'Min Height', value: `${coaster.min_height_inches}"` });
  }
  if (coaster.manufacturer) {
    secondarySpecs.push({ label: 'Manufacturer', value: coaster.manufacturer });
  }
  if (typeof coaster.opened_year === 'number') {
    secondarySpecs.push({ label: 'Opened', value: String(coaster.opened_year) });
  }
  if (typeof coaster.closed_year === 'number') {
    secondarySpecs.push({ label: 'Closed', value: String(coaster.closed_year) });
  }
  if (coaster.restraint_type) {
    secondarySpecs.push({ label: 'Restraints', value: coaster.restraint_type });
  }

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
              <span className="text-xs md:text-sm font-bold text-slate-100">
                {coaster.name}
              </span>
              {coaster.former_names.length > 0 && (
                <span className="text-[10px] text-slate-400">
                  fka {coaster.former_names[0]}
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
          {coaster.capacity_tier === 'Low' && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 text-[10px] font-medium text-rose-200">
              <Gauge className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
              <span>Low Capacity</span>
            </span>
          )}
          {creditSummary.bothRidden && (
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-semibold text-emerald-300">
              Both Ridden
            </span>
          )}
          {!creditSummary.bothRidden && creditSummary.anyRidden && (
            <span className="px-1.5 py-0.5 rounded bg-violet-500/15 border border-violet-500/35 text-[10px] font-semibold text-violet-300">
              Credit Gap
            </span>
          )}
        </div>

        <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
          {profile.highlight}
        </p>
      </button>

      {isExpanded && (
        <div className="px-2.5 pb-2.5 pt-2 border-t border-slate-800/80 space-y-2">
          <MarkdownBlock content={coaster.intelligence_markdown} size="sm" />

          {secondarySpecs.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {secondarySpecs.map((spec) => (
                <span
                  key={spec.label}
                  className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-slate-300 tabular-nums"
                >
                  <span className="text-slate-400">{spec.label}: </span>
                  <span className="font-semibold text-slate-100">{spec.value}</span>
                </span>
              ))}
            </div>
          )}

          {(creditSummary.anyRidden || creditSummary.hasAnyNotes || creditSummary.anyNeverAgain) && (
            <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-2 space-y-1 text-[11px]">
              <div className="font-semibold text-slate-300">Household Credits (Read-Only)</div>
              {creditSummary.members.map((member) => (
                <div key={member.uid} className="text-slate-400">
                  <span className="font-medium text-slate-200">{member.displayName}:</span>{' '}
                  {member.rideCount > 0 ? `${member.rideCount} ride(s)` : 'Unridden'}
                  {member.hasNightRide ? ' · Night ride logged' : ''}
                  {member.neverAgain ? ' · Never Again' : ''}
                  {member.notes ? ` — "${member.notes}"` : ''}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </article>
  );
}
