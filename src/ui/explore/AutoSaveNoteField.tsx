import { useEffect, useRef, useState } from 'react';
import { useActionStatus } from '../../state/actions/actionStatusStore';
import { updateCreditMetaCommand } from '../../state/actions/domainActions';

const AUTO_SAVE_DEBOUNCE_MS = 600;

interface AutoSaveNoteFieldProps {
  coasterId: string;
  memberUid: string;
  savedNote: string;
  readOnly: boolean;
}

export default function AutoSaveNoteField({
  coasterId,
  memberUid,
  savedNote,
  readOnly,
}: AutoSaveNoteFieldProps) {
  const [draft, setDraft] = useState(savedNote);
  const [hasEdited, setHasEdited] = useState(false);

  const isMetaPending = useActionStatus((s) =>
    Boolean(s.pendingKeys[`meta:${coasterId}:${memberUid}`])
  );

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const draftRef = useRef(savedNote);
  const lastCommittedRef = useRef(savedNote.trim());

  const flushCommit = (rawValue: string) => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const trimmed = rawValue.trim();
    if (trimmed === lastCommittedRef.current) return;
    lastCommittedRef.current = trimmed;
    updateCreditMetaCommand({ coasterId, memberUid, notes: trimmed });
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
        const trimmed = draftRef.current.trim();
        if (trimmed !== lastCommittedRef.current) {
          lastCommittedRef.current = trimmed;
          updateCreditMetaCommand({ coasterId, memberUid, notes: trimmed });
        }
      }
    };
  }, [coasterId, memberUid]);

  if (readOnly) {
    return (
      <div className="space-y-1">
        <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          Notes
        </div>
        {savedNote ? (
          <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
            {savedNote}
          </p>
        ) : (
          <p className="text-[11px] text-slate-500 italic">No notes yet.</p>
        )}
      </div>
    );
  }

  const handleChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    const nextValue = event.target.value;
    setDraft(nextValue);
    setHasEdited(true);
    draftRef.current = nextValue;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      flushCommit(draftRef.current);
    }, AUTO_SAVE_DEBOUNCE_MS);
  };

  const isDirty = draft.trim() !== savedNote.trim();
  const statusLabel = isMetaPending
    ? 'Saving...'
    : hasEdited && !isDirty
      ? 'Saved'
      : '';

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={`note-${coasterId}-${memberUid}`}
          className="text-[10px] font-semibold uppercase tracking-wide text-slate-400"
        >
          Notes
        </label>
        {statusLabel && (
          <span
            className={`text-[10px] font-medium ${
              isMetaPending ? 'text-amber-300' : 'text-emerald-400'
            }`}
          >
            {statusLabel}
          </span>
        )}
      </div>
      <textarea
        id={`note-${coasterId}-${memberUid}`}
        name={`note-${coasterId}-${memberUid}`}
        value={draft}
        onChange={handleChange}
        onBlur={() => flushCommit(draft)}
        rows={2}
        placeholder="Row preference, smoothness, memories..."
        className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 resize-y"
      />
    </div>
  );
}
