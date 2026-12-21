import { Check, Loader2, LogIn, Moon, Plus } from 'lucide-react';
import { useState } from 'react';
import {
  formatLocalDateIso,
  type CoasterHouseholdSummary,
} from '../../domain/parkStrategy';
import { useActionStatus } from '../../state/actions/actionStatusStore';
import {
  logCreditCommand,
  signInWithGoogleCommand,
} from '../../state/actions/domainActions';
import { useHouseholdStore } from '../../state/sync/syncStores';
import MemberCreditRow from './MemberCreditRow';

interface CoasterCreditPanelProps {
  coasterId: string;
  creditSummary: CoasterHouseholdSummary;
}

export default function CoasterCreditPanel({
  coasterId,
  creditSummary,
}: CoasterCreditPanelProps) {
  const authUser = useHouseholdStore((s) => s.authUser);
  const isCloudReady = useHouseholdStore((s) => s.isCloudReady);
  const isSigningIn = useActionStatus((s) => Boolean(s.pendingKeys['auth:signin']));
  const isAnyCreditWritePending = useActionStatus((s) =>
    Object.keys(s.pendingKeys).some((key) => key.startsWith(`credit:${coasterId}:`))
  );

  const [overrideState, setOverrideState] = useState<{
    authUid: string;
    map: Record<string, boolean>;
  }>({ authUid: '', map: {} });
  const [rideDate, setRideDate] = useState<string>(() => formatLocalDateIso());
  const [isNightRide, setIsNightRide] = useState(false);
  const [noteInput, setNoteInput] = useState('');

  if (!authUser) {
    return (
      <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-2.5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-slate-300 leading-snug">
          Sign in with Google to log rides, night rides, Never Again flags, and notes.
        </p>
        <button
          type="button"
          onClick={signInWithGoogleCommand}
          disabled={isSigningIn}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold cursor-pointer disabled:opacity-60 shrink-0"
        >
          <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{isSigningIn ? 'Signing in...' : 'Sign in with Google'}</span>
        </button>
      </div>
    );
  }

  if (!isCloudReady) {
    return (
      <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-2.5 flex items-center gap-2 text-[11px] text-slate-400">
        <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400 shrink-0" aria-hidden="true" />
        <span>Syncing household ride log...</span>
      </div>
    );
  }

  const selectedOverrides = overrideState.authUid === authUser.uid ? overrideState.map : {};

  const defaultMemberUid = creditSummary.members.some((m) => m.uid === authUser.uid)
    ? authUser.uid
    : (creditSummary.members[0]?.uid ?? '');

  const selectedMemberUids = creditSummary.members
    .filter((m) => selectedOverrides[m.uid] ?? (m.uid === defaultMemberUid))
    .map((m) => m.uid);

  const selectedHaveNotes = creditSummary.members.some(
    (m) => selectedMemberUids.includes(m.uid) && m.notes.length > 0
  );

  const toggleMember = (uid: string) => {
    setOverrideState((prev) => {
      const base = prev.authUid === authUser.uid ? prev.map : {};
      const current = base[uid] ?? (uid === defaultMemberUid);
      return { authUid: authUser.uid, map: { ...base, [uid]: !current } };
    });
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (selectedMemberUids.length === 0 || !rideDate) return;

    const trimmedNote = noteInput.trim();
    logCreditCommand({
      coasterId,
      memberUids: selectedMemberUids,
      date: rideDate,
      timeOfDay: isNightRide ? 'night' : 'day',
      ...(trimmedNote.length > 0 ? { notes: trimmedNote } : {}),
    });
    setNoteInput('');
  };

  return (
    <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-2.5 space-y-2">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-300">
        Ride Log
      </div>

      {creditSummary.members.length > 0 && (
        <div className="space-y-1.5">
          {creditSummary.members.map((member) => (
            <MemberCreditRow key={member.uid} coasterId={coasterId} member={member} />
          ))}
        </div>
      )}

      {creditSummary.members.length > 0 && (
        <form onSubmit={handleSubmit} className="space-y-2 pt-1.5 border-t border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Select riders">
            {creditSummary.members.map((member) => {
              const checked = selectedOverrides[member.uid] ?? (member.uid === defaultMemberUid);
              return (
                <button
                  key={member.uid}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() => toggleMember(member.uid)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-full border text-[11px] font-semibold transition-colors cursor-pointer ${
                    checked
                      ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                      : 'bg-slate-950 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {checked && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                  <span>{member.displayName}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="date"
              value={rideDate}
              onChange={(e) => setRideDate(e.target.value)}
              aria-label="Ride date"
              className="rounded-lg bg-slate-950 border border-slate-700 px-2 py-1 text-[11px] text-slate-100 outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 tabular-nums"
            />
            <button
              type="button"
              aria-pressed={isNightRide}
              onClick={() => setIsNightRide((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                isNightRide
                  ? 'bg-indigo-500/25 border-indigo-400/70 text-indigo-100'
                  : 'bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Moon className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Night Ride</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder={
                selectedHaveNotes
                  ? 'Replace coaster note (optional)...'
                  : 'Optional coaster note...'
              }
              aria-label={selectedHaveNotes ? 'Replace coaster note' : 'Optional coaster note'}
              className="flex-1 min-w-0 rounded-lg bg-slate-950 border border-slate-700 px-2 py-1 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400"
            />
            <button
              type="submit"
              disabled={selectedMemberUids.length === 0 || !rideDate || isAnyCreditWritePending}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isAnyCreditWritePending ? 'Saving...' : 'Log Ride'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
