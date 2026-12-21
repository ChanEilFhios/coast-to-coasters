import { ChevronDown, ChevronRight } from 'lucide-react';

interface ParkInfoAccordionRowProps {
  title: string;
  preview: string;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

export default function ParkInfoAccordionRow({
  title,
  preview,
  isOpen,
  onToggle,
  children,
}: ParkInfoAccordionRowProps) {
  return (
    <div className="min-w-0">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onToggle}
        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left hover:bg-slate-800/35 transition-colors cursor-pointer min-w-0"
      >
        <span className="inline-flex items-center gap-1.5 min-w-0">
          {isOpen ? (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
          )}
          <span className="text-xs font-semibold text-slate-100 truncate">{title}</span>
        </span>
        {preview && (
          <span className="text-[11px] text-slate-400 truncate shrink-0 max-w-[45%]">
            {preview}
          </span>
        )}
      </button>
      {isOpen && <div className="px-3 pb-3 pt-1">{children}</div>}
    </div>
  );
}
