// The site's two languages live at two addresses: English at the root
// (/projects/27), Arabic under /ar (/ar/projects/27). The address decides the
// language — not a choice remembered in the browser — so every page has one
// stable URL per language that search engines can index and people can share.
// The dashboard (/admin) is outside this scheme and keeps its own toggle.
//
// The old articles (/blog/<slug>) exist in Arabic only, so they read as Arabic.

export const DEFAULT_LANG = 'en';
export const PREFIXED_LANG = 'ar';
const PREFIX = `/${PREFIXED_LANG}`;

export const isAdminPath = (p) => p === '/admin' || p.startsWith('/admin/');
const isPrefixed = (p) => p === PREFIX || p.startsWith(`${PREFIX}/`) || p.startsWith(`${PREFIX}?`) || p.startsWith(`${PREFIX}#`);
const isArabicOnly = (p) => p.startsWith('/blog/');
export const langOfPath = (p) => (isPrefixed(p) || isArabicOnly(p) ? PREFIXED_LANG : DEFAULT_LANG);

// The root (English) form of a path: "/ar/projects" → "/projects", "/ar" → "/".
export const stripLang = (p) => {
  if (!isPrefixed(p)) return p;
  const rest = p.slice(PREFIX.length);
  if (!rest) return '/';
  return rest.startsWith('/') ? rest : `/${rest}`;
};

// A site path in the given language. Leaves alone anything that is not an
// absolute site path (anchors, external links), the dashboard and the
// Arabic-only articles.
export const withLang = (to, lang) => {
  if (typeof to !== 'string' || !to.startsWith('/') || to.startsWith('//') || isAdminPath(to) || isArabicOnly(to)) return to;
  const base = stripLang(to);
  if (lang !== PREFIXED_LANG) return base;
  if (base === '/') return PREFIX;
  if (base.startsWith('/#') || base.startsWith('/?')) return `${PREFIX}${base.slice(1)}`;
  return `${PREFIX}${base}`;
};

export const isHomePath = (p) => stripLang(p) === '/' || p === `${PREFIX}/`;
