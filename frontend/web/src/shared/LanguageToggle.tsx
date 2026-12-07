import React, { useState, useRef, useEffect } from 'react';
import { Globe, ChevronDown, Check } from 'lucide-react';
import { useI18n } from '../core/i18n/I18nContext';

export const LanguageToggle: React.FC = () => {
  const { lang, setLang } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Chọn ngôn ngữ / Select language"
        className="h-9 px-2.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer transition"
      >
        <Globe className="h-3.5 w-3.5 text-slate-500" />
        <span className="uppercase font-semibold">{lang}</span>
        <ChevronDown className={`h-3 w-3 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 mt-1.5 w-40 rounded-xl bg-white border border-slate-200 shadow-lg py-1 z-50">
          <button
            type="button"
            onClick={() => {
              setLang('vi');
              setOpen(false);
            }}
            className="w-full px-3 py-2 text-left text-xs font-medium text-slate-800 hover:bg-slate-50 flex items-center justify-between cursor-pointer"
          >
            <span>Tiếng Việt (VI)</span>
            {lang === 'vi' && <Check className="h-3.5 w-3.5 text-blue-700" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setLang('en');
              setOpen(false);
            }}
            className="w-full px-3 py-2 text-left text-xs font-medium text-slate-800 hover:bg-slate-50 flex items-center justify-between cursor-pointer"
          >
            <span>English (EN)</span>
            {lang === 'en' && <Check className="h-3.5 w-3.5 text-blue-700" />}
          </button>
        </div>
      )}
    </div>
  );
};
