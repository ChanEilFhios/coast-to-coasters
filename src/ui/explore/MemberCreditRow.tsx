import { Ban, Moon, NotebookPen, Sun, X } from 'lucide-react';
import { useState } from 'react';
import type { MemberCoasterCreditSummary } from '../../domain/parkStrategy';
import { useActionStatus } from '../../state/actions/actionStatusStore';
import {
  removeCreditRideCommand,
  updateCreditMetaCommand,
} from '../../state/actions/domainActions';

interface MemberCreditRowProps {
  coasterId: string;
  member: MemberCoasterCreditSummary;
}

export default function MemberCreditRow({ coasterId, member }: MemberCreditRowProps) {
  const [isEditingNote, setIsEditingNote] = useState(false);
  const [draftNote, setDraftNote] = useState('');

  const isMetaPending = useActionStatus((s) =>
    Boolean(s.pendingKeys[`meta:${coasterId}:${member.uid}`])
  );
  const isRemovePending = useActionStatus((s) =>
    Boolean(s.pendingKeys[`credit-remove:${coasterId}:${member.uid}`])
  );

  const sortedRides = [...member.rides].sort((a, b) => {
    const dateCmp = b.date.localeCompare(a.date);
    if (dateCmp !== 0) return dateCmp;
    return b.time_of_day.localeCompare(a.time_of_day);
  });

  const handleOpenNoteEditor = () => {
    setDraftNote(member.notes);
    setIsEditingNote(true);
  };

  const handleSaveNote = (event: React.FormEvent) => {
    event.preventDefault();
    updateCreditMetaCommand({
      coasterId,
      memberUid: member.uid,
      notes: draftNote.trim(),
    });
    setIsEditingNote(false);
  };

  return (
    <div className="rounded-lg bg-slate-950/75 border border-slate-800/90 p-2 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-xs font-semibold text-slate-100 truncate">
            {member.displayName}
          </span>
          <span className="text-[11px] text-slate-400 tabular-nums">
            {member.rideCount === 1 ? '1 ride' : `${member.rideCount} rides`}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            aria-pressed={member.neverAgain}
            disabled={isMetaPending}
            onClick={() =>
              updateCreditMetaCommand({
                coasterId,
                memberUid: member.uid,
                neverAgain: !member.neverAgain,
              })
            }
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
              member.neverAgain
                ? 'bg-rose-500/20 border-rose-400/60 text-rose-200'
                : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Ban className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
            <span>Never Again</span>
          </button>

          <button
            type="button"
            onClick={isEditingNote ? () => setIsEditingNote(false) : handleOpenNoteEditor}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[10px] font-semibold text-slate-300 transition-colors cursor-pointer"
          >
            <NotebookPen className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
            <span>{member.notes ? 'Edit Note' : 'Add Note'}</span>
          </button>
        </div>
      </div>

      {sortedRides.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {sortedRides.map((ride) => {
            const isNight = ride.time_of_day === 'night';
            const chipKey = `${ride.date}-${ride.time_of_day}`;
            return (
              <span
                key={chipKey}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] tabular-nums ${
                  isNight
                    ? 'bg-indigo-500/15 border-indigo-400/40 text-indigo-200'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                {isNight ? (
                  <Moon className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Sun className="w-2.5 h-2.5 text-amber-400 shrink-0" aria-hidden="true" />
                )}
                <span>{ride.date}</span>
                <span className="text-slate-400">{isNight ? 'Night' : 'Day'}</span>
                <button
                  type="button"
                  disabled={isRemovePending}
                  aria-label={`Remove ${member.displayName} ${ride.time_of_day} ride on ${ride.date}`}
                  onClick={() =>
                    removeCreditRideCommand({
                      coasterId,
                      memberUid: member.uid,
                      date: ride.date,
                      timeOfDay: ride.time_of_day,
                    })
                  }
                  className="ml-0.5 text-slate-400 hover:text-rose-300 cursor-pointer disabled:opacity-40"
                >
                  <X className="w-2.5 h-2.5" aria-hidden="true" />
                </button>
              </span>
            );
          })}
        </div>
      )}

      {!isEditingNote && member.notes && (
        <p className="text-[11px] text-slate-300 italic leading-snug">&ldquo;{member.notes}&rdquo;</p>
      )}

      {isEditingNote && (
        <form onSubmit={handleSaveNote} className="space-y-1.5 pt-0.5">
          <textarea
            value={draftNote}
            onChange={(e) => setDraftNote(e.target.value)}
            rows={2}
            placeholder="Row preference, smoothness, memories..."
            aria-label={`${member.displayName} ride note`}
            className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2 py-1 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400"
          />
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setIsEditingNote(false)}
              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-medium text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isMetaPending}
              className="px-2.5 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-[11px] font-bold text-slate-950 cursor-pointer disabled:opacity-50"
            >
              Save
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
