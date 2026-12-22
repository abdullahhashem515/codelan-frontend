// Build-time SEO: per-page HTML for crawlers and link previews, and the sitemap.
//
// Why: this is a single-page app — every URL is served the same index.html and
// the page's real title, description and image are filled in by JavaScript.
// WhatsApp, Facebook, X and LinkedIn do not run JavaScript when building a link
// preview, so every shared link — an article, a project — showed the same
// generic title and no image. Search engines fare better but slower.
//
// After the bundle is written, this fetches the published content from the API
// and writes:
//   dist/index.html          — home tags filled from the admin's SEO settings
//   dist/blog/<slug>.html    — one per published article
//   dist/projects/<id>.html  — one per project
//   dist/privacy.html        — the privacy page's own title and text
//   dist/sitemap.xml         — every page, with last-modified dates
// .htaccess serves /blog/<slug> from blog/<slug>.html when it exists, so
// crawlers get the right tags and visitors get the same app as before.
//
// Limitation, by design of a static host: content added after a build has no
// page of its own until the next build (it still works — it falls back to the
// SPA — it just previews with the home tags). The full fix is the backend
// serving these tags itself; see the backend requirements document.
//
// Each page also carries its content as real HTML — the article, the project,
// the home page's services and links — inside #root, where React replaces it
// as soon as the app starts. Crawlers that do not run JavaScript (and those
// that index the raw HTML first, before rendering) used to find only a title
// and an empty <div>. The block is visually hidden, so a visitor never sees it
// flash before the app; it is the same content the app then shows.
//
// If the API is unreachable the build still succeeds: the home page keeps its
// fallback tags and the sitemap lists the home page only.

import fs from 'node:fs';
import path from 'node:path';
import { deriveExcerpt, parseArticle } from '../src/utils/articleText.js';
import { fromApiProject } from '../src/utils/project.js';
import { safeImg } from '../src/utils/safeUrl.js';
import { kindOf, WORK_KINDS, WORK_TABS } from '../src/utils/workKinds.js';
import { parseVideo, ytThumbFile } from '../src/utils/video.js';
import { FEATURED_IDS, featuredFields } from '../src/utils/featuredIds.js';
import { TRACKS, SHARED_FAQ } from '../src/content/services.js';
import { fromApiService, isActiveService, groupByTrack, worksFor } from '../src/utils/serviceModel.js';

export const SITE = 'https://codelanco.com';
const API = 'https://back-end.codelanco.com/api';
const DEFAULT_IMAGE = `${SITE}/og-image.png`;
const BRAND = 'كودلانكو';

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1).trim()}…` : t; };

const absolute = (url) => {
  const u = safeImg(url);
  if (!u) return DEFAULT_IMAGE;
  return u.startsWith('/') ? `${SITE}${u}` : u;
};

// Structured data (schema.org JSON-LD). A data block, never executed, so the
// CSP's script-src 'self' does not apply to it. Only facts the API holds are
// used — no ratings, prices or opening hours that nobody has confirmed. The
// social profiles (sameAs) are left out on purpose until the owner confirms
// them: the saved ones use the old "codelan" handle.
const jsonLd = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

const breadcrumb = (items) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })),
});

const organization = (settings, services) => {
  const org = {
    '@type': 'ProfessionalService',
    '@id': `${SITE}/#organization`,
    name: settings?.company_name || BRAND,
    alternateName: settings?.company_name_en || 'Codelanco',
    url: `${SITE}/`,
    description: settings?.description || undefined,
    logo: safeImg(settings?.logo_url) || `${SITE}/logo.png`,
    image: absolute(settings?.og_image),
    email: settings?.email || undefined,
    telephone: settings?.phone ? String(settings.phone).replace(/[^\d+]/g, '') : undefined,
    address: { '@type': 'PostalAddress', addressLocality: 'المكلا', addressRegion: 'حضرموت', addressCountry: 'YE' },
  };
  const active = services.filter(x => x.is_active !== false && x.is_active !== 0 && x.title);
  if (active.length) {
    org.hasOfferCatalog = {
      '@type': 'OfferCatalog',
      name: 'خدماتنا',
      itemListElement: active.map(x => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: x.title, description: x.description || undefined } })),
    };
  }
  return org;
};

