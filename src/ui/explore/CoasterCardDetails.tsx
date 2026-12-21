import { useState } from 'react';
import type { CoasterHouseholdSummary, ParsedCoasterProfile } from '../../domain/parkStrategy';
import type { Coaster, CoasterLooseArticlePolicy } from '../../domain/types';
import { useHouseholdStore } from '../../state/sync/syncStores';
import CoasterCreditPanel from './CoasterCreditPanel';

type CoasterDetailTab = 'log' | 'info';

const LOOSE_ARTICLE_LABELS: Record<CoasterLooseArticlePolicy, string> = {
  bins: 'Station Bins',
  zipper_pockets: 'Zipper Pockets OK',
  free_lockers: 'Free Lockers',
  paid_lockers: 'Paid Lockers',
  metal_detector: 'Metal Detectors',
};

function formatThrillDots(intensity: number): string {
  const clamped = Math.max(1, Math.min(5, Math.round(intensity)));
  return `${'●'.repeat(clamped)}${'○'.repeat(5 - clamped)}`;
}

interface CoasterCardDetailsProps {
  coaster: Coaster;
  profile: ParsedCoasterProfile;
  creditSummary: CoasterHouseholdSummary;
}

export default function CoasterCardDetails({
  coaster,
  profile,
  creditSummary,
}: CoasterCardDetailsProps) {
  const authUser = useHouseholdStore((s) => s.authUser);
  const defaultTab: CoasterDetailTab = authUser ? 'log' : 'info';
  const [selectedTab, setSelectedTab] = useState<CoasterDetailTab | null>(null);
  const activeTab: CoasterDetailTab = selectedTab ?? defaultTab;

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
  if (coaster.loose_article_policy) {
    secondarySpecs.push({
      label: 'Loose Articles',
      value: LOOSE_ARTICLE_LABELS[coaster.loose_article_policy],
    });
  }
  if (coaster.clone_model) {
    secondarySpecs.push({ label: 'Clone Model', value: coaster.clone_model });
  }

  const attributes: string[] = [];
  if (coaster.former_names.length > 0) attributes.push(`fka ${coaster.former_names[0]}`);
  if (typeof coaster.thrill_intensity === 'number') {
    attributes.push(`Thrill ${formatThrillDots(coaster.thrill_intensity)}`);
  }
  if (coaster.is_indoor) attributes.push('Indoor');
  if (coaster.audience === 'family') attributes.push('Family');
  if (coaster.audience === 'kiddie') attributes.push('Kiddie');
  if (coaster.typical_wait === 'high' && coaster.status === 'operating') {
    attributes.push('Long Wait');
  }

  const hasStructuredDetails = Boolean(
    profile.rideProfile ||
      profile.pedigree ||
      profile.operations ||
      profile.statusNote ||
      profile.otherNotes
  );

  return (
    <div className="px-3 pb-3 pt-2 border-t border-slate-800/80 space-y-2.5">
      <div
        role="tablist"
        aria-label={`${coaster.name} panel`}
        className="inline-grid grid-cols-2 gap-1 rounded-lg bg-slate-900 border border-slate-800 p-0.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'log'}
          onClick={() => setSelectedTab('log')}
          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
            activeTab === 'log'
              ? 'bg-slate-700 text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          My Log
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'info'}
          onClick={() => setSelectedTab('info')}
          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
            activeTab === 'info'
              ? 'bg-slate-700 text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Ride Info
        </button>
      </div>

      {activeTab === 'log' ? (
        <CoasterCreditPanel coasterId={coaster.id} creditSummary={creditSummary} />
      ) : (
        <div className="space-y-2.5">
          {attributes.length > 0 && (
            <p className="text-[11px] text-slate-400 leading-snug">
              {attributes.join(' · ')}
            </p>
          )}

          {hasStructuredDetails && (
            <dl className="space-y-2 text-xs">
              {profile.rideProfile && (
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Ride Profile
                  </dt>
                  <dd className="text-slate-300 leading-relaxed">{profile.rideProfile}</dd>
                </div>
              )}
              {profile.pedigree && (
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Records & Pedigree
                  </dt>
                  <dd className="text-slate-300 leading-relaxed">{profile.pedigree}</dd>
                </div>
              )}
              {profile.operations && (
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Operations & Reliability
                  </dt>
                  <dd className="text-slate-300 leading-relaxed">{profile.operations}</dd>
                </div>
              )}
              {profile.statusNote && (
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                    Status Note
                  </dt>
                  <dd className="text-slate-300 leading-relaxed">{profile.statusNote}</dd>
                </div>
              )}
              {profile.otherNotes && (
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Other Notes
                  </dt>
                  <dd className="text-slate-300 leading-relaxed">{profile.otherNotes}</dd>
                </div>
              )}
            </dl>
          )}

          {secondarySpecs.length > 0 && (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 pt-2 border-t border-slate-800/70 text-[11px]">
              {secondarySpecs.map((spec) => (
                <div key={spec.label} className="min-w-0">
                  <dt className="text-[10px] text-slate-500">{spec.label}</dt>
                  <dd className="text-slate-200 font-medium tabular-nums truncate" title={spec.value}>
                    {spec.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}
    </div>
  );
}
