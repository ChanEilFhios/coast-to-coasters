import { Sparkles, X } from 'lucide-react';

interface DockedAiDrawerProps {
  open: boolean;
  onClose: () => void;
}

export default function DockedAiDrawer({ open, onClose }: DockedAiDrawerProps) {
  return (
    <aside
      inert={!open}
      className={`hidden md:flex flex-col h-full min-w-0 min-h-0 overflow-hidden transition-colors duration-200 ${
        open
          ? 'border-l border-blue-500/35 bg-gradient-to-b from-blue-950/90 via-slate-900 to-slate-950'
          : 'border-l-0 bg-transparent'
      }`}
    >
      <div
        className={`w-full min-w-[18rem] lg:w-[22rem] h-full flex flex-col transition-all duration-200 ease-out ${
          open
            ? 'opacity-100 translate-x-0'
            : 'opacity-0 translate-x-4 pointer-events-none'
        }`}
      >
        <div className="shrink-0 px-4 py-3 border-b border-blue-500/20 bg-blue-950/60 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-blue-700 text-blue-100 flex items-center justify-center shrink-0 shadow-sm">
              <Sparkles className="w-4 h-4" />
            </span>
            <h2 className="text-sm font-bold text-blue-100 truncate">AI Co-Planner</h2>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onClose();
            }}
            aria-label="Close AI Co-Planner"
            title="Close AI Co-Planner"
            className="min-h-8 min-w-8 rounded-lg flex items-center justify-center text-blue-200/80 hover:text-white hover:bg-blue-900/60 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
          <p className="text-xs md:text-sm text-blue-100/80 leading-relaxed">
            Context-aware Gemini assistant ready for Slice 4A/4B wiring.
          </p>
          <p className="text-xs text-slate-400 leading-relaxed">
            Sees your active park, road-trip loop, and season passes automatically without copy-paste context.
          </p>
        </div>
      </div>
    </aside>
  );
}
