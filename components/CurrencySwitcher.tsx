'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Coins } from 'lucide-react';
import { useSiteCurrency } from '@/lib/currency';

/**
 * Website currency picker. Prices on the site are shown in the chosen
 * currency using the rates from Super Admin → Currency Settings.
 */
export default function CurrencySwitcher() {
  const { currencies, currency, select } = useSiteCurrency();
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={boxRef} className="relative notranslate" translate="no">
      <button
        className="language-button cursor-pointer"
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        title="Change currency"
      >
        <Coins size={16} /> {currency.code} <ChevronDown size={14} />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-64 bg-white border border-slate-200 rounded-2xl shadow-xl z-[60] overflow-hidden">
          <p className="px-4 pt-3 pb-2 m-0 text-[10.5px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100">
            Show prices in
          </p>
          <ul role="listbox" className="max-h-72 overflow-y-auto list-none m-0 p-1.5">
            {currencies.map((item) => {
              const selected = item.code === currency.code;
              return (
                <li key={item.code}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      select(item.code);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left border-0 cursor-pointer transition-colors ${
                      selected ? 'bg-blue-50 text-[#0b4da2]' : 'bg-transparent text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="w-9 shrink-0 text-[11px] font-extrabold">{item.code}</span>
                      <span className="text-xs truncate">{item.name}</span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0 text-[11px] text-slate-400">
                      {item.symbol}
                      {selected && <Check size={14} className="text-[#0b4da2]" />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {currencies.length <= 1 && (
            <p className="px-4 py-2.5 m-0 text-[11px] text-slate-400 border-t border-slate-100">More currencies coming soon.</p>
          )}
        </div>
      )}
    </div>
  );
}
