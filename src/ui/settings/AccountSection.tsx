import { Cloud, CloudOff, Loader2, LogIn, LogOut, Pencil, Users } from 'lucide-react';
import { useState } from 'react';
import type { AuthUser, Household } from '../../domain/types';
import { useActionStatus } from '../../state/actions/actionStatusStore';
import {
  signInWithGoogleCommand,
  signOutCommand,
  updateMemberDisplayNameCommand,
} from '../../state/actions/domainActions';

interface AccountSectionProps {
  authUser: AuthUser | null;
  isAuthReady: boolean;
  isCloudReady: boolean;
  transportMode: 'firestore' | 'local';
  household: Household;
  memberCreditCounts: Record<string, number>;
}

export default function AccountSection({
  authUser,
  isAuthReady,
  isCloudReady,
  transportMode,
  household,
  memberCreditCounts,
}: AccountSectionProps) {
  const isSigningIn = useActionStatus((s) => Boolean(s.pendingKeys['auth:signin']));
  const isSigningOut = useActionStatus((s) => Boolean(s.pendingKeys['auth:signout']));
  const isSavingName = useActionStatus((s) =>
    authUser ? Boolean(s.pendingKeys[`member:name:${authUser.uid}`]) : false
  );

  const [nameEditUid, setNameEditUid] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const isEditingName = authUser !== null && nameEditUid === authUser.uid;

  const currentMember = authUser
    ? household.members.find((m) => m.uid === authUser.uid)
    : undefined;

  const handleOpenNameEdit = () => {
    if (!authUser) return;
    setNameDraft(currentMember?.displayName ?? authUser.displayName ?? '');
    setNameEditUid(authUser.uid);
  };

  const handleSaveName = (event: React.FormEvent) => {
    event.preventDefault();
    if (!authUser || !isCloudReady || isSavingName) return;
    const trimmed = nameDraft.trim();
    if (!trimmed) return;
    updateMemberDisplayNameCommand({ memberUid: authUser.uid, displayName: trimmed });
    setNameEditUid(null);
  };

  return (
    <section
      aria-label="Account and Household Members"
      className="bg-slate-900/75 border border-slate-800 rounded-2xl p-4 space-y-4 min-w-0"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1 min-w-0">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span>Account & Members</span>
          </h3>
          <p className="text-xs text-slate-400">
            {transportMode === 'firestore'
              ? 'Synced via Cloud Firestore with Google Sign-In.'
              : 'Running in local browser storage mode.'}
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold shrink-0 ${
            authUser && isCloudReady
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
              : authUser
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                : 'bg-slate-800 border-slate-700 text-slate-300'
          }`}
        >
          {authUser && isCloudReady ? (
            <Cloud className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : authUser ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
          ) : (
            <CloudOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>
            {authUser && isCloudReady
              ? 'Synced'
              : authUser
                ? 'Syncing...'
                : 'Read-Only'}
          </span>
        </span>
      </div>

      {!authUser ? (
        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <div className="text-xs font-semibold text-slate-100">Not signed in</div>
            <p className="text-xs text-slate-400">
              Sign in with Google to save ride credits, notes, home base, defaults, and trips.
            </p>
          </div>
          <button
            type="button"
            onClick={signInWithGoogleCommand}
            disabled={!isAuthReady || isSigningIn}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 shrink-0"
          >
            <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isSigningIn ? 'Signing in...' : 'Sign in with Google'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs font-semibold text-white truncate">
                {currentMember?.displayName ?? authUser.displayName}
              </div>
              {authUser.email && (
                <div className="text-[11px] text-slate-400 truncate">{authUser.email}</div>
              )}
            </div>
            <button
              type="button"
              onClick={signOutCommand}
              disabled={isSigningOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition-colors cursor-pointer disabled:opacity-60 shrink-0"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isSigningOut ? 'Signing out...' : 'Sign out'}</span>
            </button>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Signed-In Household Members ({household.members.length})
            </div>

            {household.members.length === 0 ? (
              <p className="text-xs text-slate-400">Waiting for member profile sync...</p>
            ) : (
              <ul className="space-y-2">
                {household.members.map((member) => {
                  const isSelf = member.uid === authUser.uid;
                  const count = memberCreditCounts[member.uid] ?? 0;
                  return (
                    <li
                      key={member.uid}
                      className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs font-semibold text-slate-100 truncate">
                              {member.displayName}
                            </span>
                            {isSelf && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[10px] font-semibold text-amber-300">
                                You
                              </span>
                            )}
                          </div>
                          {member.email && (
                            <div className="text-[11px] text-slate-400 truncate">{member.email}</div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-semibold text-amber-300 tabular-nums">
                            {count} credits
                          </span>
                          {isSelf && !isEditingName && isCloudReady && (
                            <button
                              type="button"
                              onClick={handleOpenNameEdit}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-medium text-slate-200 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>Rename</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {isSelf && isEditingName && (
                        <form onSubmit={handleSaveName} className="flex items-center gap-2">
                          <input
                            id="member-display-name"
                            name="memberDisplayName"
                            type="text"
                            value={nameDraft}
                            onChange={(e) => setNameDraft(e.target.value)}
                            maxLength={40}
                            aria-label="Your display name"
                            className="flex-1 min-w-0 rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400"
                          />
                          <button
                            type="button"
                            onClick={() => setNameEditUid(null)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={!nameDraft.trim() || isSavingName}
                            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-bold text-slate-950 cursor-pointer disabled:opacity-50"
                          >
                            Save
                          </button>
                        </form>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
