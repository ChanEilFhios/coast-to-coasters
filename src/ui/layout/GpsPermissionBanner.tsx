import { Navigation, X } from 'lucide-react';
import { refreshLocationCommand } from '../../state/actions/locationActions';
import { useUiStore } from '../../state/ui/uiStore';

export default function GpsPermissionBanner() {
  const gpsPermissionState = useUiStore((s) => s.gpsPermissionState);
  const gpsBannerDismissed = useUiStore((s) => s.gpsBannerDismissed);
  const dismissGpsBanner = useUiStore((s) => s.dismissGpsBanner);
  const isLocating = useUiStore((s) => s.isLocating);

  if (gpsPermissionState !== 'prompt' || gpsBannerDismissed) {
    return null;
  }

  return (
    <div className="shrink-0 bg-slate-900/95 border-b border-slate-800 px-3 md:px-4 py-2 flex items-center justify-between gap-3 z-10">
      <div className="flex items-center gap-2 text-xs md:text-sm text-slate-300 min-w-0">
        <Navigation className="w-4 h-4 text-amber-400 shrink-0" />
        <span className="truncate">
          Enable location to auto-detect when you&apos;re at a park
        </span>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          disabled={isLocating}
          onClick={() => refreshLocationCommand(true)}
          className="px-3 py-1 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
        >
          Enable
        </button>
        <button
          type="button"
          onClick={dismissGpsBanner}
          aria-label="Dismiss location prompt"
          title="Dismiss"
          className="p-1 rounded-md text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
