import { Check, Moon, Sun, X } from 'lucide-react';
import { useState } from 'react';
import {
  formatLocalDateIso,
  orderRideDateRows,
  type GroupedRideDateRow,
} from '../../domain/parkStrategy';
import type { TimeOfDay } from '../../domain/types';
import { useActionStatus } from '../../state/actions/actionStatusStore';
import { toggleRideDateCommand } from '../../state/actions/domainActions';

const COMPLETE_DATE_RE = /^(19\d{2}|20\d{2})-\d{2}-\d{2}$/;

interface RideDateTableProps {
  coasterId: string;
  memberUid: string;
  rows: GroupedRideDateRow[];
  readOnly: boolean;
}

function RideDateRow({
  coasterId,
  memberUid,
  row,
  readOnly,
  onRemove,
}: {
  coasterId: string;
  memberUid: string;
  row: GroupedRideDateRow;
  readOnly: boolean;
  onRemove: (row: GroupedRideDateRow) => void;
}) {
  const rowKey = `ride-date:${coasterId}:${memberUid}:${row.date}`;
  const isRowPending = useActionStatus((s) => Boolean(s.pendingKeys[rowKey]));

  const toggleTime = (timeOfDay: 'day' | 'night') => {
    if (readOnly || isRowPending) return;
    const checked = timeOfDay === 'day' ? row.hasDay : row.hasNight;
    const otherChecked = timeOfDay === 'day' ? row.hasNight : row.hasDay;
    const add: TimeOfDay[] = [];
    const remove: TimeOfDay[] = [];
    if (checked) {
      if (!otherChecked) add.push('unspecified');
      remove.push(timeOfDay);
    } else {
      add.push(timeOfDay);
      if (row.hasUnspecified) remove.push('unspecified');
    }
    toggleRideDateCommand({ coasterId, memberUid, date: row.date, add, remove });
  };

  return (
    <tr className="hover:bg-slate-900/50">
      <td className="py-1.5 px-2.5 text-slate-200 font-medium tabular-nums whitespace-nowrap">
        {row.date}
      </td>
      <td className="py-1.5 px-2 text-center">
        <button
          type="button"
          role="checkbox"
          aria-checked={row.hasDay}
          aria-label={`Day ride on ${row.date}`}
          disabled={readOnly || isRowPending}
          onClick={() => toggleTime('day')}
          className={`w-6 h-6 rounded border inline-flex items-center justify-center transition-colors ${
            readOnly ? 'cursor-default' : 'cursor-pointer disabled:opacity-50'
          } ${
            row.hasDay
              ? 'bg-amber-500/25 border-amber-400 text-amber-200'
              : 'bg-slate-950 border-slate-700 text-transparent hover:border-slate-500'
          }`}
        >
          <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
        </button>
      </td>
      <td className="py-1.5 px-2 text-center">
        <button
          type="button"
          role="checkbox"
          aria-checked={row.hasNight}
          aria-label={`Night ride on ${row.date}`}
          disabled={readOnly || isRowPending}
          onClick={() => toggleTime('night')}
          className={`w-6 h-6 rounded border inline-flex items-center justify-center transition-colors ${
            readOnly ? 'cursor-default' : 'cursor-pointer disabled:opacity-50'
          } ${
            row.hasNight
              ? 'bg-indigo-500/30 border-indigo-400 text-indigo-200'
              : 'bg-slate-950 border-slate-700 text-transparent hover:border-slate-500'
          }`}
        >
          <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
        </button>
      </td>
      {!readOnly && (
        <td className="py-1 px-1 text-center">
          <button
            type="button"
            disabled={isRowPending}
            aria-label={`Remove all rides on ${row.date}`}
            onClick={() => onRemove(row)}
            className="p-1.5 rounded text-slate-500 hover:text-rose-300 cursor-pointer disabled:opacity-40"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </td>
      )}
    </tr>
  );
}

