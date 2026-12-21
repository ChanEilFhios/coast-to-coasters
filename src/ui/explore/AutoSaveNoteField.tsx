import { useEffect, useRef, useState } from 'react';
import { getActionStatusSnapshot, useActionStatus } from '../../state/actions/actionStatusStore';
import { updateCreditMetaCommand } from '../../state/actions/domainActions';

const AUTO_SAVE_DEBOUNCE_MS = 600;
const RETRY_PENDING_MS = 300;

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
  const [localDraft, setLocalDraft] = useState<string | null>(null);
  const [hasEdited, setHasEdited] = useState(false);

  const pendingKey = `meta:notes:${coasterId}:${memberUid}`;
  const isMetaPending = useActionStatus((s) => Boolean(s.pendingKeys[pendingKey]));

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const draftRef = useRef<string | null>(null);
  const savedNoteRef = useRef(savedNote);

  useEffect(() => {
    savedNoteRef.current = savedNote;
  }, [savedNote]);

  const displayedValue = localDraft ?? savedNote;

  const attemptCommit = (allowRetry: boolean) => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const pendingDraft = draftRef.current;
    if (pendingDraft === null) return;
    const trimmed = pendingDraft.trim();
    if (trimmed === savedNoteRef.current.trim()) {
      draftRef.current = null;
      setLocalDraft(null);
      return;
    }
    if (getActionStatusSnapshot().pendingKeys[pendingKey]) {
      if (allowRetry) {
        timerRef.current = setTimeout(() => attemptCommit(true), RETRY_PENDING_MS);
      }
      return;
    }
    updateCreditMetaCommand({ coasterId, memberUid, notes: trimmed });
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      const pendingDraft = draftRef.current;
      if (pendingDraft !== null && pendingDraft.trim() !== savedNoteRef.current.trim()) {
        updateCreditMetaCommand({ coasterId, memberUid, notes: pendingDraft.trim() });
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
    setLocalDraft(nextValue);
    setHasEdited(true);
    draftRef.current = nextValue;

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => attemptCommit(true), AUTO_SAVE_DEBOUNCE_MS);
  };

  const isDirty = displayedValue.trim() !== savedNote.trim();
  const statusLabel = isMetaPending ? 'Saving...' : hasEdited && !isDirty ? 'Saved' : '';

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
        value={displayedValue}
        onChange={handleChange}
        onBlur={() => attemptCommit(true)}
        rows={2}
        placeholder="Row preference, smoothness, memories..."
        className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 resize-y"
      />
    </div>
  );
}
