import { AlertTriangle, ChevronDown, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { MatchedCoasterHit } from '../../domain/exploreFilters';
import { sortParkCoasters } from '../../domain/parkStrategy';
import type { CoasterTier, Household, Park } from '../../domain/types';
import { useHouseholdStore } from '../../state/sync/syncStores';
import CoasterCard from './CoasterCard';

interface CoasterRosterSectionProps {
  park: Park;
  household: Household;
  matchedCoasters: MatchedCoasterHit[];
}

const TIER_FILTER_LABELS: Record<CoasterTier, string> = {
  world_class: 'World-Class',
  standout: 'Standout',
  solid: 'Solid',
  filler: 'Filler',
};

const COASTER_TIERS: CoasterTier[] = ['world_class', 'standout', 'solid', 'filler'];

export default function CoasterRosterSection({
  park,
  household,
  matchedCoasters,
}: CoasterRosterSectionProps) {
  const authUser = useHouseholdStore((s) => s.authUser);
  const [tierFilter, setTierFilter] = useState<'all' | CoasterTier>('all');
  const [unriddenOnly, setUnriddenOnly] = useState(false);
  const [expandedState, setExpandedState] = useState<{
    interacted: boolean;
    coasterId: string | null;
  }>({ interacted: false, coasterId: null });
  const [showDefunct, setShowDefunct] = useState(false);

  const matchedIdSet = useMemo(
    () => new Set(matchedCoasters.map((hit) => hit.coaster.id)),
    [matchedCoasters]
  );

  const { operating, temporarilyClosed, defunct } = useMemo(
    () => sortParkCoasters(park.coasters, matchedIdSet),
    [park.coasters, matchedIdSet]
  );

  const availableTiers = useMemo(
    () => COASTER_TIERS.filter((tier) => operating.some((c) => c.tier === tier)),
    [operating]
  );

  const { visibleOperating, visibleTemporarilyClosed } = useMemo(() => {
    const matches = (coaster: (typeof park.coasters)[number]): boolean => {
      if (tierFilter !== 'all' && coaster.tier !== tierFilter) return false;
      if (unriddenOnly && authUser) {
        const rides = household.credits[authUser.uid]?.[coaster.id]?.rides.length ?? 0;
        if (rides > 0) return false;
      }
      return true;
    };
    return {
      visibleOperating: operating.filter(matches),
      visibleTemporarilyClosed: temporarilyClosed.filter(matches),
    };
  }, [operating, temporarilyClosed, tierFilter, unriddenOnly, authUser, household.credits]);

  const hasDefunctMatch = useMemo(
    () => defunct.some((c) => matchedIdSet.has(c.id)),
    [defunct, matchedIdSet]
  );
  const isDefunctOpen = showDefunct || hasDefunctMatch;

  const activeExpandedId = expandedState.interacted
    ? expandedState.coasterId
    : (matchedCoasters[0]?.coaster.id ?? null);

  const toggleCard = (coasterId: string) => {
    setExpandedState((prev) => {
      const current = prev.interacted
        ? prev.coasterId
        : (matchedCoasters[0]?.coaster.id ?? null);
      return {
        interacted: true,
        coasterId: current === coasterId ? null : coasterId,
      };
    });
  };

  return (
    <section aria-label="Coaster Lineup" className="space-y-2.5 pb-2 min-w-0">
      {park.lineup_summary.trim() && (
        <p className="text-xs text-slate-300 leading-relaxed">
          {park.lineup_summary.trim()}
        </p>
      )}

      {(availableTiers.length > 1 || authUser) && (
        <div
          className="flex flex-wrap items-center gap-1"
          role="group"
          aria-label="Filter coasters"
        >
          <button
            type="button"
            aria-pressed={tierFilter === 'all'}
            onClick={() => setTierFilter('all')}
            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
              tierFilter === 'all'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            All
          </button>
          {availableTiers.map((tier) => (
            <button
              key={tier}
              type="button"
              aria-pressed={tierFilter === tier}
              onClick={() => setTierFilter(tier)}
              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
                tierFilter === tier
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {TIER_FILTER_LABELS[tier]}
            </button>
          ))}
          {authUser && (
            <button
              type="button"
              aria-pressed={unriddenOnly}
              onClick={() => setUnriddenOnly((prev) => !prev)}
              className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold cursor-pointer transition-colors ${
                unriddenOnly
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              Unridden
            </button>
          )}
        </div>
      )}

      {visibleOperating.length > 0 ? (
        <div className="space-y-1.5">
          {visibleOperating.map((coaster) => (
            <CoasterCard
              key={coaster.id}
              coaster={coaster}
              household={household}
              isMatched={matchedIdSet.has(coaster.id)}
              isExpanded={activeExpandedId === coaster.id}
              onToggle={() => toggleCard(coaster.id)}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-xl bg-slate-950/60 border border-slate-800 p-3 flex items-center justify-between gap-2 text-xs text-slate-400">
          <span>
            {unriddenOnly && authUser
              ? 'No matching unridden coasters.'
              : 'No operating coasters match this filter.'}
          </span>
          <button
            type="button"
            onClick={() => {
              setTierFilter('all');
              setUnriddenOnly(false);
            }}
            className="text-amber-300 hover:text-amber-200 font-semibold cursor-pointer shrink-0"
          >
            Show all
          </button>
        </div>
      )}

      {visibleTemporarilyClosed.length > 0 && (
        <div className="pt-1.5 space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Closed / SBNO / Retrack ({visibleTemporarilyClosed.length})</span>
          </div>
          <div className="space-y-1.5">
            {visibleTemporarilyClosed.map((coaster) => (
              <CoasterCard
                key={coaster.id}
                coaster={coaster}
                household={household}
                isMatched={matchedIdSet.has(coaster.id)}
                isExpanded={activeExpandedId === coaster.id}
                onToggle={() => toggleCard(coaster.id)}
              />
            ))}
          </div>
        </div>
      )}

      {defunct.length > 0 && (
        <div className="pt-1.5 space-y-1.5">
          <button
            type="button"
            aria-expanded={isDefunctOpen}
            onClick={() => setShowDefunct((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            {isDefunctOpen ? (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>Defunct & Retired ({defunct.length})</span>
          </button>

          {isDefunctOpen && (
            <div className="space-y-1.5 opacity-85">
              {defunct.map((coaster) => (
                <CoasterCard
                  key={coaster.id}
                  coaster={coaster}
                  household={household}
                  isMatched={matchedIdSet.has(coaster.id)}
                  isExpanded={activeExpandedId === coaster.id}
                  onToggle={() => toggleCard(coaster.id)}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
