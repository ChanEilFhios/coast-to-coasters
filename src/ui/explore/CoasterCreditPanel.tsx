import { Ban, Loader2, LogIn } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  groupRidesByDate,
  type CoasterHouseholdSummary,
} from '../../domain/parkStrategy';
import { useActionStatus } from '../../state/actions/actionStatusStore';
import {
  signInWithGoogleCommand,
  updateCreditMetaCommand,
} from '../../state/actions/domainActions';
import { useHouseholdStore } from '../../state/sync/syncStores';
import AutoSaveNoteField from './AutoSaveNoteField';
import RideDateTable from './RideDateTable';

interface CoasterCreditPanelProps {
  coasterId: string;
  creditSummary: CoasterHouseholdSummary;
}

export default function CoasterCreditPanel({
  coasterId,
  creditSummary,
}: CoasterCreditPanelProps) {
  const authUser = useHouseholdStore((s) => s.authUser);
  const isAuthReady = useHouseholdStore((s) => s.isAuthReady);
  const isCloudReady = useHouseholdStore((s) => s.isCloudReady);
  const isSigningIn = useActionStatus((s) => Boolean(s.pendingKeys['auth:signin']));

  const [viewedOverride, setViewedOverride] = useState<{ authUid: string; memberUid: string }>({
    authUid: '',
    memberUid: '',
  });

  const defaultMemberUid = authUser
    ? (creditSummary.members.some((m) => m.uid === authUser.uid)
        ? authUser.uid
        : (creditSummary.members[0]?.uid ?? ''))
    : '';
  const activeMemberUid =
    authUser &&
    viewedOverride.authUid === authUser.uid &&
    creditSummary.members.some((m) => m.uid === viewedOverride.memberUid)
      ? viewedOverride.memberUid
      : defaultMemberUid;

  const activeMember = creditSummary.members.find((m) => m.uid === activeMemberUid);
  const rideRows = useMemo(
    () => groupRidesByDate(activeMember?.rides ?? []),
    [activeMember?.rides]
  );

  const isMetaPending = useActionStatus((s) =>
    activeMember ? Boolean(s.pendingKeys[`meta:never:${coasterId}:${activeMember.uid}`]) : false
  );

  if (!authUser) {
    return (
      <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-2.5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-slate-300 leading-snug">
          Sign in with Google to log rides, night rides, Never Again flags, and notes.
        </p>
        <button
          type="button"
          onClick={signInWithGoogleCommand}
          disabled={!isAuthReady || isSigningIn}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold cursor-pointer disabled:opacity-60 shrink-0"
        >
          <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{isSigningIn ? 'Signing in...' : 'Sign in with Google'}</span>
        </button>
      </div>
    );
  }

  if (!isCloudReady || !activeMember) {
    return (
      <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-2.5 flex items-center gap-2 text-[11px] text-slate-400">
        <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400 shrink-0" aria-hidden="true" />
        <span>Syncing household ride log...</span>
      </div>
    );
  }

  const isReadOnly = activeMember.uid !== authUser.uid;
  const hasMultipleMembers = creditSummary.members.length >= 2;

  return (
    <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-2.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {hasMultipleMembers ? (
            <select
              id={`member-log-select-${coasterId}`}
              name={`memberLogSelect-${coasterId}`}
              aria-label="Select member log"
              value={activeMember.uid}
              onChange={(e) =>
                setViewedOverride({ authUid: authUser.uid, memberUid: e.target.value })
              }
              className="rounded-lg bg-slate-950 border border-slate-700 px-2 py-1 text-xs font-semibold text-slate-100 outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 cursor-pointer"
            >
              {creditSummary.members.map((member) => (
                <option key={member.uid} value={member.uid}>
                  {member.displayName}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-xs font-semibold text-slate-100 truncate">
              {activeMember.displayName}
            </span>
          )}
          {isReadOnly && (
            <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] font-medium text-slate-400 shrink-0">
              Read-only
            </span>
          )}
        </div>

        {isReadOnly ? (
          activeMember.neverAgain && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border bg-rose-500/20 border-rose-400/60 text-rose-200 text-[10px] font-semibold shrink-0">
              <Ban className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
              <span>Never Again</span>
            </span>
          )
        ) : (
          <button
            type="button"
            aria-pressed={activeMember.neverAgain}
            disabled={isMetaPending}
            onClick={() =>
              updateCreditMetaCommand({
                coasterId,
                memberUid: activeMember.uid,
                neverAgain: !activeMember.neverAgain,
              })
            }
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-semibold transition-colors cursor-pointer disabled:opacity-50 shrink-0 ${
              activeMember.neverAgain
                ? 'bg-rose-500/20 border-rose-400/60 text-rose-200'
                : 'bg-slate-950 border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Ban className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
            <span>Never Again</span>
          </button>
        )}
      </div>

      <RideDateTable
        key={`${coasterId}:${activeMember.uid}`}
        coasterId={coasterId}
        memberUid={activeMember.uid}
        rows={rideRows}
        readOnly={isReadOnly}
      />

      <AutoSaveNoteField
        key={`${coasterId}:${activeMember.uid}`}
        coasterId={coasterId}
        memberUid={activeMember.uid}
        savedNote={activeMember.notes}
        readOnly={isReadOnly}
      />
    </div>
  );
}
