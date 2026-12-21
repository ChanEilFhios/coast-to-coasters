import type { LooseArticlePolicy, Park } from '../../domain/types';

const LOOSE_ARTICLE_LABELS: Record<LooseArticlePolicy, string> = {
  bins: 'Station Bins',
  free_lockers: 'Free Lockers',
  paid_lockers: 'Paid Lockers',
  mixed: 'Mixed (Bins + Lockers)',
};

interface ParkBeforeYouGoSectionProps {
  park: Park;
}

export default function ParkBeforeYouGoSection({ park }: ParkBeforeYouGoSectionProps) {
  return (
    <dl className="divide-y divide-slate-800/70 text-[11px]">
      {park.parking_note && (
        <div className="py-1.5 first:pt-0 space-y-0.5">
          <dt className="text-slate-400">Parking</dt>
          <dd className="text-slate-300 leading-snug">{park.parking_note}</dd>
        </div>
      )}

      <div className="py-1.5 first:pt-0 last:pb-0 space-y-0.5">
        <dt className="text-slate-400">Loose Articles</dt>
        <dd className="text-slate-300 leading-snug">
          <span className="text-slate-200 font-medium">
            {LOOSE_ARTICLE_LABELS[park.loose_article_policy]}
          </span>
          {park.loose_article_note ? ` — ${park.loose_article_note}` : ''}
        </dd>
      </div>

      {park.skip_the_line_name && (
        <div className="py-1.5 last:pb-0 space-y-0.5">
          <dt className="text-slate-400">Skip-the-Line</dt>
          <dd className="text-slate-200 font-medium">{park.skip_the_line_name}</dd>
        </div>
      )}
    </dl>
  );
}
