import { Lock, Settings } from 'lucide-react';
import { useMemo } from 'react';
import { computeCreditStats } from '../../domain/pacingMath';
import { useCatalogStore, useHouseholdStore } from '../../state/sync/syncStores';
import AccountSection from './AccountSection';
import DefaultsSection from './DefaultsSection';
import GeminiKeySection from './GeminiKeySection';
import HomeBaseSection from './HomeBaseSection';

export default function SettingsView() {
  const parks = useCatalogStore((s) => s.parks);
  const authUser = useHouseholdStore((s) => s.authUser);
  const isAuthReady = useHouseholdStore((s) => s.isAuthReady);
  const isCloudReady = useHouseholdStore((s) => s.isCloudReady);
  const transportMode = useHouseholdStore((s) => s.transportMode);
  const household = useHouseholdStore((s) => s.household);

  const creditStats = useMemo(
    () => computeCreditStats(parks, household),
    [parks, household]
  );

  const canWrite = Boolean(authUser && isCloudReady);

  return (
    <div className="h-full min-w-0 min-h-0 overflow-y-auto pr-0.5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5 min-w-0">
          <h2 className="text-base md:text-lg font-bold text-white flex items-center gap-2">
            <Settings className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
            <span>Household Settings</span>
          </h2>
          <p className="text-xs text-slate-400">
            Account sign-in, home base, touring defaults, and household Gemini key.
          </p>
        </div>

        {!authUser && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-300 shrink-0">
            <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
            <span>Sign in to edit</span>
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 min-w-0 pb-4">
        <div className="xl:col-span-2 min-w-0">
          <AccountSection
            authUser={authUser}
            isAuthReady={isAuthReady}
            isCloudReady={isCloudReady}
            transportMode={transportMode}
            household={household}
            memberCreditCounts={creditStats.memberCounts}
          />
        </div>

        <HomeBaseSection homeBase={household.home_base} canWrite={canWrite} />

        <GeminiKeySection storedKey={household.gemini_api_key} canWrite={canWrite} />

        <DefaultsSection
          householdName={household.name}
          preferences={household.preferences}
          canWrite={canWrite}
        />
      </div>
    </div>
  );
}