export default function RideDateTable({
  coasterId,
  memberUid,
  rows,
  readOnly,
}: RideDateTableProps) {
  const [blankDate, setBlankDate] = useState('');
  const [pinnedDates, setPinnedDates] = useState<string[]>([]);

  if (readOnly && rows.length === 0) {
    return <p className="text-[11px] text-slate-500 italic">No rides logged yet.</p>;
  }

  const orderedRows = orderRideDateRows(rows, pinnedDates);
  const hasValidBlankDate = COMPLETE_DATE_RE.test(blankDate);

  const pinDate = (date: string) => {
    setPinnedDates((prev) => [date, ...prev.filter((d) => d !== date)]);
  };

  const handleRemoveDate = (row: GroupedRideDateRow) => {
    if (readOnly) return;
    const remove: TimeOfDay[] = [];
    if (row.hasDay) remove.push('day');
    if (row.hasNight) remove.push('night');
    if (row.hasUnspecified) remove.push('unspecified');
    if (remove.length === 0) return;
    setPinnedDates((prev) => prev.filter((d) => d !== row.date));
    toggleRideDateCommand({ coasterId, memberUid, date: row.date, remove });
  };

  const commitBlankDate = (timeOfDay: TimeOfDay, targetDate: string) => {
    if (readOnly || !COMPLETE_DATE_RE.test(targetDate)) return;
    const existing = rows.find((r) => r.date === targetDate);
    if (!existing) pinDate(targetDate);

    if (timeOfDay === 'unspecified') {
      if (!existing) {
        toggleRideDateCommand({ coasterId, memberUid, date: targetDate, add: ['unspecified'] });
      }
    } else {
      const remove: TimeOfDay[] = existing?.hasUnspecified ? ['unspecified'] : [];
      toggleRideDateCommand({ coasterId, memberUid, date: targetDate, add: [timeOfDay], remove });
    }
    setBlankDate('');
  };

  const handleBlankCheck = (timeOfDay: 'day' | 'night') => {
    const targetDate = hasValidBlankDate ? blankDate : formatLocalDateIso();
    commitBlankDate(timeOfDay, targetDate);
  };

  const handleBlankDateKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commitBlankDate('unspecified', blankDate);
    } else if (event.key === 'Escape') {
      event.stopPropagation();
      setBlankDate('');
    }
  };

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950/70">
      <table className="w-full text-left border-collapse text-[11px]">
        <thead>
          <tr className="border-b border-slate-800 text-slate-400">
            <th scope="col" className="py-1.5 px-2.5 font-semibold">Date</th>
            <th scope="col" className="py-1.5 px-2 font-semibold text-center w-14">
              <span className="inline-flex items-center gap-1">
                <Sun className="w-3 h-3 text-amber-400 shrink-0" aria-hidden="true" />
                <span>Day</span>
              </span>
            </th>
            <th scope="col" className="py-1.5 px-2 font-semibold text-center w-16">
              <span className="inline-flex items-center gap-1">
                <Moon className="w-3 h-3 text-indigo-300 shrink-0" aria-hidden="true" />
                <span>Night</span>
              </span>
            </th>
            {!readOnly && (
              <th scope="col" className="py-1.5 px-2 w-9">
                <span className="sr-only">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/70">
          {!readOnly && (
            <tr className="bg-slate-900/45 border-b border-slate-700/80">
              <td className="py-1.5 px-2">
                <input
                  id={`new-ride-date-${coasterId}-${memberUid}`}
                  name={`new-ride-date-${coasterId}-${memberUid}`}
                  type="date"
                  value={blankDate}
                  onChange={(e) => setBlankDate(e.target.value)}
                  onKeyDown={handleBlankDateKeyDown}
                  aria-label="Add ride date"
                  className="rounded bg-slate-950/90 border border-slate-700/80 px-1.5 py-0.5 text-[11px] text-slate-200 outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 tabular-nums"
                />
              </td>
              <td className="py-1.5 px-2 text-center">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={false}
                  aria-label={hasValidBlankDate ? `Log day ride on ${blankDate}` : 'Log today day ride'}
                  title={hasValidBlankDate ? `Log ${blankDate} (Day)` : 'Log today (Day)'}
                  onClick={() => handleBlankCheck('day')}
                  className="w-6 h-6 rounded border border-dashed border-slate-600 hover:border-amber-400 bg-slate-950 text-transparent hover:text-amber-300/60 inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
                </button>
              </td>
              <td className="py-1.5 px-2 text-center">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={false}
                  aria-label={hasValidBlankDate ? `Log night ride on ${blankDate}` : 'Log today night ride'}
                  title={hasValidBlankDate ? `Log ${blankDate} (Night)` : 'Log today (Night)'}
                  onClick={() => handleBlankCheck('night')}
                  className="w-6 h-6 rounded border border-dashed border-slate-600 hover:border-indigo-400 bg-slate-950 text-transparent hover:text-indigo-300/60 inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
                </button>
              </td>
              <td className="py-1.5 px-1 text-center">
                {hasValidBlankDate && (
                  <button
                    type="button"
                    aria-label="Add ride date"
                    title="Add date (neither Day nor Night)"
                    onClick={() => commitBlankDate('unspecified', blankDate)}
                    className="p-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 inline-flex items-center justify-center cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
                  </button>
                )}
              </td>
            </tr>
          )}

          {orderedRows.map((row) => (
            <RideDateRow
              key={row.date}
              coasterId={coasterId}
              memberUid={memberUid}
              row={row}
              readOnly={readOnly}
              onRemove={handleRemoveDate}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
