import { Plus, X } from 'lucide-react';
import { useState } from 'react';

interface BrandBlacklistFieldProps {
  brands: string[];
  canWrite: boolean;
  onChange: (next: string[]) => void;
}

export default function BrandBlacklistField({
  brands,
  canWrite,
  onChange,
}: BrandBlacklistFieldProps) {
  const [newBrand, setNewBrand] = useState('');

  const handleAdd = () => {
    const trimmed = newBrand.trim();
    if (!trimmed) return;
    if (brands.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      setNewBrand('');
      return;
    }
    onChange([...brands, trimmed]);
    setNewBrand('');
  };

  return (
    <div className="space-y-2">
      <div className="text-[11px] font-medium text-slate-300">Brand Exclusions</div>
      <div className="flex flex-wrap items-center gap-1.5">
        {brands.map((brand) => (
          <span
            key={brand}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-slate-950 border border-slate-700 text-xs text-slate-200"
          >
            <span>{brand}</span>
            <button
              type="button"
              disabled={!canWrite}
              aria-label={`Remove ${brand}`}
              onClick={() => onChange(brands.filter((item) => item !== brand))}
              className="p-1 -m-0.5 text-slate-400 hover:text-rose-300 cursor-pointer disabled:opacity-40"
            >
              <X className="w-3 h-3" aria-hidden="true" />
            </button>
          </span>
        ))}
        <div className="flex items-center gap-1.5">
          <input
            id="brand-exclusion-input"
            name="brandExclusion"
            type="text"
            value={newBrand}
            onChange={(e) => setNewBrand(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAdd();
              }
            }}
            disabled={!canWrite}
            placeholder="Add brand..."
            aria-label="Add excluded brand"
            className="w-36 rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 disabled:opacity-50"
          />
          <button
            type="button"
            onClick={handleAdd}
            disabled={!canWrite || !newBrand.trim()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add</span>
          </button>
        </div>
      </div>
    </div>
  );
}
