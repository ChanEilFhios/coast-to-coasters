import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { MapPin, CheckCircle2, Moon, Sun, Navigation, ChevronDown, ChevronUp } from 'lucide-react';
import { selectAllParks, selectParksById } from '../store/catalogSlice';
import { selectHousehold } from '../store/householdSlice';
import {
  selectActiveParkGeofenceId,
  selectNearbyCoasterId,
  setGeofenceState,
} from '../store/uiSlice';
import { detectActiveGeofences } from '../utils/planningMath';
import { logCoasterRide } from '../services/firebase';

export default function GpsQuickLogBanner() {
  const dispatch = useDispatch();
  const parks = useSelector(selectAllParks);
  const parksById = useSelector(selectParksById);
  const activeParkId = useSelector(selectActiveParkGeofenceId);
  const nearbyCoasterId = useSelector(selectNearbyCoasterId);
  const household = useSelector(selectHousehold);

  const [permissionState, setPermissionState] = useState('prompt'); // 'prompt' | 'granted' | 'denied'
  const [isLocating, setIsLocating] = useState(false);
  const [isExpanded, setIsExpanded] = useState(true);
  const [selectedCoasterId, setSelectedCoasterId] = useState('');
  const [logSuccessMessage, setLogSuccessMessage] = useState('');

  // Check browser geolocation permission status
  React.useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.permissions && navigator.permissions.query) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((result) => {
          setPermissionState(result.state);
          result.onchange = () => {
            setPermissionState(result.state);
          };
        })
        .catch(() => {
          // Fallback if permissions query fails
        });
    }
  }, []);

  const activePark = activeParkId ? parksById[activeParkId] : null;
  const coasters = activePark?.coasters || [];
  const currentCoasterId = selectedCoasterId || nearbyCoasterId || (coasters[0]?.id || '');
  const currentCoaster = coasters.find((c) => c.id === currentCoasterId);

  const members = household?.members || [
    { uid: 'usr_01hk000001', displayName: 'Bob' },
    { uid: 'usr_01hk000002', displayName: 'Wife' },
  ];

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        const { latitude, longitude, accuracy } = position.coords;
        const result = detectActiveGeofences({ latitude, longitude }, parks, accuracy);

        dispatch(
          setGeofenceState({
            activeParkGeofenceId: result.activeParkGeofenceId,
            nearbyCoasterId: result.nearbyCoasterId,
          })
        );

        if (result.nearbyCoasterId) {
          setSelectedCoasterId(result.nearbyCoasterId);
        } else if (result.activeParkGeofenceId) {
          const matched = parksById[result.activeParkGeofenceId];
          if (matched?.coasters?.length > 0) {
            setSelectedCoasterId(matched.coasters[0].id);
          }
        }
      },
      (error) => {
        setIsLocating(false);
        console.warn('Geolocation lookup failed:', error.message);
      },
      { enableHighAccuracy: true, maximumAge: 90000, timeout: 6000 }
    );
  };

  const handleQuickLog = async (memberUids, timeOfDay) => {
    if (!currentCoasterId) return;

    await logCoasterRide({
      coasterId: currentCoasterId,
      memberUids,
      timeOfDay,
      date: new Date().toISOString().slice(0, 10),
    });

    const targetNames =
      memberUids.length > 1
        ? 'Both of You'
        : members.find((m) => m.uid === memberUids[0])?.displayName || 'Rider';

    setLogSuccessMessage(
      `✓ Logged ${currentCoaster?.name || 'Ride'} (${timeOfDay}) for ${targetNames}!`
    );
    setTimeout(() => setLogSuccessMessage(''), 4000);
  };

  // 1. If permission is not yet granted, show permission prompt banner
  if (permissionState === 'prompt') {
    return (
      <div className="bg-slate-900 border-b border-amber-500/50 px-4 py-3 flex items-center justify-between text-sm md:text-base gap-3">
        <div className="flex items-center gap-2 text-slate-200 min-w-0">
          <MapPin className="w-5 h-5 text-amber-400 shrink-0" />
          <span className="truncate">Enable location permissions for automatic park detection</span>
        </div>
        <button
          onClick={handleLocateMe}
          disabled={isLocating}
          className="min-h-10 px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-bold rounded-lg flex items-center gap-2 text-sm md:text-base transition-colors shrink-0 shadow"
        >
          <Navigation className={`w-4 h-4 ${isLocating ? 'animate-spin' : ''}`} />
          {isLocating ? 'Enabling...' : 'Enable GPS'}
        </button>
      </div>
    );
  }

  // 2. If permission is granted but NOT currently at a park, hide banner completely
  if (!activePark) {
    return null;
  }

  // Inside Park Geofence
  return (
    <div className="bg-slate-900 border-b-2 border-amber-500 shadow-xl px-4 py-3 text-slate-100">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <span className="relative flex h-3 w-3 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
          </span>
          <div className="truncate">
            <h4 className="font-bold text-base md:text-lg text-white truncate">
              {activePark.name}
            </h4>
            <p className="text-xs md:text-sm text-amber-400 font-medium truncate">
              {nearbyCoasterId ? `Near: ${currentCoaster?.name || 'Coaster Exit'}` : 'Park Geofence Active'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleLocateMe}
            disabled={isLocating}
            title="Refresh GPS"
            className="p-2 text-slate-400 hover:text-white rounded-lg min-h-12 min-w-12 flex items-center justify-center"
          >
            <Navigation className={`w-5 h-5 ${isLocating ? 'animate-spin text-amber-400' : ''}`} />
          </button>
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-2 text-slate-400 hover:text-white rounded-lg min-h-12 min-w-12 flex items-center justify-center"
          >
            {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="mt-3 pt-3 border-t border-slate-800 space-y-3">
          {/* Coaster Selector */}
          <div>
            <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
              Select Coaster to Log
            </label>
            <select
              value={currentCoasterId}
              onChange={(e) => setSelectedCoasterId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 text-white rounded-lg px-3 py-2 text-base md:text-lg font-medium focus:ring-2 focus:ring-amber-500 outline-none"
            >
              {coasters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.status !== 'operating' ? `(${c.status.toUpperCase()})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Quick Action Buttons */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 pt-1">
            <button
              onClick={() => handleQuickLog(members.map((m) => m.uid), 'day')}
              className="min-h-12 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold rounded-lg flex items-center justify-center gap-1.5 text-base shadow"
            >
              <Sun className="w-5 h-5 shrink-0" />
              <span>Log Both (Day)</span>
            </button>

            <button
              onClick={() => handleQuickLog(members.map((m) => m.uid), 'night')}
              className="min-h-12 px-3 py-2 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-bold rounded-lg flex items-center justify-center gap-1.5 text-base shadow"
            >
              <Moon className="w-5 h-5 shrink-0" />
              <span>Log Both (Night)</span>
            </button>

            <button
              onClick={() => handleQuickLog([members[0]?.uid], 'day')}
              className="min-h-12 px-3 py-2 bg-slate-800 hover:bg-slate-700 active:bg-slate-900 text-slate-200 font-semibold rounded-lg flex items-center justify-center gap-1 text-base border border-slate-700"
            >
              <span>{members[0]?.displayName || 'Bob'} Only</span>
            </button>

            <button
              onClick={() => handleQuickLog([members[1]?.uid], 'day')}
              className="min-h-12 px-3 py-2 bg-slate-800 hover:bg-slate-700 active:bg-slate-900 text-slate-200 font-semibold rounded-lg flex items-center justify-center gap-1 text-base border border-slate-700"
            >
              <span>{members[1]?.displayName || 'Wife'} Only</span>
            </button>
          </div>

          {logSuccessMessage && (
            <div className="flex items-center gap-2 bg-emerald-950/80 border border-emerald-500/50 text-emerald-300 px-3 py-2 rounded-lg text-sm md:text-base animate-fadeIn">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />
              <span>{logSuccessMessage}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
