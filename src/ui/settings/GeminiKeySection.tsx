import { Eye, EyeOff, KeyRound, Save, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useActionStatus } from '../../state/actions/actionStatusStore';
import { updateHouseholdSettingsCommand } from '../../state/actions/domainActions';

interface GeminiKeySectionProps {
  storedKey: string;
  canWrite: boolean;
}

function maskKeyPreview(apiKey: string): string {
  if (apiKey.length <= 8) return '••••••••';
  return `${apiKey.slice(0, 4)}••••${apiKey.slice(-4)}`;
}

export default function GeminiKeySection({ storedKey, canWrite }: GeminiKeySectionProps) {
  const [keyDraft, setKeyDraft] = useState<string>('');
  const [showKey, setShowKey] = useState(false);
  const [confirmingClear, setConfirmingClear] = useState(false);

  const isSaving = useActionStatus((s) =>
    Object.keys(s.pendingKeys).some(
      (key) => key.startsWith('household:settings:') && key.includes('gemini_api_key')
    )
  );

  const hasSavedKey = storedKey.trim().length > 0;

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canWrite) return;
    const trimmed = keyDraft.trim();
    if (!trimmed) return;
    updateHouseholdSettingsCommand({ gemini_api_key: trimmed });
    setKeyDraft('');
    setShowKey(false);
  };

  const handleClear = () => {
    if (!canWrite) return;
    if (!confirmingClear) {
      setConfirmingClear(true);
      return;
    }
    updateHouseholdSettingsCommand({ gemini_api_key: '' });
    setKeyDraft('');
    setConfirmingClear(false);
  };

  return (
    <section
      aria-label="Gemini API Key"
      className="bg-slate-900/75 border border-slate-800 rounded-2xl p-4 space-y-3 min-w-0"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1 min-w-0">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span>Gemini API Key (BYOK)</span>
          </h3>
          <p className="text-xs text-slate-400">
            Stored once on your protected household document for Slice 4A/4B AI co-planning.
          </p>
        </div>
        <span
          className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold shrink-0 ${
            hasSavedKey
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
              : 'bg-slate-800 border-slate-700 text-slate-400'
          }`}
        >
          {hasSavedKey ? `Saved (${maskKeyPreview(storedKey)})` : 'Not set'}
        </span>
      </div>

      <form onSubmit={handleSave} className="space-y-2.5">
        <div className="flex items-center gap-2">
          <input
            id="gemini-api-key"
            name="geminiApiKey"
            type={showKey ? 'text' : 'password'}
            value={keyDraft}
            onChange={(e) => setKeyDraft(e.target.value)}
            disabled={!canWrite}
            autoComplete="off"
            placeholder={hasSavedKey ? 'Enter new key to replace...' : 'AIza...'}
            aria-label="Gemini API key"
            className="flex-1 min-w-0 rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 disabled:opacity-50 disabled:cursor-not-allowed font-mono"
          />
          <button
            type="button"
            onClick={() => setShowKey((prev) => !prev)}
            disabled={!canWrite}
            aria-label={showKey ? 'Hide API key' : 'Show API key'}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
          >
            {showKey ? (
              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleClear}
              disabled={!canWrite || !hasSavedKey || isSaving}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                confirmingClear
                  ? 'bg-rose-600 hover:bg-rose-500 border-rose-500 text-white font-semibold'
                  : 'bg-slate-800 hover:bg-rose-950/70 border-slate-700 hover:border-rose-500/40 text-slate-300 hover:text-rose-200'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{confirmingClear ? 'Confirm Clear' : 'Clear Key'}</span>
            </button>
            {confirmingClear && (
              <button
                type="button"
                onClick={() => setConfirmingClear(false)}
                className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={!canWrite || !keyDraft.trim() || isSaving}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{isSaving ? 'Saving...' : 'Save Key'}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
