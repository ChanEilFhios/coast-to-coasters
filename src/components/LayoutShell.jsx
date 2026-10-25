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
  ShieldAlert,
} from 'lucide-react';
import {
  selectActiveParkGeofenceId,
  selectPendingApprovals,
  setGeofenceState,
} from '../store/uiSlice';
import { selectAuthUser, selectCreditStats, selectHousehold } from '../store/householdSlice';
import { selectAllParks, selectParksById } from '../store/catalogSlice';
import { detectActiveGeofences } from '../utils/planningMath';
import GpsQuickLogBanner from './GpsQuickLogBanner';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: Compass, path: '/' },
  { id: 'parks', label: 'Parks', icon: MapPin, path: '/parks' },
  { id: 'coasters', label: 'Coasters', icon: Flame, path: '/coasters' },
  { id: 'credits', label: 'Credits', icon: Award, path: '/credits' },
  { id: 'trips', label: 'TripTiks', icon: Route, path: '/trips' },
  { id: 'chat', label: 'AI Travel', icon: Bot, path: '/chat' },
];

export default function LayoutShell({ activeRoute, onNavigate, children }) {
  const dispatch = useDispatch();
  const creditStats = useSelector(selectCreditStats);
  const pendingApprovals = useSelector(selectPendingApprovals);
  const authUser = useSelector(selectAuthUser);
  const household = useSelector(selectHousehold);
  const activeParkId = useSelector(selectActiveParkGeofenceId);
  const parks = useSelector(selectAllParks);
  const parksById = useSelector(selectParksById);

  const [isLocating, setIsLocating] = React.useState(false);
  const [currentCityState, setCurrentCityState] = React.useState(
    household?.home_base?.city && household?.home_base?.state
      ? `${household.home_base.city}, ${household.home_base.state}`
      : 'Mason, OH'
  );

  const activePark = activeParkId ? parksById[activeParkId] : null;

  const reverseGeocodeCity = async (latitude, longitude) => {
    try {
      // Use free OpenStreetMap Nominatim reverse geocode (client-side only, with fallback)
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=10`
      );
      if (res.ok) {
        const data = await res.json();
        const city =
          data.address?.city ||
          data.address?.town ||
          data.address?.village ||
          data.address?.county;
        const state = data.address?.state;
        if (city && state) {
          setCurrentCityState(`${city}, ${state}`);
          return;
        }
      }
    } catch {
      // Fallback: keep existing city/state
    }
  };

  const queryLocation = React.useCallback(
    (isManual = false) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) return;
      if (isManual) setIsLocating(true);

      navigator.geolocation.getCurrentPosition(
        (position) => {
          if (isManual) setIsLocating(false);
          const { latitude, longitude, accuracy } = position.coords;
          const result = detectActiveGeofences({ latitude, longitude }, parks, accuracy);
          dispatch(
            setGeofenceState({
              activeParkGeofenceId: result.activeParkGeofenceId,
              nearbyCoasterId: result.nearbyCoasterId,
            })
          );
          reverseGeocodeCity(latitude, longitude);
        },
        (err) => {
          if (isManual) setIsLocating(false);
          console.debug('Geolocation update:', err.message);
        },
        { enableHighAccuracy: true, maximumAge: isManual ? 0 : 90000, timeout: 6000 }
      );
    },
    [dispatch, parks]
  );

  // Automatically update location on page load
  React.useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        const result = detectActiveGeofences({ latitude, longitude }, parks, accuracy);
        dispatch(
          setGeofenceState({
            activeParkGeofenceId: result.activeParkGeofenceId,
            nearbyCoasterId: result.nearbyCoasterId,
          })
        );
        reverseGeocodeCity(latitude, longitude);
      },
      (err) => {
        console.debug('Geolocation update:', err.message);
      },
      { enableHighAccuracy: true, maximumAge: 90000, timeout: 6000 }
    );
  }, [dispatch, parks]);

  // Identify current member (Brendan by default)
  const currentMember =
    household?.members?.find((m) => m.uid === authUser?.uid) ||
    household?.members?.[0] || {
      uid: 'usr_01hk000001',
      displayName: 'Brendan',
    };

  const displayName = currentMember.displayName === 'Bob' ? 'Brendan' : currentMember.displayName;

  const userCreditCount =
    currentMember.uid === household?.members?.[1]?.uid
      ? creditStats.wifeCount
      : creditStats.userCount;

  return (
    <div className="h-dvh w-full grid grid-cols-1 grid-rows-[1fr_4rem] md:grid-cols-[5rem_1fr] md:grid-rows-1 bg-slate-950 text-slate-100 overflow-hidden">
      {/* Unfolded Pixel Fold & Desktop Vertical Navigation Rail (md: >= 768px) */}
      <aside
        className="hidden md:flex flex-col items-center justify-between w-20 h-full border-r border-slate-800 py-4 bg-slate-900 z-30"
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
          <nav className="flex flex-col items-center gap-2 w-full px-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeRoute === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  className={`min-h-12 w-full rounded-xl flex flex-col items-center justify-center py-2 px-1 transition-colors relative ${
                    isActive
                      ? 'bg-amber-500 text-slate-950 font-bold shadow'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                  }`}
                  title={item.label}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span className="text-[10px] leading-tight tracking-tight mt-1 max-w-full text-center truncate font-semibold px-0.5">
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

        {/* Settings Action Button (Bottom of Desktop Rail) */}
        <button
          onClick={() => onNavigate('settings')}
          className={`min-h-12 min-w-12 rounded-xl flex items-center justify-center transition-colors ${
            activeRoute === 'settings'
              ? 'bg-amber-500 text-slate-950 font-bold shadow'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
          title="Household Settings"
        >
          <Settings className="w-5 h-5" />
        </button>
      </aside>

      {/* Main Content Area (Header + Scrollable Main Content) */}
      <div className="flex flex-col h-full min-w-0 overflow-hidden">
        {/* Top Header Bar */}
        <header
          className="shrink-0 px-4 py-3 flex items-center justify-between bg-slate-900 border-b border-slate-800 z-20"
        >
          {/* Top Left: Current Location Pill (Tapping triggers GPS query) */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => queryLocation(true)}
              disabled={isLocating}
              className={`rounded-lg px-2.5 py-1.5 flex items-center gap-2 text-xs md:text-sm font-semibold transition-all cursor-pointer ${
                activePark
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-md'
                  : 'bg-slate-800/80 hover:bg-slate-800 text-slate-300 border border-slate-700/80'
              }`}
              title="Tap to update current location"
            >
              <MapPin
                className={`w-4 h-4 shrink-0 ${
                  activePark
                    ? 'text-white'
                    : isLocating
                    ? 'animate-spin text-amber-400'
                    : 'text-amber-400'
                }`}
              />
              <span className="truncate max-w-[150px] sm:max-w-xs">
                {isLocating
                  ? 'Locating...'
                  : activePark
                  ? activePark.name
                  : currentCityState}
              </span>
            </button>
          </div>

          {/* Household Credits & Status Badges */}
          <div className="flex items-center gap-2 md:gap-3">
            {/* Single Logged-in User Credit Badge */}
            <div
              onClick={() => onNavigate('credits')}
              className="cursor-pointer bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 rounded-lg px-2.5 py-1.5 flex items-center gap-2 text-xs md:text-sm font-semibold text-slate-200"
              title={`${displayName}'s Total Credits`}
            >
              <Award className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="tabular-nums font-bold text-amber-400 text-sm">
                {userCreditCount}
              </span>
              <span className="text-slate-400 font-medium">{displayName}</span>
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

            {/* Mobile Settings Icon (Far Right of Mobile Header) */}
            <button
              onClick={() => onNavigate('settings')}
              className={`md:hidden min-h-10 min-w-10 rounded-lg flex items-center justify-center transition-colors ${
                activeRoute === 'settings'
                  ? 'bg-amber-500 text-slate-950 font-bold shadow'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
              title="Household Settings"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Real-time GPS Geofence Quick Log Drawer */}
        <GpsQuickLogBanner />

        {/* Scrollable View Surface */}
        <main className="flex-1 overflow-y-auto p-3 md:p-6 w-full max-w-7xl mx-auto">{children}</main>
      </div>

      {/* Folded Mobile Bottom Navigation Bar (< 768px, exactly 4rem / row 3) */}
      <nav
        className="md:hidden flex items-center justify-around px-1 py-1 h-16 bg-slate-900 border-t border-slate-800 z-20"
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
