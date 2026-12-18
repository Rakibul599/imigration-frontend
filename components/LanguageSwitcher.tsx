'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Globe2, Search } from 'lucide-react';

/**
 * Website language picker. Translation is done by Google Translate, which
 * translates the whole page (including content saved from Super Admin).
 */

// Every language the Google Translate website widget supports.
const LANGUAGE_CODES = [
  'en', 'af', 'sq', 'am', 'ar', 'hy', 'as', 'ay', 'az', 'bm', 'eu', 'be', 'bn', 'bho', 'bs', 'bg', 'ca', 'ceb',
  'ny', 'zh-CN', 'zh-TW', 'co', 'hr', 'cs', 'da', 'dv', 'doi', 'nl', 'eo', 'et', 'ee', 'tl', 'fi', 'fr', 'fy',
  'gl', 'ka', 'de', 'el', 'gn', 'gu', 'ht', 'ha', 'haw', 'iw', 'hi', 'hmn', 'hu', 'is', 'ig', 'ilo', 'id', 'ga',
  'it', 'ja', 'jw', 'kn', 'kk', 'km', 'rw', 'gom', 'ko', 'kri', 'ku', 'ckb', 'ky', 'lo', 'la', 'lv', 'ln', 'lt',
  'lg', 'lb', 'mk', 'mai', 'mg', 'ms', 'ml', 'mt', 'mi', 'mr', 'mni-Mtei', 'lus', 'mn', 'my', 'ne', 'no', 'or',
  'om', 'ps', 'fa', 'pl', 'pt', 'pa', 'qu', 'ro', 'ru', 'sm', 'sa', 'gd', 'nso', 'sr', 'st', 'sn', 'sd', 'si',
  'sk', 'sl', 'so', 'es', 'su', 'sw', 'sv', 'tg', 'ta', 'tt', 'te', 'th', 'ti', 'ts', 'tr', 'tk', 'ak', 'uk',
  'ur', 'ug', 'uz', 'vi', 'cy', 'xh', 'yi', 'yo', 'zu',
];

// Google uses a few old or custom codes; these are their standard equivalents for naming.
const NAME_CODE: Record<string, string> = { iw: 'he', jw: 'jv', 'mni-Mtei': 'mni', 'zh-CN': 'zh-Hans', 'zh-TW': 'zh-Hant' };
const FALLBACK_NAMES: Record<string, string> = {
  bho: 'Bhojpuri', doi: 'Dogri', gom: 'Konkani', ilo: 'Ilocano', kri: 'Krio', lus: 'Mizo', 'mni-Mtei': 'Meiteilon (Manipuri)',
  nso: 'Sepedi', ckb: 'Kurdish (Sorani)', ku: 'Kurdish (Kurmanji)', hmn: 'Hmong', haw: 'Hawaiian', ceb: 'Cebuano',
};

interface LanguageOption {
  code: string;
  english: string;
  native: string;
}

function buildLanguageOptions(): LanguageOption[] {
  let english: Intl.DisplayNames | null = null;
  try {
    english = new Intl.DisplayNames(['en'], { type: 'language' });
  } catch {}

  const options = LANGUAGE_CODES.map((code) => {
    const nameCode = NAME_CODE[code] || code;
    let englishName = FALLBACK_NAMES[code] || code;
    let nativeName = '';
    try {
      const found = english?.of(nameCode);
      if (found && found !== nameCode && !FALLBACK_NAMES[code]) englishName = found;
    } catch {}
    try {
      const found = new Intl.DisplayNames([nameCode], { type: 'language' }).of(nameCode);
      if (found && found !== nameCode && found.toLowerCase() !== englishName.toLowerCase()) nativeName = found;
    } catch {}
    return { code, english: englishName, native: nativeName };
  });

  const [first, ...rest] = options; // keep English first
  return [first, ...rest.sort((a, b) => a.english.localeCompare(b.english))];
}

function readCurrentLanguage(): string {
  const match = document.cookie.match(/(?:^|;\s*)googtrans=([^;]*)/);
  const value = match ? decodeURIComponent(match[1]) : '';
  const code = value.split('/')[2];
  return code && LANGUAGE_CODES.includes(code) ? code : 'en';
}

function cookieDomains(): string[] {
  const host = window.location.hostname;
  const parts = host.split('.');
  const domains = [''];
  if (parts.length > 1 && !/^\d+$/.test(parts[parts.length - 1])) {
    domains.push(host, `.${parts.slice(-2).join('.')}`);
  }
  return domains;
}

function writeLanguageCookie(code: string) {
  const expired = 'Thu, 01 Jan 1970 00:00:00 GMT';
  cookieDomains().forEach((domain) => {
    const domainPart = domain ? `; domain=${domain}` : '';
    if (code === 'en') {
      document.cookie = `googtrans=; expires=${expired}; path=/${domainPart}`;
    } else {
      document.cookie = `googtrans=/en/${code}; path=/${domainPart}`;
    }
  });
}

