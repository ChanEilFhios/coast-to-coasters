import { RotateCcw, Save, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { DEFAULT_HOUSEHOLD_SETTINGS } from '../../domain/schemas';
import type {
  HouseholdPreferences,
  PartyPace,
  TouringStyle,
} from '../../domain/types';
import { useActionStatus } from '../../state/actions/actionStatusStore';
import { updateHouseholdSettingsCommand } from '../../state/actions/domainActions';
import BrandBlacklistField from './BrandBlacklistField';

interface DefaultsSectionProps {
  householdName: string;
  preferences: HouseholdPreferences;
  canWrite: boolean;
}

const TOGGLE_FIELDS: Array<{
  key: 'avoid_tolls' | 'default_stay_until_close' | 'include_water_parks' | 'include_roadside_oddities';
  label: string;
}> = [
  { key: 'avoid_tolls', label: 'Avoid Tolls' },
  { key: 'default_stay_until_close', label: 'Stay Until Close' },
  { key: 'include_water_parks', label: 'Include Water Parks' },
  { key: 'include_roadside_oddities', label: 'Include Roadside Oddities' },
];

export default function DefaultsSection({
  householdName,
  preferences,
  canWrite,
}: DefaultsSectionProps) {
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [prefsDraft, setPrefsDraft] = useState<Partial<HouseholdPreferences>>({});
  const [localError, setLocalError] = useState<string | null>(null);

  const isSaving = useActionStatus((s) =>
    Object.keys(s.pendingKeys).some((key) => {
      if (!key.startsWith('household:settings:')) return false;
      const fields = key.slice('household:settings:'.length).split(',');
      return fields.includes('name') || fields.some((f) => f.startsWith('preferences.'));
    })
  );

  const currentName = nameDraft ?? householdName;
  const currentPrefs: HouseholdPreferences = { ...preferences, ...prefsDraft };
  const hasDraft = nameDraft !== null || Object.keys(prefsDraft).length > 0;

  const setPref = <K extends keyof HouseholdPreferences>(
    key: K,
    value: HouseholdPreferences[K]
  ) => {
    setPrefsDraft((prev) => ({ ...prev, [key]: value }));
  };

  const clearDrafts = () => {
    setNameDraft(null);
    setPrefsDraft({});
    setLocalError(null);
  };

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canWrite) return;
    const trimmedName = currentName.trim();
    if (!trimmedName) {
      setLocalError('Household name is required.');
      return;
    }
    const numericLimits = [
      currentPrefs.max_drive_hours_park_day,
      currentPrefs.max_drive_hours_travel_day,
      currentPrefs.sister_park_cluster_radius_miles,
      currentPrefs.max_combined_day_hours,
      currentPrefs.max_en_route_detour_minutes,
    ];
    if (numericLimits.some((v) => !Number.isFinite(v) || v <= 0)) {
      setLocalError('All driving and pacing limits must be greater than 0.');
      return;
    }

    setLocalError(null);
    updateHouseholdSettingsCommand({
      ...(nameDraft !== null ? { name: trimmedName } : {}),
      ...(Object.keys(prefsDraft).length > 0 ? { preferences: prefsDraft } : {}),
    });
    clearDrafts();
  };

  const handleReset = () => {
    if (!canWrite) return;
    setLocalError(null);
    updateHouseholdSettingsCommand({
      name: DEFAULT_HOUSEHOLD_SETTINGS.name,
      preferences: DEFAULT_HOUSEHOLD_SETTINGS.preferences,
    });
    clearDrafts();
  };

  const inputClass =
    'w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 disabled:opacity-50 disabled:cursor-not-allowed';

  return (
    <section
      aria-label="Household Defaults"
      className="bg-slate-900/75 border border-slate-800 rounded-2xl p-4 space-y-4 min-w-0 xl:col-span-2"
    >
      <div className="space-y-1">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          <span>Household Defaults</span>
        </h3>
        <p className="text-xs text-slate-400">
          Default touring style, driving caps, and preferences used across Explore and Trips.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300">Household Name</span>
            <input
              type="text"
              value={currentName}
              onChange={(e) => setNameDraft(e.target.value)}
              disabled={!canWrite}
              className={inputClass}
            />
          </label>

          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300">Default Touring Style</span>
            <select
              value={currentPrefs.default_pacing_style}
              onChange={(e) => setPref('default_pacing_style', e.target.value as TouringStyle)}
              disabled={!canWrite}
              className={inputClass}
            >
              <option value="credit_run">Credit Run</option>
              <option value="balanced">Balanced</option>
              <option value="completionist">Completionist</option>
            </select>
          </label>

          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300">Party Transit Pace</span>
            <select
              value={currentPrefs.party_transit_pace}
              onChange={(e) => setPref('party_transit_pace', e.target.value as PartyPace)}
              disabled={!canWrite}
              className={inputClass}
            >
              <option value="agile_adults">Agile Adults</option>
              <option value="relaxed_cruisers">Relaxed Cruisers</option>
              <option value="stroller_family">Stroller Family</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300">Max Park Drive (h)</span>
            <input
              type="number"
              step="0.5"
              min="0.5"
              value={currentPrefs.max_drive_hours_park_day}
              onChange={(e) => setPref('max_drive_hours_park_day', Number(e.target.value))}
              disabled={!canWrite}
              className={`${inputClass} tabular-nums`}
            />
          </label>
          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300">Max Travel Drive (h)</span>
            <input
              type="number"
              step="0.5"
              min="0.5"
              value={currentPrefs.max_drive_hours_travel_day}
              onChange={(e) => setPref('max_drive_hours_travel_day', Number(e.target.value))}
              disabled={!canWrite}
              className={`${inputClass} tabular-nums`}
            />
          </label>
          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300">Sister Radius (mi)</span>
            <input
              type="number"
              step="5"
              min="10"
              value={currentPrefs.sister_park_cluster_radius_miles}
              onChange={(e) => setPref('sister_park_cluster_radius_miles', Number(e.target.value))}
              disabled={!canWrite}
              className={`${inputClass} tabular-nums`}
            />
          </label>
          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300">Max Day Length (h)</span>
            <input
              type="number"
              step="0.5"
              min="1"
              value={currentPrefs.max_combined_day_hours}
              onChange={(e) => setPref('max_combined_day_hours', Number(e.target.value))}
              disabled={!canWrite}
              className={`${inputClass} tabular-nums`}
            />
          </label>
          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300">Max Detour (min)</span>
            <input
              type="number"
              step="5"
              min="5"
              value={currentPrefs.max_en_route_detour_minutes}
              onChange={(e) => setPref('max_en_route_detour_minutes', Number(e.target.value))}
              disabled={!canWrite}
              className={`${inputClass} tabular-nums`}
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          {TOGGLE_FIELDS.map((field) => {
            const checked = currentPrefs[field.key];
            return (
              <button
                key={field.key}
                type="button"
                aria-pressed={checked}
                disabled={!canWrite}
                onClick={() => setPref(field.key, !checked)}
                className={`px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  checked
                    ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                    : 'bg-slate-950 border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
              >
                {field.label}
              </button>
            );
          })}
        </div>

        <BrandBlacklistField
          brands={currentPrefs.brand_blacklist}
          canWrite={canWrite}
          onChange={(next) => setPref('brand_blacklist', next)}
        />

        {localError && (
          <p role="alert" className="text-xs text-rose-300">
            {localError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
          <button
            type="button"
            onClick={handleReset}
            disabled={!canWrite || isSaving}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Reset Defaults</span>
          </button>

          <div className="flex items-center gap-2">
            {hasDraft && (
              <button
                type="button"
                onClick={clearDrafts}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 cursor-pointer"
              >
                Discard
              </button>
            )}
            <button
              type="submit"
              disabled={!canWrite || !hasDraft || isSaving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isSaving ? 'Saving...' : 'Save Defaults'}</span>
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
