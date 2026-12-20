import { Utensils } from 'lucide-react';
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
    <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5 space-y-1.5 text-xs">
      <div className="inline-flex items-center gap-1.5 font-bold text-emerald-300">
        <Utensils className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Curated Dining & Local Gems</span>
      </div>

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
        <p className="text-[11px] text-emerald-200/90 pt-0.5">
          <span className="font-semibold">Best times & tips:</span> {dining.best_times_and_tips}
        </p>
      )}
    </div>
  );
}
