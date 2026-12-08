import { Clock, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { getVisitLengthTier } from '../../domain/exploreFilters';
import type { ParkBaselineResult, PassPrivileges } from '../../domain/mathTypes';
import { calculateParkBaselineHours, countOperatingCoasters } from '../../domain/pacingMath';
import type {
  CrowdLevel,
  CreditScope,
  FastpassStrategy,
  Household,
  Park,
  PartyPace,
  TouringStyle,
  VisitLengthFilter,
} from '../../domain/types';

interface TimeToConquerDialProps {
  park: Park;
  household: Household;
  passPrivileges: PassPrivileges;
  defaultBaseline: ParkBaselineResult;
  neverAgainIds: Set<string>;
  riddenByAllIds: Set<string>;
}

const STYLE_OPTIONS: Array<{ value: TouringStyle; label: string }> = [
  { value: 'credit_run', label: 'Credit Run' },
  { value: 'balanced', label: 'Balanced' },
  { value: 'completionist', label: 'Completionist' },
];

const PACE_OPTIONS: Array<{ value: PartyPace; label: string }> = [
  { value: 'agile_adults', label: 'Agile' },
  { value: 'relaxed_cruisers', label: 'Relaxed' },
  { value: 'stroller_family', label: 'Family' },
];

const CROWD_OPTIONS: Array<{ value: CrowdLevel; label: string }> = [
  { value: 'weekday_offpeak', label: 'Weekday' },
  { value: 'typical_weekend', label: 'Weekend' },
  { value: 'peak_saturday', label: 'Peak Sat' },
];

const SCOPE_OPTIONS: Array<{ value: CreditScope; label: string }> = [
  { value: 'all_operating', label: 'All Operating' },
  { value: 'unridden_only', label: 'Unridden Only' },
];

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

interface SegmentedControlProps<T extends string> {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (next: T) => void;
}

function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
}: SegmentedControlProps<T>) {
  return (
    <div className="space-y-1 min-w-0">
      <div className="text-[11px] font-medium text-slate-400">{label}</div>
      <div
        role="group"
        aria-label={label}
        className="grid gap-1 rounded-xl bg-slate-950/90 border border-slate-800 p-1"
        style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      >
        {options.map((option) => {
          const isActive = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={isActive}
              onClick={() => onChange(option.value)}
              className={`rounded-lg px-1.5 py-1 text-[11px] font-semibold truncate transition-colors cursor-pointer ${
                isActive
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function TimeToConquerDial({
  park,
  household,
  passPrivileges,
  defaultBaseline,
  neverAgainIds,
  riddenByAllIds,
}: TimeToConquerDialProps) {
  const defaultStyle = household.preferences.default_pacing_style;
  const defaultPace = household.preferences.party_transit_pace;
  const defaultCrowd: CrowdLevel = 'typical_weekend';
  const defaultFastpass: FastpassStrategy = passPrivileges.includesFastLane ? 'express' : 'standby';
  const defaultScope: CreditScope = 'all_operating';

  const [touringStyle, setTouringStyle] = useState<TouringStyle>(defaultStyle);
  const [partyPace, setPartyPace] = useState<PartyPace>(defaultPace);
  const [crowdLevel, setCrowdLevel] = useState<CrowdLevel>(defaultCrowd);
  const [fastpassStrategy, setFastpassStrategy] = useState<FastpassStrategy>(defaultFastpass);
  const [creditScope, setCreditScope] = useState<CreditScope>(defaultScope);

  const operatingCount = useMemo(() => countOperatingCoasters(park), [park]);
  const hasParkRiddenCoasters = useMemo(
    () => park.coasters.some((c) => c.status === 'operating' && riddenByAllIds.has(c.id)),
    [park.coasters, riddenByAllIds]
  );

  const result = useMemo(
    () =>
      calculateParkBaselineHours(park, {
        touringStyle,
        partyPace,
        crowdLevel,
        fastpassStrategy,
        creditScope,
        neverAgainCoasterIds: neverAgainIds,
        riddenCoasterIds: riddenByAllIds,
      }),
    [
      park,
      touringStyle,
      partyPace,
      crowdLevel,
      fastpassStrategy,
      creditScope,
      neverAgainIds,
      riddenByAllIds,
    ]
  );

  const visitTier = getVisitLengthTier(result.durationHours);
  const isModified =
    touringStyle !== defaultStyle ||
    partyPace !== defaultPace ||
    crowdLevel !== defaultCrowd ||
    fastpassStrategy !== defaultFastpass ||
    creditScope !== defaultScope;

  const handleReset = () => {
    setTouringStyle(defaultStyle);
    setPartyPace(defaultPace);
    setCrowdLevel(defaultCrowd);
    setFastpassStrategy(defaultFastpass);
    setCreditScope(defaultScope);
  };

  const queueOptions: Array<{ value: FastpassStrategy; label: string }> = [
    { value: 'standby', label: 'Standby' },
    { value: 'express', label: passPrivileges.includesFastLane ? 'Fast Lane (Pass)' : 'Fast Lane' },
  ];

  return (
    <section
      aria-label="Time-to-Conquer Dial"
      className="rounded-xl bg-slate-950/75 border border-slate-800 p-3 space-y-2.5 min-w-0"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200">
          <Clock className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
          <span>Time-to-Conquer Dial</span>
        </div>
        {isModified && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2 py-0.5 text-[11px] font-semibold text-slate-200 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Reset</span>
          </button>
        )}
      </div>

      <div className="rounded-xl bg-slate-900/90 border border-slate-800/90 p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-2 min-w-0">
            <span className="text-xl font-black text-sky-300 tabular-nums">
              {result.durationHours} hrs
            </span>
            {isModified && (
              <span className="text-[11px] text-slate-400 tabular-nums">
                (vs {defaultBaseline.durationHours}h default)
              </span>
            )}
          </div>
          <span
            className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${TIER_BADGE_STYLES[visitTier]}`}
          >
            {result.visitClassification}
          </span>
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
          Models {result.activeCoasterCount} of {operatingCount} operating coasters
          {creditScope === 'unridden_only' && !hasParkRiddenCoasters
            ? ' · Log rides in Slice 2B to narrow by unridden credits'
            : ''}
        </div>
      </div>

      <div className="space-y-2">
        <SegmentedControl
          label="Touring Style"
          value={touringStyle}
          options={STYLE_OPTIONS}
          onChange={setTouringStyle}
        />
        <SegmentedControl
          label="Party Pace"
          value={partyPace}
          options={PACE_OPTIONS}
          onChange={setPartyPace}
        />
        <SegmentedControl
          label="Day & Crowds"
          value={crowdLevel}
          options={CROWD_OPTIONS}
          onChange={setCrowdLevel}
        />
        <SegmentedControl
          label="Queue Strategy"
          value={fastpassStrategy}
          options={queueOptions}
          onChange={setFastpassStrategy}
        />
        <SegmentedControl
          label="Credit Scope"
          value={creditScope}
          options={SCOPE_OPTIONS}
          onChange={setCreditScope}
        />
      </div>
    </section>
  );
}
