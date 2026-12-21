import type { ParkDining } from '../../domain/types';

interface ParkDiningCardProps {
  dining: ParkDining;
  fallbackOverview?: string;
}

export default function ParkDiningCard({ dining, fallbackOverview }: ParkDiningCardProps) {
  const overview = dining.overview.trim() || fallbackOverview?.trim() || '';
  const hasContent = Boolean(overview || dining.must_eats.length > 0 || dining.best_times_and_tips);
  if (!hasContent) return null;

  return (
    <div className="space-y-2 text-xs">
      {overview && <p className="text-slate-300 leading-relaxed">{overview}</p>}

      {dining.must_eats.length > 0 && (
        <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-200">
          {dining.must_eats.map((item) => (
            <li key={item} className="leading-snug">
              {item}
            </li>
          ))}
        </ul>
      )}

      {dining.best_times_and_tips && (
        <p className="text-[11px] text-emerald-200/90 leading-snug">
          <span className="font-semibold">Best times & tips:</span> {dining.best_times_and_tips}
        </p>
      )}
    </div>
  );
}