declare global {
  interface Window {
    google?: any;
    googleTranslateElementInit?: () => void;
    __accoTranslatePatched?: boolean;
  }
}

/**
 * Google Translate edits text nodes that React also manages; without this,
 * React can crash when it later removes or moves one of those nodes.
 */
function patchDomForTranslation() {
  if (window.__accoTranslatePatched || typeof Node === 'undefined') return;
  window.__accoTranslatePatched = true;

  const originalRemoveChild = Node.prototype.removeChild;
  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child.parentNode !== this) return child;
    return originalRemoveChild.call(this, child) as T;
  };

  const originalInsertBefore = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function <T extends Node>(this: Node, newNode: T, referenceNode: Node | null): T {
    if (referenceNode && referenceNode.parentNode !== this) return newNode;
    return originalInsertBefore.call(this, newNode, referenceNode) as T;
  };
}

function loadGoogleTranslate() {
  if (document.getElementById('google-translate-script')) return;

  patchDomForTranslation();

  let holder = document.getElementById('google_translate_element');
  if (!holder) {
    holder = document.createElement('div');
    holder.id = 'google_translate_element';
    holder.style.display = 'none';
    document.body.appendChild(holder);
  }

  window.googleTranslateElementInit = () => {
    if (!window.google?.translate?.TranslateElement) return;
    new window.google.translate.TranslateElement({ pageLanguage: 'en', autoDisplay: false }, 'google_translate_element');
  };

  const script = document.createElement('script');
  script.id = 'google-translate-script';
  script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
  script.async = true;
  document.body.appendChild(script);
}

interface LanguageSwitcherProps {
  /** 'strip' = compact text button for the dark top bar of the admin panels. */
  variant?: 'navbar' | 'strip';
}

export default function LanguageSwitcher({ variant = 'navbar' }: LanguageSwitcherProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [current, setCurrent] = useState('en');
  const [options, setOptions] = useState<LanguageOption[]>([]);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setOptions(buildLanguageOptions());
    const code = readCurrentLanguage();
    setCurrent(code);
    // Only load Google's script when a language other than English is in use or chosen.
    if (code !== 'en') loadGoogleTranslate();
  }, []);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => searchRef.current?.focus(), 0);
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) => o.english.toLowerCase().includes(q) || o.native.toLowerCase().includes(q) || o.code.toLowerCase() === q
    );
  }, [options, query]);

  const choose = (code: string) => {
    setOpen(false);
    setQuery('');
    if (code === current) return;

    writeLanguageCookie(code);
    setCurrent(code);

    if (code === 'en') {
      // Restore the original page.
      window.location.reload();
      return;
    }

    const combo = document.querySelector<HTMLSelectElement>('select.goog-te-combo');
    if (combo) {
      combo.value = code;
      combo.dispatchEvent(new Event('change'));
    } else {
      // Google's script reads the cookie on load and translates the page.
      window.location.reload();
    }
  };

  const currentLabel = current === 'en' ? 'EN' : current.split('-')[0].toUpperCase();

  return (
    <div ref={boxRef} className="relative notranslate" translate="no">
      <button
        className={
          variant === 'strip'
            ? 'inline-flex items-center gap-1 text-sky-200 hover:text-white font-semibold transition-colors bg-transparent border-0 cursor-pointer text-xs p-0'
            : 'language-button cursor-pointer'
        }
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        title="Change language"
      >
        <Globe2 size={variant === 'strip' ? 12 : 16} /> {currentLabel} <ChevronDown size={variant === 'strip' ? 11 : 14} />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-72 text-left normal-case tracking-normal bg-white border border-slate-200 rounded-2xl shadow-xl z-[60] overflow-hidden">
          <div className="p-2.5 border-b border-slate-100">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search language..."
                className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 outline-none focus:border-[#0b4da2] focus:bg-white"
              />
            </div>
          </div>
          <ul role="listbox" className="max-h-72 overflow-y-auto list-none m-0 p-1.5">
            {filtered.length === 0 && <li className="px-3 py-4 text-center text-xs text-slate-400">No language found</li>}
            {filtered.map((option) => {
              const selected = option.code === current;
              return (
                <li key={option.code}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => choose(option.code)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left border-0 cursor-pointer transition-colors ${
                      selected ? 'bg-blue-50 text-[#0b4da2]' : 'bg-transparent text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block text-xs font-bold truncate">{option.english}</span>
                      {option.native && <span className="block text-[11px] text-slate-400 truncate">{option.native}</span>}
                    </span>
                    {selected && <Check size={14} className="shrink-0" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