const seoBlock = ({ title, description, url, image, type = 'website', published, schema, lang = 'ar', alternates }) => [
  `<title>${esc(title)}</title>`,
  `<meta name="description" content="${esc(description)}" />`,
  `<link rel="canonical" href="${esc(url)}" />`,
  // Each language names the other, and English is the default for everyone else.
  ...(alternates ? [
    `<link rel="alternate" hreflang="ar" href="${esc(alternates.ar)}" />`,
    `<link rel="alternate" hreflang="en" href="${esc(alternates.en)}" />`,
    `<link rel="alternate" hreflang="x-default" href="${esc(alternates.en)}" />`,
  ] : []),
  `<meta property="og:type" content="${type}" />`,
  `<meta property="og:site_name" content="${lang === 'en' ? 'Codelanco' : BRAND}" />`,
  `<meta property="og:locale" content="${lang === 'en' ? 'en_US' : 'ar_AR'}" />`,
  ...(alternates ? [`<meta property="og:locale:alternate" content="${lang === 'en' ? 'ar_AR' : 'en_US'}" />`] : []),
  `<meta property="og:title" content="${esc(title)}" />`,
  `<meta property="og:description" content="${esc(description)}" />`,
  `<meta property="og:url" content="${esc(url)}" />`,
  `<meta property="og:image" content="${esc(image)}" />`,
  ...(image === DEFAULT_IMAGE ? ['<meta property="og:image:width" content="1200" />', '<meta property="og:image:height" content="630" />'] : []),
  `<meta name="twitter:card" content="summary_large_image" />`,
  ...(published ? [`<meta property="article:published_time" content="${esc(published)}" />`] : []),
  ...(schema ? [jsonLd({ '@context': 'https://schema.org', '@graph': schema })] : []),
].join('\n    ');

const withSeo = (html, meta) => {
  const a = html.indexOf('<!--seo:start'), b = html.indexOf('<!--seo:end-->');
  if (a < 0 || b < 0) throw new Error('index.html is missing the <!--seo:start--> … <!--seo:end--> block');
  return html.slice(0, a) + seoBlock(meta) + html.slice(b + '<!--seo:end-->'.length);
};

// ── Content for crawlers ───────────────────────────────────────────────────
// Visually hidden (the standard screen-reader pattern), not display:none: it
// stays real, rendered text in the document.
const HIDDEN = 'position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0,0,0,0);border:0';
const withContent = (html, inner) => {
  if (!html.includes('<div id="root"></div>')) throw new Error('index.html is missing <div id="root"></div>');
  // A function, not a string, as the replacement: in a string, "$'", "$`" and
  // "$&" in the admin's text would be read as patterns and splice copies of the
  // page into it.
  return html.replace('<div id="root"></div>', () => `<div id="root"><div data-prerender style="${HIDDEN}">${inner}</div></div>`);
};

// Inline **bold** and `code` markers are display formatting; the text is what matters here.
const plain = (t) => esc(String(t ?? '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1'));

// An article body as HTML, block for block the way the article page renders it.
const bodyHtml = (rawBody) => parseArticle(rawBody).map((b) => {
  switch (b.type) {
    case 'h2': return `<h2>${plain(b.text)}</h2>`;
    case 'h3': return `<h3>${plain(b.text)}</h3>`;
    case 'ul': { const t = b.ordered ? 'ol' : 'ul'; return `<${t}>${b.items.map(i => `<li>${plain(i)}</li>`).join('')}</${t}>`; }
    case 'quote': return `<blockquote>${plain(b.text)}</blockquote>`;
    case 'code': return `<pre>${esc(b.text)}</pre>`;
    case 'table': return `<table>${b.head ? `<tr>${b.head.map(c => `<th>${plain(c)}</th>`).join('')}</tr>` : ''}${b.rows.map(r => `<tr>${r.map(c => `<td>${plain(c)}</td>`).join('')}</tr>`).join('')}</table>`;
    default: return `<p>${plain(b.text)}</p>`;
  }
}).join('');

const paragraphs = (text) => String(text ?? '').split(/\n+/).map(t => t.trim()).filter(Boolean).map(t => `<p>${esc(t)}</p>`).join('');

