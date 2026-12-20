import { AlertTriangle, ChevronDown, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { MatchedCoasterHit } from '../../domain/exploreFilters';
import { sortParkCoasters } from '../../domain/parkStrategy';
import type { Household, Park, PrestigeTier } from '../../domain/types';
import CoasterCard from './CoasterCard';

interface CoasterRosterSectionProps {
  park: Park;
  household: Household;
  matchedCoasters: MatchedCoasterHit[];
}

const PRESTIGE_FILTER_LABELS: Record<PrestigeTier, string> = {
  anchor: 'Anchor',
  headliner: 'Headliner',
  supporting: 'Supporting',
  kiddie: 'Kiddie',
};

const PRESTIGE_TIERS: PrestigeTier[] = ['anchor', 'headliner', 'supporting', 'kiddie'];

export default function CoasterRosterSection({
  park,
  household,
  matchedCoasters,
}: CoasterRosterSectionProps) {
  const [tierFilter, setTierFilter] = useState<'all' | PrestigeTier>('all');
  const [toggledIds, setToggledIds] = useState<Record<string, boolean>>({});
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
    () => PRESTIGE_TIERS.filter((tier) => operating.some((c) => c.prestige_tier === tier)),
    [operating]
  );

  const visibleOperating = useMemo(
    () =>
      tierFilter === 'all'
        ? operating
        : operating.filter((c) => c.prestige_tier === tierFilter),
    [operating, tierFilter]
  );

  const toggleCard = (coasterId: string) => {
    setToggledIds((prev) => {
      const current = prev[coasterId] ?? matchedIdSet.has(coasterId);
      return { ...prev, [coasterId]: !current };
    });
  };

  return (
    <section
      aria-label="Coaster Lineup"
      className="space-y-2.5 pt-2.5 border-t border-slate-800 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
          Coaster Lineup ({operating.length} Operating)
        </h3>

        {availableTiers.length > 1 && (
          <div
            className="flex flex-wrap items-center gap-1"
            role="group"
            aria-label="Filter coasters by tier"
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
                {PRESTIGE_FILTER_LABELS[tier]}
              </button>
            ))}
          </div>
        )}
      </div>

      {visibleOperating.length > 0 && (
        <div className="space-y-2">
          {visibleOperating.map((coaster) => {
            const isMatched = matchedIdSet.has(coaster.id);
            const isExpanded = toggledIds[coaster.id] ?? isMatched;
            return (
              <CoasterCard
                key={coaster.id}
                coaster={coaster}
                household={household}
                isMatched={isMatched}
                isExpanded={isExpanded}
                onToggle={() => toggleCard(coaster.id)}
              />
            );
          })}
        </div>
      )}

      {temporarilyClosed.length > 0 && (
        <div className="pt-1 space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Closed / SBNO / Under Retrack ({temporarilyClosed.length})</span>
          </div>
          <div className="space-y-2">
            {temporarilyClosed.map((coaster) => {
              const isMatched = matchedIdSet.has(coaster.id);
              const isExpanded = toggledIds[coaster.id] ?? isMatched;
              return (
                <CoasterCard
                  key={coaster.id}
                  coaster={coaster}
                  household={household}
                  isMatched={isMatched}
                  isExpanded={isExpanded}
                  onToggle={() => toggleCard(coaster.id)}
                />
              );
            })}
          </div>
        </div>
      )}

      {defunct.length > 0 && (
        <div className="pt-1 space-y-2">
          <button
            type="button"
            aria-expanded={showDefunct}
            onClick={() => setShowDefunct((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            {showDefunct ? (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>Defunct & Retired ({defunct.length})</span>
          </button>

          {showDefunct && (
            <div className="space-y-2 opacity-85">
              {defunct.map((coaster) => {
                const isMatched = matchedIdSet.has(coaster.id);
                const isExpanded = toggledIds[coaster.id] ?? isMatched;
                return (
                  <CoasterCard
                    key={coaster.id}
                    coaster={coaster}
                    household={household}
                    isMatched={isMatched}
                    isExpanded={isExpanded}
                    onToggle={() => toggleCard(coaster.id)}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}

      <p className="text-[11px] text-slate-500 pt-1">
        Read-only strategy dossier — live His-and-Hers credit logging arrives in Slice 2B.
      </p>
    </section>
  );
}
