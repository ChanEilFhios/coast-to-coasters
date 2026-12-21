import { Home, Loader2, LocateFixed, Save, Search } from 'lucide-react';
import { useState } from 'react';
import { CoordinatesSchema } from '../../domain/schemas';
import type { HomeBase } from '../../domain/types';
import { useActionStatus } from '../../state/actions/actionStatusStore';
import { updateHouseholdSettingsCommand } from '../../state/actions/domainActions';
import {
  lookupHomeBaseByCityStateCommand,
  lookupHomeBaseFromGpsCommand,
} from '../../state/actions/locationActions';
import { useUiStore } from '../../state/ui/uiStore';

interface HomeBaseSectionProps {
  homeBase: HomeBase;
  canWrite: boolean;
}

interface HomeBaseDraft {
  baseSeq: number;
  city?: string;
  state?: string;
  lat?: string;
  lng?: string;
}

export default function HomeBaseSection({ homeBase, canWrite }: HomeBaseSectionProps) {
  const [draft, setDraft] = useState<HomeBaseDraft>({ baseSeq: 0 });
  const [localError, setLocalError] = useState<string | null>(null);

  const homeBaseLookupResult = useUiStore((s) => s.homeBaseLookupResult);
  const clearHomeBaseLookupResult = useUiStore((s) => s.clearHomeBaseLookupResult);

  const isSaving = useActionStatus((s) =>
    Object.keys(s.pendingKeys).some(
      (key) => key.startsWith('household:settings:') && key.includes('home_base')
    )
  );
  const isLookingUpCity = useActionStatus((s) => Boolean(s.pendingKeys['homebase:lookup']));
  const isLookingUpGps = useActionStatus((s) => Boolean(s.pendingKeys['homebase:gps']));
  const isLookingUp = isLookingUpCity || isLookingUpGps;

  const currentLookupSeq = homeBaseLookupResult?.seq ?? 0;
  const hasNewLookup =
    homeBaseLookupResult !== null && homeBaseLookupResult.seq > draft.baseSeq;

  const baseSource = hasNewLookup ? homeBaseLookupResult.homeBase : homeBase;
  const city = draft.city ?? baseSource.city;
  const stateCode = draft.state ?? baseSource.state;
  const latText = draft.lat ?? String(baseSource.coordinates.latitude);
  const lngText = draft.lng ?? String(baseSource.coordinates.longitude);

  const hasFieldDraft =
    draft.city !== undefined ||
    draft.state !== undefined ||
    draft.lat !== undefined ||
    draft.lng !== undefined;
  const hasPendingChange = hasFieldDraft || homeBaseLookupResult !== null;

  const updateField = (field: 'city' | 'state' | 'lat' | 'lng', value: string) => {
    setDraft((prev) => {
      if (hasNewLookup && homeBaseLookupResult) {
        return {
          baseSeq: currentLookupSeq,
          city: homeBaseLookupResult.homeBase.city,
          state: homeBaseLookupResult.homeBase.state,
          lat: String(homeBaseLookupResult.homeBase.coordinates.latitude),
          lng: String(homeBaseLookupResult.homeBase.coordinates.longitude),
          [field]: value,
        };
      }
      return { ...prev, baseSeq: prev.baseSeq, [field]: value };
    });
  };

  const clearDrafts = () => {
    setDraft({ baseSeq: currentLookupSeq });
    clearHomeBaseLookupResult();
    setLocalError(null);
  };

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canWrite) return;

    const trimmedCity = city.trim();
    const trimmedState = stateCode.trim();
    const trimmedLat = latText.trim();
    const trimmedLng = lngText.trim();
    if (!trimmedCity || !trimmedState) {
      setLocalError('City and state are required.');
      return;
    }
    if (!trimmedLat || !trimmedLng) {
      setLocalError('Latitude and longitude are required.');
      return;
    }
    const parsedLat = Number(trimmedLat);
    const parsedLng = Number(trimmedLng);
    if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng)) {
      setLocalError('Enter valid latitude (-90 to 90) and longitude (-180 to 180).');
      return;
    }
    const coordCheck = CoordinatesSchema.safeParse({
      latitude: parsedLat,
      longitude: parsedLng,
    });
    if (!coordCheck.success) {
      setLocalError('Enter valid latitude (-90 to 90) and longitude (-180 to 180).');
      return;
    }

    setLocalError(null);
    updateHouseholdSettingsCommand({
      home_base: {
        city: trimmedCity,
        state: trimmedState,
        coordinates: coordCheck.data,
      },
    });
    clearDrafts();
  };

  const inputClass =
    'w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 disabled:opacity-50 disabled:cursor-not-allowed';

  return (
    <section
      aria-label="Home Base"
      className="bg-slate-900/75 border border-slate-800 rounded-2xl p-4 space-y-3 min-w-0"
    >
      <div className="space-y-1">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Home className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          <span>Home Base</span>
        </h3>
        <p className="text-xs text-slate-400">
          Used for drive-time estimates, concentric rings, and loop start/return points.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_6rem] gap-2.5">
          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300">City</span>
            <input
              type="text"
              value={city}
              onChange={(e) => updateField('city', e.target.value)}
              disabled={!canWrite}
              className={inputClass}
            />
          </label>
          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300">State</span>
            <input
              type="text"
              value={stateCode}
              onChange={(e) => updateField('state', e.target.value)}
              disabled={!canWrite}
              className={inputClass}
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={lookupHomeBaseFromGpsCommand}
            disabled={!canWrite || isLookingUp}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLookingUpGps ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400 shrink-0" aria-hidden="true" />
            ) : (
              <LocateFixed className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
            )}
            <span>{isLookingUpGps ? 'Locating...' : 'Use Current Location'}</span>
          </button>

          <button
            type="button"
            onClick={() => lookupHomeBaseByCityStateCommand(city, stateCode)}
            disabled={!canWrite || isLookingUp || !city.trim() || !stateCode.trim()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLookingUpCity ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400 shrink-0" aria-hidden="true" />
            ) : (
              <Search className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
            )}
            <span>{isLookingUpCity ? 'Looking up...' : 'Look up City/State'}</span>
          </button>
        </div>

        {homeBaseLookupResult !== null && (
          <p className="text-[11px] text-amber-300">
            Coordinates updated — click Save Home Base to confirm.
          </p>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300">Latitude</span>
            <input
              type="number"
              step="0.0001"
              value={latText}
              onChange={(e) => updateField('lat', e.target.value)}
              disabled={!canWrite}
              className={`${inputClass} tabular-nums`}
            />
          </label>
          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300">Longitude</span>
            <input
              type="number"
              step="0.0001"
              value={lngText}
              onChange={(e) => updateField('lng', e.target.value)}
              disabled={!canWrite}
              className={`${inputClass} tabular-nums`}
            />
          </label>
        </div>

        {localError && (
          <p role="alert" className="text-xs text-rose-300">
            {localError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          {hasPendingChange && (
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
            disabled={!canWrite || isSaving || isLookingUp}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{isSaving ? 'Saving...' : 'Save Home Base'}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
