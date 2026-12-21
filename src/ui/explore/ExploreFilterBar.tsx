import { List, Map as MapIcon, Search, X } from 'lucide-react';
import type { MapColorMode, UrlState, VisitLengthFilter } from '../../domain/types';
import type { MobileExploreMode } from '../../state/ui/uiStore';
import type { NavigateOptions } from '../shared/useUrlRoute';

interface ExploreFilterBarProps {
  urlState: UrlState;
  availableChains: string[];
  filteredCount: number;
  totalCount: number;
  mobileExploreMode: MobileExploreMode;
  onChangeMobileMode: (mode: MobileExploreMode) => void;
  onNavigate: (next: UrlState, options?: NavigateOptions) => void;
  onSubmitSearch: () => void;
}

const DRIVE_PRESETS = [3, 5, 8, 12];

export default function ExploreFilterBar({
  urlState,
  availableChains,
  filteredCount,
  totalCount,
  mobileExploreMode,
  onChangeMobileMode,
  onNavigate,
  onSubmitSearch,
}: ExploreFilterBarProps) {
  const colorBy: MapColorMode = urlState.colorBy ?? 'chain';
  const normalizedChain =
    availableChains.find((c) => c.toLowerCase() === urlState.chain?.trim().toLowerCase()) ?? '';
  const chainValue = normalizedChain || urlState.chain?.trim() || '';
  const chainOptions =
    chainValue && !availableChains.includes(chainValue)
      ? [chainValue, ...availableChains]
      : availableChains;
  const driveOptions =
    urlState.maxDrive && !DRIVE_PRESETS.includes(urlState.maxDrive)
      ? [...DRIVE_PRESETS, urlState.maxDrive].sort((a, b) => a - b)
      : DRIVE_PRESETS;
  const hasActiveFilters = Boolean(
    urlState.q || chainValue || urlState.maxDrive || urlState.visitLength
  );

  const updateFilter = (patch: Partial<UrlState>, options?: NavigateOptions) => {
    const next: UrlState = { ...urlState, route: 'explore', ...patch };
    if (!next.q) delete next.q;
    if (!next.chain) delete next.chain;
    if (!next.maxDrive) delete next.maxDrive;
    if (!next.visitLength) delete next.visitLength;
    onNavigate(next, options);
  };

  const clearAllFilters = () => {
    const next: UrlState = { route: 'explore' };
    if (urlState.park) next.park = urlState.park;
    if (urlState.colorBy) next.colorBy = urlState.colorBy;
    onNavigate(next);
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-2.5 flex flex-col gap-2 min-w-0 shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        <div className="relative flex-1 min-w-0 flex items-center">
          <Search className="w-4 h-4 text-slate-400 absolute left-2.5 pointer-events-none shrink-0" />
          <input
            id="explore-search-input"
            name="exploreSearch"
            type="text"
            value={urlState.q ?? ''}
            onChange={(e) => updateFilter({ q: e.target.value }, { replace: true })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onSubmitSearch();
              if (e.key === 'Escape' && urlState.q) {
                e.stopPropagation();
                updateFilter({ q: undefined });
              }
            }}
            placeholder="Search parks or coasters (e.g. Maverick)..."
            aria-label="Search parks or coasters"
            className="w-full min-w-0 bg-slate-950/80 border border-slate-700/80 focus:border-amber-400 rounded-xl pl-8 pr-8 py-1.5 text-xs md:text-sm text-slate-100 placeholder:text-slate-500 outline-none transition-colors"
          />
          {urlState.q && (
            <button
              type="button"
              onClick={() => updateFilter({ q: undefined })}
              aria-label="Clear search"
              className="absolute right-2 p-0.5 rounded text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <span className="shrink-0 text-[11px] font-semibold tabular-nums px-2 py-1 rounded-lg bg-slate-800 text-slate-300">
          {filteredCount} / {totalCount}
        </span>

        <div
          role="group"
          aria-label="Mobile explore view mode"
          className="md:hidden inline-flex items-center rounded-xl bg-slate-950 border border-slate-800 p-0.5 shrink-0"
        >
          <button
            type="button"
            onClick={() => onChangeMobileMode('map')}
            aria-pressed={mobileExploreMode === 'map'}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mobileExploreMode === 'map'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5 shrink-0" />
            <span>Map</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeMobileMode('list')}
            aria-pressed={mobileExploreMode === 'list'}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mobileExploreMode === 'list'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <List className="w-3.5 h-3.5 shrink-0" />
            <span>List</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto min-w-0 py-0.5">
        <select
          id="explore-color-by"
          name="colorBy"
          aria-label="Color pins by"
          value={colorBy}
          onChange={(e) => updateFilter({ colorBy: e.target.value as MapColorMode })}
          className="bg-slate-950/90 border border-slate-700/80 text-slate-200 text-xs font-medium rounded-lg px-2 py-1.5 min-h-8 shrink-0 cursor-pointer outline-none focus:border-amber-400 focus:ring-1 focus:ring-inset focus:ring-amber-400 transition-colors"
        >
          <option value="chain">Color: Chain</option>
          <option value="duration">Color: Visit Length</option>
          <option value="visited">Color: Visited</option>
        </select>

        <select
          id="explore-chain-filter"
          name="chainFilter"
          aria-label="Filter by chain"
          value={chainValue}
          onChange={(e) => updateFilter({ chain: e.target.value || undefined })}
          className={`border text-xs font-medium rounded-lg px-2 py-1.5 min-h-8 shrink-0 cursor-pointer outline-none focus:border-amber-400 focus:ring-1 focus:ring-inset focus:ring-amber-400 transition-colors ${
            chainValue
              ? 'bg-amber-950/40 border-amber-500/60 text-amber-200'
              : 'bg-slate-950/90 border-slate-700/80 text-slate-200'
          }`}
        >
          <option value="">Chain: All</option>
          {chainOptions.map((chain) => (
            <option key={chain} value={chain}>
              {chain}
            </option>
          ))}
        </select>

        <select
          id="explore-max-drive"
          name="maxDrive"
          aria-label="Filter by max drive time"
          value={urlState.maxDrive ? String(urlState.maxDrive) : ''}
          onChange={(e) =>
            updateFilter({ maxDrive: e.target.value ? Number(e.target.value) : undefined })
          }
          className={`border text-xs font-medium rounded-lg px-2 py-1.5 min-h-8 shrink-0 cursor-pointer outline-none focus:border-amber-400 focus:ring-1 focus:ring-inset focus:ring-amber-400 transition-colors ${
            urlState.maxDrive
              ? 'bg-amber-950/40 border-amber-500/60 text-amber-200'
              : 'bg-slate-950/90 border-slate-700/80 text-slate-200'
          }`}
        >
          <option value="">Drive: Any</option>
          {driveOptions.map((hrs) => (
            <option key={hrs} value={hrs}>
              ≤ {hrs} hrs
            </option>
          ))}
        </select>

        <select
          id="explore-visit-length"
          name="visitLength"
          aria-label="Filter by visit length"
          value={urlState.visitLength ?? ''}
          onChange={(e) =>
            updateFilter({
              visitLength: (e.target.value || undefined) as VisitLengthFilter | undefined,
            })
          }
          className={`border text-xs font-medium rounded-lg px-2 py-1.5 min-h-8 shrink-0 cursor-pointer outline-none focus:border-amber-400 focus:ring-1 focus:ring-inset focus:ring-amber-400 transition-colors ${
            urlState.visitLength
              ? 'bg-amber-950/40 border-amber-500/60 text-amber-200'
              : 'bg-slate-950/90 border-slate-700/80 text-slate-200'
          }`}
        >
          <option value="">Visit: Any</option>
          <option value="half_day">1/2 Day</option>
          <option value="full_day">Full Day</option>
          <option value="two_days">2 Days</option>
          <option value="three_days">3 Days</option>
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="shrink-0 px-2.5 py-1.5 min-h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-amber-300 transition-colors cursor-pointer"
          >
            Clear
          </button>
        )}
      </div>
    </div>
  );
}
