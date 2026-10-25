import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Compass,
  MapPin,
  Flame,
  Award,
  Route,
  Bot,
  Settings,
  Sun,
  ShieldAlert,
} from 'lucide-react';
import {
  selectOutdoorHighContrast,
  selectPendingApprovals,
  toggleOutdoorHighContrast,
} from '../store/uiSlice';
import { selectCreditStats } from '../store/householdSlice';
import GpsQuickLogBanner from './GpsQuickLogBanner';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: Compass, path: '/' },
  { id: 'parks', label: 'Parks', icon: MapPin, path: '/parks' },
  { id: 'coasters', label: 'Coasters', icon: Flame, path: '/coasters' },
  { id: 'credits', label: 'Credits', icon: Award, path: '/credits' },
  { id: 'trips', label: 'TripTiks', icon: Route, path: '/trips' },
  { id: 'chat', label: 'AI Travel', icon: Bot, path: '/chat' },
  { id: 'settings', label: 'Settings', icon: Settings, path: '/settings' },
];

export default function LayoutShell({ activeRoute, onNavigate, children }) {
  const dispatch = useDispatch();
  const highContrast = useSelector(selectOutdoorHighContrast);
  const creditStats = useSelector(selectCreditStats);
  const pendingApprovals = useSelector(selectPendingApprovals);

  const containerTheme = highContrast
    ? 'bg-black text-white min-h-[100dvh]'
    : 'bg-slate-950 text-slate-100 min-h-[100dvh]';

  const headerTheme = highContrast
    ? 'bg-black border-b-2 border-amber-400'
    : 'bg-slate-900 border-b border-slate-800';

  const navTheme = highContrast
    ? 'bg-black border-slate-800'
    : 'bg-slate-900 border-slate-800';

  return (
    <div className={`flex flex-col md:flex-row ${containerTheme}`}>
      {/* Unfolded Pixel Fold Vertical Navigation Rail (md: >= 641px) */}
      <aside
        className={`hidden md:flex flex-col items-center justify-between w-16 lg:w-20 shrink-0 border-r py-4 z-30 sticky top-0 h-[100dvh] ${navTheme}`}
      >
        <div className="flex flex-col items-center gap-6 w-full">
          {/* Logo Mark */}
          <div
            onClick={() => onNavigate('dashboard')}
            className="w-12 h-12 rounded-xl bg-gradient-to-tr from-amber-500 to-amber-300 flex items-center justify-center text-slate-950 font-black text-xl cursor-pointer shadow-lg hover:scale-105 transition-transform"
            title="Coast to Coasters"
          >
            C2C
          </div>

          {/* Navigation Items */}
          <nav className="flex flex-col items-center gap-2 w-full px-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeRoute === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  className={`min-h-12 w-full rounded-xl flex flex-col items-center justify-center py-2 transition-colors relative ${
                    isActive
                      ? 'bg-amber-500 text-slate-950 font-bold shadow'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                  }`}
                  title={item.label}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span className="text-[11px] tracking-tight mt-0.5 truncate font-medium">
                    {item.label}
                  </span>
                  {item.id === 'chat' && pendingApprovals.length > 0 && (
                    <span className="absolute top-1 right-2 w-2.5 h-2.5 bg-rose-500 rounded-full animate-pulse" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* High Contrast Sunlight Toggle */}
        <button
          onClick={() => dispatch(toggleOutdoorHighContrast())}
          className={`min-h-12 min-w-12 rounded-xl flex items-center justify-center transition-colors ${
            highContrast
              ? 'bg-amber-400 text-slate-950 font-bold'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
          title="Toggle Sunlight High Contrast Mode"
        >
          <Sun className="w-6 h-6" />
        </button>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        {/* Top Header Bar */}
        <header
          className={`sticky top-0 z-20 px-4 py-3 flex items-center justify-between ${headerTheme}`}
        >
          {/* Brand & Mobile Title */}
          <div className="flex items-center gap-3">
            <div
              onClick={() => onNavigate('dashboard')}
              className="md:hidden w-10 h-10 rounded-lg bg-amber-500 flex items-center justify-center text-slate-950 font-black text-lg cursor-pointer"
            >
              C2C
            </div>
            <div>
              <h1 className="text-lg md:text-xl font-bold tracking-tight text-white leading-tight">
                Coast to Coasters
              </h1>
              <p className="text-xs text-slate-400 font-medium">
                Mason, OH • Expedition Tracker
              </p>
            </div>
          </div>

          {/* Household Credits & Status Badges */}
          <div className="flex items-center gap-2 md:gap-3">
            {/* Credit Badges */}
            <div
              onClick={() => onNavigate('credits')}
              className="cursor-pointer bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 rounded-lg px-2.5 py-1.5 flex items-center gap-3 text-xs md:text-sm font-semibold text-slate-200"
            >
              <div className="flex items-center gap-1.5" title="Both Ridden">
                <Award className="w-4 h-4 text-amber-400" />
                <span className="tabular-nums font-bold text-amber-400">
                  {creditStats.bothCount}
                </span>
                <span className="text-slate-400 font-normal">Both</span>
              </div>
              <span className="text-slate-600">|</span>
              <div className="flex items-center gap-1" title="Bob's Credits">
                <span className="text-slate-400 font-normal">Bob:</span>
                <span className="tabular-nums font-bold">{creditStats.userCount}</span>
              </div>
              <span className="text-slate-600">|</span>
              <div className="flex items-center gap-1" title="Wife's Credits">
                <span className="text-slate-400 font-normal">Wife:</span>
                <span className="tabular-nums font-bold">{creditStats.wifeCount}</span>
              </div>
            </div>

            {/* Pending Approvals Warning Pill */}
            {pendingApprovals.length > 0 && (
              <button
                onClick={() => onNavigate('chat')}
                className="min-h-10 px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded-lg flex items-center gap-1.5 text-xs md:text-sm font-bold shadow-md animate-pulse"
                title={`${pendingApprovals.length} pending AI approval(s)`}
              >
                <ShieldAlert className="w-4 h-4" />
                <span>{pendingApprovals.length} Pending</span>
              </button>
            )}

            {/* Mobile Sunlight Mode Toggle */}
            <button
              onClick={() => dispatch(toggleOutdoorHighContrast())}
              className={`md:hidden min-h-10 min-w-10 rounded-lg flex items-center justify-center ${
                highContrast
                  ? 'bg-amber-400 text-slate-950 font-bold'
                  : 'bg-slate-800 text-slate-300'
              }`}
              title="Sunlight Contrast"
            >
              <Sun className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Real-time GPS Geofence Quick Log Drawer */}
        <GpsQuickLogBanner />

        {/* View Surface */}
        <main className="flex-1 p-3 md:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>

      {/* Folded Mobile Bottom Navigation Bar (< 640px) */}
      <nav
        className={`md:hidden fixed bottom-0 left-0 right-0 z-30 border-t flex items-center justify-around px-1 py-1 h-16 ${navTheme}`}
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeRoute === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`flex-1 min-h-12 flex flex-col items-center justify-center relative rounded-lg ${
                isActive ? 'text-amber-400 font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="text-[10px] tracking-tight mt-0.5 truncate">{item.label}</span>
              {item.id === 'chat' && pendingApprovals.length > 0 && (
                <span className="absolute top-1.5 right-1/4 w-2 h-2 bg-rose-500 rounded-full" />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