// The public settings and the hero's figures, embedded as a JSON data block
// (see src/utils/boot.js): the hero then paints in its final shape instead of
// growing when the API answers. '<' is escaped so the data can never close the
// script element it sits in.
const withBoot = (html, data) => {
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return html.replace('</head>', () => `    <script type="application/json" id="cl-boot">${json}</script>\n  </head>`);
};

// Copies of the YouTube thumbnails the site shows (src/utils/video.js): each
// video's own, and any cover that is a YouTube thumbnail. Returns the files it
// saved; one that fails is simply left on YouTube.
const copyThumbs = async (projects, outDir) => {
  const urls = new Set();
  for (const p of projects) {
    const v = parseVideo(p.video_url);
    if (v?.provider === 'youtube') urls.add(`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`);
    if (ytThumbFile(p.image_url)) urls.add(p.image_url);
  }
  const dir = path.join(outDir, 'thumbs');
  const saved = [];
  await Promise.all([...urls].map(async (url) => {
    try {
      const r = await fetch(url);
      const buf = Buffer.from(await r.arrayBuffer());
      // YouTube answers a missing size with a small grey placeholder.
      if (!r.ok || buf.length < 2048) return;
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, ytThumbFile(url)), buf);
      saved.push(ytThumbFile(url));
    } catch { /* stays on YouTube */ }
  }));
  return saved.sort();
};

const getJson = async (p) => {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await fetch(`${API}${p}`, { headers: { Accept: 'application/json' }, signal: ctrl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); }
};
const list = (j) => { const d = j?.data ?? j; return Array.isArray(d) ? d : (Array.isArray(d?.data) ? d.data : []); };
const day = (d) => { const t = new Date(d); return Number.isNaN(t.getTime()) ? null : t.toISOString().slice(0, 10); };

