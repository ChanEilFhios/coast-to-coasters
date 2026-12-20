import type { CoasterHouseholdSummary, ParsedCoasterProfile } from '../../domain/parkStrategy';
import type { Coaster, CoasterLooseArticlePolicy } from '../../domain/types';
import MarkdownBlock from '../shared/MarkdownBlock';

const LOOSE_ARTICLE_LABELS: Record<CoasterLooseArticlePolicy, string> = {
  bins: 'Station Bins',
  zipper_pockets: 'Zipper Pockets OK',
  free_lockers: 'Free Lockers',
  paid_lockers: 'Paid Lockers',
  metal_detector: 'Metal Detectors',
};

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

  const hasStructuredDetails = Boolean(
    profile.rideProfile ||
      profile.pedigree ||
      profile.operations ||
      profile.statusNote ||
      profile.otherNotes
  );

  return (
    <div className="px-2.5 pb-2.5 pt-2 border-t border-slate-800/80 space-y-2">
      {hasStructuredDetails ? (
        <dl className="space-y-1.5 text-xs">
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
      ) : (
        <MarkdownBlock content={coaster.intelligence_markdown ?? ''} size="sm" />
      )}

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
  );
}
