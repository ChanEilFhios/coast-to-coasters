import { BookOpen, Map, Route, Settings, Sparkles } from 'lucide-react';
import type { AppRoute, UrlState } from '../../domain/types';
import type { NavigateOptions } from '../shared/useUrlRoute';
import { clearActionErrorCommand } from '../../state/actions/domainActions';
import { useActionStatus } from '../../state/actions/actionStatusStore';
import { useUiStore } from '../../state/ui/uiStore';
import GpsPermissionBanner from './GpsPermissionBanner';
import TopHeader from './TopHeader';
import WorkspaceGrid from './WorkspaceGrid';

interface NavItem {
  id: AppRoute;
  label: string;
  icon: typeof Map;
}

const DESKTOP_PILLARS: NavItem[] = [
  { id: 'explore', label: 'Explore', icon: Map },
  { id: 'trips', label: 'Trips', icon: Route },
  { id: 'log', label: 'Log', icon: BookOpen },
];

const MOBILE_TABS: NavItem[] = [
  ...DESKTOP_PILLARS,
  { id: 'ai', label: 'AI', icon: Sparkles },
];

interface AppShellProps {
  urlState: UrlState;
  onNavigate: (next: UrlState, options?: NavigateOptions) => void;
}

export default function AppShell({ urlState, onNavigate }: AppShellProps) {
  const aiPanelOpen = useUiStore((s) => s.aiPanelOpen);
  const setAiPanelOpen = useUiStore((s) => s.setAiPanelOpen);
  const pendingApprovals = useUiStore((s) => s.pendingApprovals);
  const lastError = useActionStatus((s) => s.lastError);

  const effectiveAiOpen = aiPanelOpen || urlState.route === 'ai';

  const handleToggleRailAi = () => {
    if (effectiveAiOpen) {
      setAiPanelOpen(false);
      if (urlState.route === 'ai') {
        onNavigate({ route: 'explore' });
      }
      return;
    }
    setAiPanelOpen(true);
  };

  return (
    <div className="h-dvh w-full grid grid-cols-1 grid-rows-[minmax(0,1fr)_4rem] md:grid-cols-[5rem_minmax(0,1fr)] md:grid-rows-1 bg-slate-950 text-slate-100 overflow-hidden">
      {/* Unfolded Pixel Fold & Desktop Left Navigation Rail (md: >= 768px) */}
      <aside className="hidden md:flex flex-col items-center justify-between w-20 h-full border-r border-slate-800 py-4 bg-slate-900 z-30 min-h-0">
        <div className="flex flex-col items-center gap-5 w-full">
          <button
            type="button"
            onClick={() => onNavigate({ route: 'explore' })}
            title="Coast to Coasters"
            className="w-12 h-12 rounded-xl bg-gradient-to-tr from-amber-500 to-amber-300 flex items-center justify-center text-slate-950 font-black text-lg cursor-pointer shadow-lg hover:scale-105 transition-transform"
          >
            C2C
          </button>

          <nav className="flex flex-col items-center gap-2 w-full px-1.5" aria-label="Primary">
            {DESKTOP_PILLARS.map((item) => {
              const Icon = item.icon;
              const isActive =
                urlState.route === item.id ||
                (item.id === 'explore' && urlState.route === 'ai');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate({ route: item.id })}
                  title={item.label}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-h-12 w-full rounded-xl flex flex-col items-center justify-center py-2 px-1 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-amber-500 text-slate-950 font-bold shadow'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span className="text-[10px] leading-tight mt-1 max-w-full text-center truncate font-semibold px-0.5">
                    {item.label}
                  </span>
                </button>
              );
            })}

            <div className="w-10 border-t border-slate-800 my-1" />

            <button
              type="button"
              onClick={handleToggleRailAi}
              title="Toggle Docked AI Co-Planner"
              aria-pressed={effectiveAiOpen}
              className={`min-h-12 w-full rounded-xl flex flex-col items-center justify-center py-2 px-1 transition-colors relative cursor-pointer ${
                effectiveAiOpen
                  ? 'bg-blue-700/45 text-blue-200 ring-1 ring-blue-500/75 font-bold shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Sparkles className="w-5 h-5 shrink-0" />
              <span className="text-[10px] leading-tight mt-1 font-semibold">AI</span>
              {pendingApprovals.length > 0 && (
                <span className="w-2 h-2 bg-rose-500 rounded-full absolute top-1.5 right-1.5" />
              )}
            </button>
          </nav>
        </div>

        <button
          type="button"
          onClick={() => onNavigate({ route: 'settings' })}
          title="Household Settings"
          aria-label="Household Settings"
          aria-current={urlState.route === 'settings' ? 'page' : undefined}
          className={`min-h-12 min-w-12 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
            urlState.route === 'settings'
              ? 'bg-amber-500 text-slate-950 font-bold shadow'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Settings className="w-5 h-5" />
        </button>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-col h-full min-w-0 min-h-0 overflow-hidden">
        <TopHeader urlState={urlState} onNavigate={onNavigate} />
        <GpsPermissionBanner />

        {lastError && (
          <div
            role="alert"
            className="shrink-0 bg-rose-950/70 border-b border-rose-500/40 px-4 py-2 text-xs text-rose-200 flex items-center justify-between gap-2"
          >
            <span className="truncate">{lastError}</span>
            <button
              type="button"
              onClick={clearActionErrorCommand}
              className="text-rose-300 underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <WorkspaceGrid urlState={urlState} onNavigate={onNavigate} />
      </div>

      {/* Folded Mobile Bottom Navigation Bar (< 768px, exactly 4rem / row 2) */}
      <nav
        aria-label="Mobile"
        className="md:hidden flex items-center justify-around px-1 py-1 h-16 bg-slate-900 border-t border-slate-800 z-20 min-w-0"
      >
        {MOBILE_TABS.map((item) => {
          const Icon = item.icon;
          const isActive = urlState.route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate({ route: item.id })}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-12 flex-1 rounded-xl flex flex-col items-center justify-center py-1 px-1 transition-colors cursor-pointer ${
                isActive ? 'text-amber-400 font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="text-[11px] leading-tight mt-0.5 font-medium truncate">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