export const buildSeo = async (outDir) => {
  const indexPath = path.join(outDir, 'index.html');
  let shell = fs.readFileSync(indexPath, 'utf8');
  const urls = [{ loc: `${SITE}/`, priority: '1.0', changefreq: 'weekly' }];
  const report = { home: 'fallback tags', posts: 0, projects: 0, api: 'ok' };

  let settings = null, posts = [], projects = [], achievements = [], services = [], testimonials = null;
  try {
    [settings, posts, projects, achievements, services, testimonials] = await Promise.all([
      getJson('/settings').then(j => j?.data ?? null),
      getJson('/posts').then(list),
      getJson('/projects').then(list),
      getJson('/achievements').then(list).catch(() => []),
      getJson('/services').then(list).catch(() => []),
      // null when unreachable: the page then keeps the section and decides at runtime.
      getJson('/testimonials').then(list).catch(() => null),
    ]);
  } catch (e) {
    report.api = `unreachable (${e.message}) — fallbacks only`;
  }

  // Every page below is written from this shell, so all of them carry the
  // embedded data. Same list the hero shows: the first four, in admin order.
  if (settings || achievements.length) {
    // projectCount: the hero's "completed projects" figure follows the works
    // actually published, instead of a number typed once in the admin panel
    // (it said +10 while the portfolio showed 24).
    const active = projects.filter(p => !p.status || p.status === 'active');
    const projectCount = active.length;
    // "Fields of work": how many kinds of work are published (web, mobile,
    // motion, networks…), shown in place of the years-of-experience figure.
    const workKindCount = new Set(active.map(p => kindOf(p.project_type ?? p.type))).size;
    // The first screen's works, in the owner's order (src/utils/featuredWork.js).
    const featured = FEATURED_IDS.map(id => active.find(p => p.id === id)).filter(Boolean).map(featuredFields);
    const testimonialCount = Array.isArray(testimonials) ? testimonials.length : undefined;
    const thumbs = await copyThumbs(active, outDir);
    report.thumbs = thumbs.length;
    shell = withBoot(shell, { settings, achievements: achievements.slice(0, 4), projectCount, workKindCount, featured, testimonialCount, thumbs });
    fs.writeFileSync(indexPath, shell);
    report.boot = `settings ${settings ? 'yes' : 'no'}, ${achievements.slice(0, 4).length} figures`;
  }

  // ── Pages, in both languages ───────────────────────────────────────────────
  // English at the root, Arabic under /ar (src/utils/locale.js). Every page
  // names its other-language twin (hreflang), and so does the sitemap.
  // index.html itself is English; the Arabic pages swap its <html> attributes.
  const shellEn = shell;
  const shellAr = shell.replace('<html lang="en" dir="ltr">', '<html lang="ar" dir="rtl">');
  if (shellAr === shellEn) throw new Error('index.html must open with <html lang="en" dir="ltr">');
  const BRAND_EN = settings?.company_name_en || 'Codelanco';
  const brandOf = (lang) => (lang === 'en' ? BRAND_EN : BRAND);
  const at = (lang, p) => (lang === 'ar' ? (p === '/' ? '/ar' : `/ar${p}`) : p);
  const abs = (lang, p) => `${SITE}${at(lang, p)}`;
  const fileFor = (lang, p) => {
    const rel = p === '/' ? 'index' : p.slice(1);
    return path.join(outDir, ...(lang === 'ar' ? (p === '/' ? ['ar'] : ['ar', ...rel.split('/')]) : rel.split('/'))) + '.html';
  };
  // p: the page's Arabic path; page(lang) returns { meta, inner } for it.
  const emit = (p, page, sitemap) => {
    for (const lang of ['en', 'ar']) {
      const { meta, inner } = page(lang);
      const file = fileFor(lang, p);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const html = withContent(withSeo(lang === 'en' ? shellEn : shellAr, {
        ...meta, lang, url: abs(lang, p), alternates: { ar: abs('ar', p), en: abs('en', p) },
      }), inner);
      fs.writeFileSync(file, html);
      urls.push({ ...sitemap, loc: abs(lang, p), alternates: { ar: abs('ar', p), en: abs('en', p) } });
    }
  };
  const tx = (lang, ar, en) => (lang === 'en' ? (en || ar) : ar);
  const homeLinkIn = (lang) => `<p><a href="${at(lang, '/')}">${brandOf(lang)}</a></p>`;

  const serviceModels = services.filter(isActiveService).map(fromApiService);
  const liveProjects = projects.filter(p => (!p.status || p.status === 'active') && /^\d+$/.test(String(p.id)));
  const pTitle = (lang, p) => tx(lang, p.title, p.title_en);
  const pDesc = (lang, p) => tx(lang, p.description, p.description_en);

  // Home — what the company does, its services, and a link to every work: for
  // a crawler reading the HTML, the way to discover the rest.
  urls.length = 0;
  emit('/', (lang) => {
    const en = lang === 'en';
    const inner = [
      en ? `<h1>${esc(BRAND_EN)} — Websites, systems and networks that run your business</h1>`
         : `<h1>${esc(settings?.company_name || BRAND)} — مواقع وأنظمة وشبكات تشغّل نشاطك</h1>`,
      en ? '<p>Online stores, apps and management systems, plus networks, CCTV and phone systems — one team in Mukalla, serving Yemen and the Gulf.</p>'
         : '<p>متاجر وتطبيقات وأنظمة إدارة، وشبكات وكاميرات وبدالات — فريق واحد من المكلا يخدم اليمن والخليج.</p>',
      serviceModels.length ? `<h2>${en ? 'Services' : 'خدماتنا'}</h2>${groupByTrack(serviceModels).map(g => `${g.track ? `<h3>${esc(en ? g.track.en : g.track.ar)}</h3><p>${esc(en ? g.track.pitchEn : g.track.pitchAr)}</p>` : ''}<ul>${g.items.map(s => `<li>${s.content ? `<a href="${at(lang, `/services/${s.content.slug}`)}">${esc(tx(lang, s.title, s.titleEn))}</a> — ${esc(en ? s.content.outcomeEn : s.content.outcomeAr)}` : `${esc(tx(lang, s.title, s.titleEn))} — ${esc(tx(lang, s.desc, s.descEn))}`}</li>`).join('')}</ul>`).join('')}` : '',
      liveProjects.length ? `<h2><a href="${at(lang, '/projects')}">${en ? 'Our work' : 'أعمالنا'}</a></h2><ul>${liveProjects.map(p => `<li><a href="${at(lang, `/projects/${p.id}`)}">${esc(pTitle(lang, p))}</a>${pDesc(lang, p) ? ` — ${esc(pDesc(lang, p))}` : ''}</li>`).join('')}</ul>` : '',
      settings ? `<h2>${en ? 'Contact' : 'تواصل معنا'}</h2><p>${[settings.email, settings.phone, en ? (settings.address_en || settings.address) : settings.address].filter(Boolean).map(esc).join(' · ')}</p>` : '',
      `<p><a href="${at(lang, '/privacy')}">${en ? 'Privacy policy' : 'سياسة الخصوصية'}</a></p>`,
    ].join('');
    const title = en ? (settings?.meta_title_en || `${BRAND_EN} | Software & Networks`) : (settings?.meta_title || `${BRAND} | برمجيات وشبكات`);
    const description = en
      ? (settings?.meta_description_en || 'We build software and the networks it runs on — websites, systems and apps, plus networks, CCTV and phone systems.')
      : (settings?.meta_description || 'نبني البرمجيات ونؤسّس الشبكات التي تعمل عليها — مواقع وأنظمة وتطبيقات، وشبكات وكاميرات وبدالات.');
    return { inner, meta: { title, description: clip(description, 200), image: absolute(settings?.og_image), schema: settings ? [organization(settings, services)] : undefined } };
  }, { priority: '1.0', changefreq: 'weekly' });
  if (settings) report.home = 'from admin SEO settings';

  // Articles — Arabic only, and no longer linked from the site: kept so that
  // addresses already shared keep working.
  const blogDir = path.join(outDir, 'blog');
  for (const p of posts) {
    if (p.status && p.status !== 'published') continue;
    if (!p.slug || !/^[a-z0-9-]+$/i.test(p.slug)) continue; // only safe, path-like slugs become files
    const url = `${SITE}/blog/${p.slug}`;
    fs.mkdirSync(blogDir, { recursive: true });
    const articleInner = `<article><h1>${esc(p.title)}</h1>${p.excerpt ? `<p>${esc(p.excerpt)}</p>` : ''}${bodyHtml(p.content)}</article>${homeLinkIn('ar')}`;
    fs.writeFileSync(path.join(blogDir, `${p.slug}.html`), withContent(withSeo(shellAr, {
      title: `${clip(p.title, 70)} | ${BRAND}`,
      description: clip(deriveExcerpt(p.excerpt, p.content), 200),
      url,
      image: absolute(p.image_url),
      type: 'article',
      published: p.published_at || p.created_at,
      schema: [
        {
          '@type': 'Article',
          headline: clip(p.title, 110),
          description: clip(deriveExcerpt(p.excerpt, p.content), 200),
          image: absolute(p.image_url),
          datePublished: p.published_at || p.created_at || undefined,
          dateModified: p.updated_at || undefined,
          inLanguage: 'ar',
          mainEntityOfPage: url,
          author: { '@id': `${SITE}/#organization` },
          publisher: { '@type': 'Organization', '@id': `${SITE}/#organization`, name: BRAND, logo: { '@type': 'ImageObject', url: `${SITE}/logo.png` } },
        },
        breadcrumb([[BRAND, `${SITE}/ar`], [clip(p.title, 70), url]]),
      ],
    }), articleInner));
    urls.push({ loc: url, lastmod: day(p.updated_at || p.created_at), priority: '0.5', changefreq: 'yearly' });
    report.posts++;
  }

  // Projects
  for (const raw of projects) {
    const pr = fromApiProject(raw);
    if (!pr.id || !/^\d+$/.test(String(pr.id))) continue;
    emit(`/projects/${pr.id}`, (lang) => {
      const en = lang === 'en';
      const title = tx(lang, pr.title, pr.titleEn);
      const desc = tx(lang, pr.desc, pr.descEn);
      const body = tx(lang, pr.body, pr.bodyEn);
      const category = tx(lang, pr.category, pr.categoryEn);
      const inner = [
        `<article><h1>${esc(title)}</h1>`,
        category ? `<p>${esc(category)}</p>` : '',
        desc ? `<p>${esc(desc)}</p>` : '',
        paragraphs(body),
        pr.stack.length ? `<ul>${pr.stack.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '',
        pr.url ? `<p><a href="${esc(pr.url)}" rel="noopener">${esc(pr.url)}</a></p>` : '',
        `</article>${homeLinkIn(lang)}`,
      ].join('');
      return { inner, meta: {
        title: `${clip(title, 70)} | ${brandOf(lang)}`,
        description: clip(desc || body || (en ? `${title} — a project by ${BRAND_EN}.` : `${title} — من أعمال ${BRAND}.`), 200),
        image: absolute(pr.image),
        schema: [breadcrumb([[brandOf(lang), abs(lang, '/')], [en ? 'Our work' : 'أعمالنا', abs(lang, '/projects')], [clip(title, 70), abs(lang, `/projects/${pr.id}`)]])],
      } };
    }, { lastmod: day(raw.updated_at || raw.created_at), priority: '0.8', changefreq: 'monthly' });
    report.projects++;
  }

  // Services — one page per service the site has content for
  // (src/content/services.js), at the address its card links to.
  report.services = 0;
  for (const s of serviceModels) {
    const c = s.content;
    if (!c) continue;
    const track = TRACKS.find(t => t.key === c.track);
    const faq = [...c.faq, ...SHARED_FAQ];
    const works = worksFor(s, projects).slice(0, 6);
    emit(`/services/${c.slug}`, (lang) => {
      const en = lang === 'en';
      const title = tx(lang, s.title, s.titleEn);
      const desc = tx(lang, s.desc, s.descEn);
      const outcome = en ? c.outcomeEn : c.outcomeAr;
      const problem = en ? c.problemEn : c.problemAr;
      const q = (f) => (en ? f.qEn : f.qAr);
      const a = (f) => (en ? f.aEn : f.aAr);
      const url = abs(lang, `/services/${c.slug}`);
      const inner = [
        `<article><h1>${esc(title)}</h1>`,
        track ? `<p>${esc(en ? track.en : track.ar)}</p>` : '',
        `<p>${esc(outcome)}</p>`,
        `<h2>${en ? 'The problem' : 'المشكلة'}</h2><p>${esc(problem)}</p>`,
        `<h2>${en ? 'What you get' : 'ما تستلمه'}</h2><ul>${c.deliverables.map(d => `<li>${esc(en ? d.en : d.ar)}</li>`).join('')}</ul>`,
        desc ? `<p>${esc(desc)}</p>` : '',
        s.tags.length ? `<h2>${en ? 'Technologies and tools' : 'التقنيات والأدوات'}</h2><ul>${s.tags.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '',
        works.length ? `<h2>${en ? 'Related work' : 'أعمال ذات صلة'}</h2><ul>${works.map(p => `<li><a href="${at(lang, `/projects/${p.id}`)}">${esc(pTitle(lang, p))}</a></li>`).join('')}</ul>` : '',
        `<h2>${en ? 'Frequently asked questions' : 'أسئلة شائعة'}</h2>${faq.map(f => `<h3>${esc(q(f))}</h3><p>${esc(a(f))}</p>`).join('')}`,
        `<p><a href="${at(lang, '/')}#contact">${en ? 'Start your project' : 'ابدأ مشروعك'}</a></p></article>${homeLinkIn(lang)}`,
      ].join('');
      return { inner, meta: {
        title: `${clip(title, 70)} | ${brandOf(lang)}`,
        description: clip(`${outcome} ${problem}`, 200),
        image: DEFAULT_IMAGE,
        schema: [
          { '@type': 'Service', name: title, description: clip(desc || outcome, 300), serviceType: track ? (en ? track.en : track.ar) : undefined, url, inLanguage: lang, provider: { '@id': `${SITE}/#organization` } },
          { '@type': 'FAQPage', inLanguage: lang, mainEntity: faq.map(f => ({ '@type': 'Question', name: q(f), acceptedAnswer: { '@type': 'Answer', text: a(f) } })) },
          breadcrumb([[brandOf(lang), abs(lang, '/')], [en ? 'Services' : 'خدماتنا', `${abs(lang, '/')}#services`], [clip(title, 70), url]]),
        ],
      } };
    }, { priority: '0.8', changefreq: 'monthly' });
    report.services++;
  }

  // All works — /projects, every published work by kind, each linking to its
  // page. The home page shows six; this is where a crawler finds the rest.
  {
    const byKind = WORK_TABS.filter(t => t.key !== 'all')
      .map(t => ({ t, items: liveProjects.filter(p => WORK_KINDS[kindOf(p.project_type ?? p.type)].tab === t.key) }))
      .filter(g => g.items.length);
    emit('/projects', (lang) => {
      const en = lang === 'en';
      const inner = `<h1>${en ? 'Our work' : 'أعمالنا'}</h1><p>${en ? 'Everything we have delivered for our clients: websites and systems, apps, networks and CCTV, design and motion.' : 'كل ما سلّمناه لعملائنا: مواقع وأنظمة، وتطبيقات، وشبكات ومراقبة، وتصميم وموشن.'}</p>${byKind.map(g => `<h2>${esc(en ? g.t.groupEn : g.t.groupAr)}</h2><ul>${g.items.map(p => `<li><a href="${at(lang, `/projects/${p.id}`)}">${esc(pTitle(lang, p))}</a>${pDesc(lang, p) ? ` — ${esc(pDesc(lang, p))}` : ''}</li>`).join('')}</ul>`).join('')}${homeLinkIn(lang)}`;
      return { inner, meta: {
        title: `${en ? 'Our work' : 'أعمالنا'} | ${brandOf(lang)}`,
        description: clip(en
          ? `${liveProjects.length} projects by ${BRAND_EN}: websites and systems, apps, networks and CCTV, design and motion.`
          : `${liveProjects.length} عملًا من أعمال ${BRAND}: مواقع وأنظمة، وتطبيقات، وشبكات ومراقبة، وتصميم وموشن.`, 200),
        image: DEFAULT_IMAGE,
        schema: [breadcrumb([[brandOf(lang), abs(lang, '/')], [en ? 'Our work' : 'أعمالنا', abs(lang, '/projects')]])],
      } };
    }, { priority: '0.9', changefreq: 'weekly' });
  }

  // Privacy — the summary mirrors src/pages/Privacy.jsx; keep the two in step.
  emit('/privacy', (lang) => (lang === 'en' ? {
    meta: { title: `Privacy policy | ${BRAND_EN}`, description: 'What the Codelanco site collects and why: only the contact form details, used to reply to your request. No cookies, no ads; visits counted in aggregate only.', image: DEFAULT_IMAGE },
    inner: `<article><h1>Privacy policy</h1><p>We collect only what you type into the contact form yourself: your name, email address, phone number (optional), project type and your message, and use it only to reply to your request.</p><p>The site uses no cookies and no advertising; visits are counted in aggregate with Cloudflare Web Analytics, which identifies no one. We do not sell your data or share it with anyone for marketing.</p></article>${homeLinkIn('en')}`,
  } : {
    meta: { title: `سياسة الخصوصية | ${BRAND}`, description: 'ما يجمعه موقع كودلانكو ولماذا: بيانات نموذج التواصل فقط للرد على طلبك، بلا ملفات تعريف ارتباط ولا إعلانات، والزيارات تُحصى بأرقام مجمّعة فقط.', image: DEFAULT_IMAGE },
    inner: `<article><h1>سياسة الخصوصية</h1><p>نجمع فقط ما تكتبه بنفسك في نموذج «تواصل معنا»: الاسم، والبريد الإلكتروني، ورقم الهاتف (اختياري)، ونوع المشروع، وتفاصيل رسالتك، ونستخدمها للرد على طلبك فقط.</p><p>لا يستخدم الموقع ملفات تعريف الارتباط (Cookies) ولا أدوات إعلانات، ونحصي الزيارات بأرقام مجمّعة عبر Cloudflare Web Analytics دون تمييز أي زائر، ولا نبيع بياناتك ولا نشاركها مع أي جهة لأغراض تسويقية.</p></article>${homeLinkIn('ar')}`,
  }), { priority: '0.2', changefreq: 'yearly' });

  const alt = (u) => (u.alternates
    ? `\n    <xhtml:link rel="alternate" hreflang="ar" href="${esc(u.alternates.ar)}" />\n    <xhtml:link rel="alternate" hreflang="en" href="${esc(u.alternates.en)}" />\n    <xhtml:link rel="alternate" hreflang="x-default" href="${esc(u.alternates.en)}" />`
    : '');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.map(u => `  <url>
    <loc>${esc(u.loc)}</loc>${alt(u)}${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ''}
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`).join('\n')}
</urlset>
`;
  fs.writeFileSync(path.join(outDir, 'sitemap.xml'), xml);
  report.sitemap = urls.length;
  return report;
};
