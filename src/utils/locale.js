// The site's two languages live at two addresses: Arabic at the root
// (/projects/27), English under /en (/en/projects/27). The address decides the
// language — not a choice remembered in the browser — so every page has one
// stable URL per language that search engines can index and people can share.
// The dashboard (/admin) is outside this scheme and keeps its own toggle.

export const isAdminPath = (p) => p === '/admin' || p.startsWith('/admin/');
export const isEnPath = (p) => p === '/en' || p.startsWith('/en/') || p.startsWith('/en?') || p.startsWith('/en#');
export const langOfPath = (p) => (isEnPath(p) ? 'en' : 'ar');

// The Arabic (root) form of a path: "/en/projects" → "/projects", "/en" → "/".
export const stripLang = (p) => {
  if (!isEnPath(p)) return p;
  const rest = p.slice(3);
  if (!rest) return '/';
  return rest.startsWith('/') ? rest : `/${rest}`;
};

// A site path in the given language. Leaves alone anything that is not an
// absolute site path (anchors, external links) and the dashboard.
export const withLang = (to, lang) => {
  if (typeof to !== 'string' || !to.startsWith('/') || to.startsWith('//') || isAdminPath(to)) return to;
  const base = stripLang(to);
  if (lang !== 'en') return base;
  if (base === '/') return '/en';
  if (base.startsWith('/#') || base.startsWith('/?')) return `/en${base.slice(1)}`;
  return `/en${base}`;
};
