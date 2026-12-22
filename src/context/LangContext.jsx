import { createContext, useContext, useState, useEffect } from 'react';
import { isAdminPath, langOfPath } from '../utils/locale';

// The public site's language comes from its address (utils/locale): /ar/… is
// Arabic, the rest English. The dashboard keeps the language it last used.
const initialLang = () => {
  try {
    const p = window.location.pathname;
    if (isAdminPath(p)) return localStorage.getItem('lang') || 'ar';
    return langOfPath(p);
  } catch { return 'en'; }
};

try {
  const l = initialLang();
  document.documentElement.lang = l;
  document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
} catch { /* no document (SSR/tests) — the language still applies in memory */ }

const LangContext = createContext(null);

export const LangProvider = ({ children }) => {
  const [lang, setLang] = useState(initialLang);

  useEffect(() => {
    try { if (isAdminPath(window.location.pathname)) localStorage.setItem('lang', lang); } catch { /* storage blocked */ }
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  return (
    <LangContext.Provider value={{ lang, setLang }}>
      {children}
    </LangContext.Provider>
  );
};

export const useLang = () => {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error('useLang must be used within a LangProvider');
  return ctx;
};
