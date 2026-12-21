import { Check, Moon, Sun, X } from 'lucide-react';
import type { GroupedRideDateRow } from '../../domain/parkStrategy';
import type { TimeOfDay } from '../../domain/types';
import { useActionStatus } from '../../state/actions/actionStatusStore';
import {
  logCreditCommand,
  removeCreditRideCommand,
} from '../../state/actions/domainActions';

interface RideDateTableProps {
  coasterId: string;
  memberUid: string;
  rows: GroupedRideDateRow[];
  readOnly: boolean;
}

function RideTimeToggle({
  coasterId,
  memberUid,
  date,
  timeOfDay,
  checked,
  readOnly,
}: {
  coasterId: string;
  memberUid: string;
  date: string;
  timeOfDay: TimeOfDay;
  checked: boolean;
  readOnly: boolean;
}) {
  const addKey = `credit:${coasterId}:${memberUid}:${date}:${timeOfDay}`;
  const removeKey = `credit-remove:${coasterId}:${memberUid}:${date}:${timeOfDay}`;
  const isCellPending = useActionStatus(
    (s) => Boolean(s.pendingKeys[addKey]) || Boolean(s.pendingKeys[removeKey])
  );

  const label = timeOfDay === 'night' ? 'Night' : 'Day';
  const handleToggle = () => {
    if (readOnly || isCellPending) return;
    if (checked) {
      removeCreditRideCommand({ coasterId, memberUid, date, timeOfDay });
    } else {
      logCreditCommand({ coasterId, memberUids: [memberUid], date, timeOfDay });
    }
  };

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={`${label} ride on ${date}`}
      disabled={readOnly || isCellPending}
      onClick={handleToggle}
      className={`w-5 h-5 rounded border inline-flex items-center justify-center transition-colors ${
        readOnly ? 'cursor-default' : 'cursor-pointer disabled:opacity-50'
      } ${
        checked
          ? timeOfDay === 'night'
            ? 'bg-indigo-500/30 border-indigo-400 text-indigo-200'
            : 'bg-amber-500/25 border-amber-400 text-amber-200'
          : 'bg-slate-950 border-slate-700 text-transparent hover:border-slate-500'
      }`}
    >
      <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />
    </button>
  );
}

export default function RideDateTable({
  coasterId,
  memberUid,
  rows,
  readOnly,
}: RideDateTableProps) {
  if (rows.length === 0) return null;

  const handleRemoveDate = (row: GroupedRideDateRow) => {
    if (readOnly) return;
    if (row.hasDay) {
      removeCreditRideCommand({
        coasterId,
        memberUid,
        date: row.date,
        timeOfDay: 'day',
      });
    }
    if (row.hasNight) {
      removeCreditRideCommand({
        coasterId,
        memberUid,
        date: row.date,
        timeOfDay: 'night',
      });
    }
  };

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950/70">
      <table className="w-full text-left border-collapse text-[11px]">
        <thead>
          <tr className="border-b border-slate-800 text-slate-400">
            <th scope="col" className="py-1.5 px-2.5 font-semibold">
              Date
            </th>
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
              <th scope="col" className="py-1.5 px-2 w-8">
                <span className="sr-only">Remove date</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/70">
          {rows.map((row) => (
            <tr key={row.date} className="hover:bg-slate-900/50">
              <td className="py-1.5 px-2.5 text-slate-200 font-medium tabular-nums whitespace-nowrap">
                {row.date}
              </td>
              <td className="py-1.5 px-2 text-center">
                <RideTimeToggle
                  coasterId={coasterId}
                  memberUid={memberUid}
                  date={row.date}
                  timeOfDay="day"
                  checked={row.hasDay}
                  readOnly={readOnly}
                />
              </td>
              <td className="py-1.5 px-2 text-center">
                <RideTimeToggle
                  coasterId={coasterId}
                  memberUid={memberUid}
                  date={row.date}
                  timeOfDay="night"
                  checked={row.hasNight}
                  readOnly={readOnly}
                />
              </td>
              {!readOnly && (
                <td className="py-1.5 px-2 text-center">
                  <button
                    type="button"
                    aria-label={`Remove all rides on ${row.date}`}
                    onClick={() => handleRemoveDate(row)}
                    className="p-0.5 rounded text-slate-500 hover:text-rose-300 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
