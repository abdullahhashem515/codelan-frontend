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

const seoBlock = ({ title, description, url, image, type = 'website', published, schema }) => [
  `<title>${esc(title)}</title>`,
  `<meta name="description" content="${esc(description)}" />`,
  `<link rel="canonical" href="${esc(url)}" />`,
  `<meta property="og:type" content="${type}" />`,
  `<meta property="og:site_name" content="${BRAND}" />`,
  `<meta property="og:locale" content="ar_AR" />`,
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
const homeLink = `<p><a href="/">${BRAND}</a></p>`;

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

  // Home — what the company does, its services, and a link to every work and
  // article: for a crawler reading the HTML, the way to discover the rest.
  const serviceModels = services.filter(isActiveService).map(fromApiService);
  const livePosts = posts.filter(p => (!p.status || p.status === 'published') && p.slug && /^[a-z0-9-]+$/i.test(p.slug));
  const liveProjects = projects.filter(p => (!p.status || p.status === 'active') && /^\d+$/.test(String(p.id)));
  const homeInner = [
    `<h1>${esc(settings?.company_name || BRAND)} — مواقع وأنظمة وشبكات تشغّل نشاطك</h1>`,
    '<p>متاجر وتطبيقات وأنظمة إدارة، وشبكات وكاميرات وبدالات — فريق واحد من المكلا يخدم اليمن والخليج.</p>',
    serviceModels.length ? `<h2>خدماتنا</h2>${groupByTrack(serviceModels).map(g => `${g.track ? `<h3>${esc(g.track.ar)}</h3><p>${esc(g.track.pitchAr)}</p>` : ''}<ul>${g.items.map(s => `<li>${s.content ? `<a href="/services/${s.content.slug}">${esc(s.title)}</a> — ${esc(s.content.outcomeAr)}` : `${esc(s.title)} — ${esc(s.desc)}`}</li>`).join('')}</ul>`).join('')}` : '',
    liveProjects.length ? `<h2><a href="/projects">أعمالنا</a></h2><ul>${liveProjects.map(p => `<li><a href="/projects/${p.id}">${esc(p.title)}</a>${p.description ? ` — ${esc(p.description)}` : ''}</li>`).join('')}</ul>` : '',
    livePosts.length ? `<h2>المدونة</h2><ul>${livePosts.map(p => `<li><a href="/blog/${p.slug}">${esc(p.title)}</a></li>`).join('')}</ul>` : '',
    settings ? `<h2>تواصل معنا</h2><p>${[settings.email, settings.phone, settings.address].filter(Boolean).map(esc).join(' · ')}</p>` : '',
    '<p><a href="/privacy">سياسة الخصوصية</a></p>',
  ].join('');
  fs.writeFileSync(indexPath, withContent(shell, homeInner));

  // Home — the admin's SEO settings, when they are set.
  if (settings) {
    const title = settings.meta_title || null;
    const description = settings.meta_description || null;
    if (title || description) {
      fs.writeFileSync(indexPath, withContent(withSeo(shell, {
        title: title || `${BRAND} | برمجيات وشبكات`,
        description: clip(description || 'نبني البرمجيات ونؤسّس الشبكات التي تعمل عليها — مواقع وأنظمة وتطبيقات، وشبكات وكاميرات وبدالات.', 200),
        url: `${SITE}/`,
        image: absolute(settings.og_image),
        schema: [organization(settings, services)],
      }), homeInner));
      report.home = 'from admin SEO settings';
    }
  }

  // Articles
  const blogDir = path.join(outDir, 'blog');
  for (const p of posts) {
    if (p.status && p.status !== 'published') continue;
    if (!p.slug || !/^[a-z0-9-]+$/i.test(p.slug)) continue; // only safe, path-like slugs become files
    const url = `${SITE}/blog/${p.slug}`;
    fs.mkdirSync(blogDir, { recursive: true });
    const articleInner = `<article><h1>${esc(p.title)}</h1>${p.excerpt ? `<p>${esc(p.excerpt)}</p>` : ''}${bodyHtml(p.content)}</article>${homeLink}`;
    fs.writeFileSync(path.join(blogDir, `${p.slug}.html`), withContent(withSeo(shell, {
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
        breadcrumb([[BRAND, `${SITE}/`], ['المدونة', `${SITE}/#blog`], [clip(p.title, 70), url]]),
      ],
    }), articleInner));
    urls.push({ loc: url, lastmod: day(p.updated_at || p.created_at), priority: '0.7', changefreq: 'monthly' });
    report.posts++;
  }

  // Projects
  const projDir = path.join(outDir, 'projects');
  for (const raw of projects) {
    const pr = fromApiProject(raw);
    if (!pr.id || !/^\d+$/.test(String(pr.id))) continue;
    const url = `${SITE}/projects/${pr.id}`;
    fs.mkdirSync(projDir, { recursive: true });
    const projectInner = [
      `<article><h1>${esc(pr.title)}</h1>`,
      pr.category ? `<p>${esc(pr.category)}</p>` : '',
      pr.desc ? `<p>${esc(pr.desc)}</p>` : '',
      paragraphs(pr.body),
      pr.stack.length ? `<ul>${pr.stack.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '',
      pr.url ? `<p><a href="${esc(pr.url)}" rel="noopener">${esc(pr.url)}</a></p>` : '',
      `</article>${homeLink}`,
    ].join('');
    fs.writeFileSync(path.join(projDir, `${pr.id}.html`), withContent(withSeo(shell, {
      title: `${clip(pr.title, 70)} | ${BRAND}`,
      description: clip(pr.desc || pr.body || `${pr.title} — من أعمال ${BRAND}.`, 200),
      url,
      image: absolute(pr.image),
      schema: [breadcrumb([[BRAND, `${SITE}/`], ['أعمالنا', `${SITE}/projects`], [clip(pr.title, 70), url]])],
    }), projectInner));
    urls.push({ loc: url, lastmod: day(raw.updated_at || raw.created_at), priority: '0.8', changefreq: 'monthly' });
    report.projects++;
  }

  // Services — one page per service the site has content for
  // (src/content/services.js), at the address its card links to.
  const svcDir = path.join(outDir, 'services');
  report.services = 0;
  for (const s of serviceModels) {
    const c = s.content;
    if (!c) continue;
    const url = `${SITE}/services/${c.slug}`;
    const track = TRACKS.find(t => t.key === c.track);
    const faq = [...c.faq, ...SHARED_FAQ];
    const works = worksFor(s, projects).slice(0, 6);
    const inner = [
      `<article><h1>${esc(s.title)}</h1>`,
      track ? `<p>${esc(track.ar)}</p>` : '',
      `<p>${esc(c.outcomeAr)}</p>`,
      `<h2>المشكلة</h2><p>${esc(c.problemAr)}</p>`,
      `<h2>ما تستلمه</h2><ul>${c.deliverables.map(d => `<li>${esc(d.ar)}</li>`).join('')}</ul>`,
      s.desc ? `<p>${esc(s.desc)}</p>` : '',
      s.tags.length ? `<h2>التقنيات والأدوات</h2><ul>${s.tags.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '',
      works.length ? `<h2>أعمال ذات صلة</h2><ul>${works.map(p => `<li><a href="/projects/${p.id}">${esc(p.title)}</a></li>`).join('')}</ul>` : '',
      `<h2>أسئلة شائعة</h2>${faq.map(f => `<h3>${esc(f.qAr)}</h3><p>${esc(f.aAr)}</p>`).join('')}`,
      `<p><a href="/#contact">ابدأ مشروعك</a></p></article>${homeLink}`,
    ].join('');
    fs.mkdirSync(svcDir, { recursive: true });
    fs.writeFileSync(path.join(svcDir, `${c.slug}.html`), withContent(withSeo(shell, {
      title: `${clip(s.title, 70)} | ${BRAND}`,
      description: clip(`${c.outcomeAr} ${c.problemAr}`, 200),
      url,
      image: DEFAULT_IMAGE,
      schema: [
        {
          '@type': 'Service',
          name: s.title,
          description: clip(s.desc || c.outcomeAr, 300),
          serviceType: track?.ar,
          url,
          provider: { '@id': `${SITE}/#organization` },
        },
        {
          '@type': 'FAQPage',
          mainEntity: faq.map(f => ({ '@type': 'Question', name: f.qAr, acceptedAnswer: { '@type': 'Answer', text: f.aAr } })),
        },
        breadcrumb([[BRAND, `${SITE}/`], ['خدماتنا', `${SITE}/#services`], [clip(s.title, 70), url]]),
      ],
    }), inner));
    urls.push({ loc: url, priority: '0.8', changefreq: 'monthly' });
    report.services++;
  }

  // All works — /projects, every published work by kind, each linking to its
  // page. The home page now shows six; this is where a crawler finds the rest.
  {
    const url = `${SITE}/projects`;
    const byKind = WORK_TABS.filter(t => t.key !== 'all')
      .map(t => ({ t, items: liveProjects.filter(p => WORK_KINDS[kindOf(p.project_type ?? p.type)].tab === t.key) }))
      .filter(g => g.items.length);
    const inner = `<h1>أعمالنا</h1><p>كل ما سلّمناه لعملائنا: مواقع وأنظمة، وتطبيقات، وشبكات ومراقبة، وتصميم وموشن.</p>${byKind.map(g => `<h2>${esc(g.t.groupAr)}</h2><ul>${g.items.map(p => `<li><a href="/projects/${p.id}">${esc(p.title)}</a>${p.description ? ` — ${esc(p.description)}` : ''}</li>`).join('')}</ul>`).join('')}${homeLink}`;
    fs.writeFileSync(path.join(outDir, 'projects.html'), withContent(withSeo(shell, {
      title: `أعمالنا | ${BRAND}`,
      description: clip(`${liveProjects.length} عملًا من أعمال ${BRAND}: مواقع وأنظمة، وتطبيقات، وشبكات ومراقبة، وتصميم وموشن.`, 200),
      url,
      image: DEFAULT_IMAGE,
      schema: [breadcrumb([[BRAND, `${SITE}/`], ['أعمالنا', url]])],
    }), inner));
    urls.push({ loc: url, priority: '0.9', changefreq: 'weekly' });
  }

  // Privacy — it used to be served the home page's title and description. The
  // summary mirrors src/pages/Privacy.jsx; keep the two in step.
  fs.writeFileSync(path.join(outDir, 'privacy.html'), withContent(withSeo(shell, {
    title: `سياسة الخصوصية | ${BRAND}`,
    description: 'ما يجمعه موقع كودلانكو ولماذا: بيانات نموذج التواصل فقط للرد على طلبك، بلا ملفات تعريف ارتباط ولا أدوات تتبّع أو إعلانات.',
    url: `${SITE}/privacy`,
    image: DEFAULT_IMAGE,
  }), `<article><h1>سياسة الخصوصية</h1><p>نجمع فقط ما تكتبه بنفسك في نموذج «تواصل معنا»: الاسم، والبريد الإلكتروني، ورقم الهاتف (اختياري)، ونوع المشروع (اختياري)، وتفاصيل رسالتك، ونستخدمها للرد على طلبك فقط.</p><p>لا يستخدم الموقع ملفات تعريف الارتباط (Cookies)، ولا أدوات تتبّع أو إعلانات أو تحليلات، ولا نبيع بياناتك ولا نشاركها مع أي جهة لأغراض تسويقية.</p></article>${homeLink}`));
  urls.push({ loc: `${SITE}/privacy`, priority: '0.2', changefreq: 'yearly' });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url>
    <loc>${esc(u.loc)}</loc>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ''}
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`).join('\n')}
</urlset>
`;
  fs.writeFileSync(path.join(outDir, 'sitemap.xml'), xml);
  report.sitemap = urls.length;
  return report;
};
