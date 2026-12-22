import { useState, useEffect, useRef } from 'react';
// Links in the current language (/ar/… on the Arabic site).
import Link from '../components/LocalLink';
import { ArrowLeft, ArrowRight, ArrowDown } from 'lucide-react';
import { useLang } from '../context/LangContext';
import { useSettings } from '../context/SettingsContext';
import { apiGetAchievements, apiGetProjects } from '../services/api';
import { BOOT } from '../utils/boot';
import { kindOf } from '../utils/workKinds';
import { FEATURED_IDS, FEATURED_THUMBS, featuredFields } from '../utils/featuredWork';
import { useReducedMotion } from '../hooks/useMotionPrefs';
import Counter from '../components/Counter';
import HeroNetwork from '../components/HeroNetwork';
import { SOCIAL_ICONS } from '../utils/socialIcons';
import { waLink, generalText } from '../utils/contactDraft';

// The first screen answers two questions in five seconds: what we make, and
// for whom. The headline names the work (websites, systems, networks) and the
// outcome for the visitor's business; the subline lists the concrete things
// and where the team is. Proof follows on the same screen: the real figures,
// and four real works partly in view.
//
// No framer-motion on this screen: its 44KB used to be part of the bundle
// every visit downloads before the first paint. Entrances are CSS keyframes
// (index.css: hero-rise, rise-in). Leaving it is a plain scroll: no sticky
// screen, no fade-out, no cut to the next section. The headline and subline never start invisible,
// so the browser counts them as painted from the first frame.
const LABELS = {
  ar: {
    headline: ['مواقع وأنظمة وشبكات', 'تشغّل نشاطك'],
    sub: 'متاجر وتطبيقات وأنظمة إدارة، وشبكات وكاميرات وبدالات — فريق واحد من المكلا يخدم اليمن والخليج.',
    btnPrimary: 'ابدأ مشروعك',
    btnSecondary: 'شاهد أعمالنا',
    waLine: 'أو راسلنا مباشرة على واتساب',
    works: 'من أعمالنا',
    allWorks: 'كل الأعمال',
    kinds: 'مجالات عمل',
  },
  en: {
    headline: ['Websites, systems and networks', 'that run your business'],
    sub: 'Online stores, apps and management systems, plus networks, CCTV and phone systems — one team in Mukalla, serving Yemen and the Gulf.',
    btnPrimary: 'Start your project',
    btnSecondary: 'See our work',
    waLine: 'or message us on WhatsApp',
    works: 'Recent work',
    allWorks: 'All work',
    kinds: 'Fields of work',
  },
};

// The hero follows the theme: white by day, the brand's near-black by night.
// Its blue is the logo's deep blue (#0158B0) on white and the lighter brand
// blue (#1a7fff) on dark, so both read at full contrast.

// Stat columns by how many figures there are (Tailwind needs literal classes).
const STAT_COLS = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-2 md:grid-cols-4' };

// Which saved figure is which. The admin panel stores free-text titles.
const isProjectsFigure = (a) => /مشروع|مشاريع/.test(a.title ?? '') || /project/i.test(a.title_en ?? '');
const isYearsFigure = (a) => /خبرة|سنوات|سنة/.test(a.title ?? '') || /year|experience/i.test(a.title_en ?? '');

// Published works, reduced to what the first screen needs.
const summarize = (list) => {
  const active = (list ?? []).filter(p => !p.status || p.status === 'active');
  return {
    projectCount: active.length,
    workKindCount: new Set(active.map(p => kindOf(p.project_type ?? p.type))).size,
    featured: FEATURED_IDS.map(id => active.find(p => p.id === id)).filter(Boolean).map(featuredFields),
  };
};

const fromBoot = () => ({
  projectCount: Number.isInteger(BOOT.projectCount) ? BOOT.projectCount : null,
  workKindCount: Number.isInteger(BOOT.workKindCount) ? BOOT.workKindCount : null,
  featured: Array.isArray(BOOT.featured) ? BOOT.featured : [],
});

// A staggered CSS entrance: the delay is all that differs between items.
const rise = (ms) => ({ animationDelay: `${ms}ms` });

const Hero = () => {
  const { lang } = useLang();
  const settings = useSettings();
  const reduceMotion = useReducedMotion();
  // Figures and works embedded at build time (utils/boot) are drawn from the
  // first paint; the live API replaces them when it answers.
  const [apiAchievements, setApiAchievements] = useState(() => (Array.isArray(BOOT.achievements) ? BOOT.achievements.slice(0, 4) : []));
  const [work, setWork] = useState(fromBoot);
  const sectionRef = useRef(null);

  useEffect(() => {
    apiGetAchievements()
      .then(res => {
        // Real figures only, in admin order. No invented fallbacks — with no
        // achievements the row does not show at all.
        const next = (res.data ?? []).slice(0, 4);
        setApiAchievements(prev => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
      })
      .catch(() => {});
  }, []);

  // At idle, so it never competes with the first paint. The request is shared
  // (api.js) with the services and portfolio sections, which make it anyway.
  useEffect(() => {
    const run = () => apiGetProjects()
      .then(res => {
        const next = summarize(res.data);
        if (next.projectCount > 0) setWork(prev => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
      })
      .catch(() => {});
    if (window.requestIdleCallback) {
      const h = window.requestIdleCallback(run, { timeout: 5000 });
      return () => window.cancelIdleCallback(h);
    }
    const t = window.setTimeout(run, 3000);
    return () => window.clearTimeout(t);
  }, []);

  const t = LABELS[lang];
  const ar = lang === 'ar';
  const Forward = ar ? ArrowLeft : ArrowRight;
  const WaIcon = SOCIAL_ICONS.whatsapp;
  const waHref = waLink(settings.whatsapp, generalText(ar));

  // The figures: "completed projects" follows the published works, and "years
  // of experience" (+2 — a small number in the most valuable space) gives way
  // to the number of fields of work, the owner's choice. Both counted from the
  // portfolio itself, so they can never contradict it.
  const stats = apiAchievements.map(a => {
    if (isYearsFigure(a) && work.workKindCount) return { num: String(work.workKindCount), suffix: '', label: t.kinds };
    return {
      num: String(isProjectsFigure(a) && work.projectCount ? work.projectCount : (a.value ?? '')),
      suffix: a.unit ?? '',
      label: ar ? (a.title ?? '') : (a.title_en || a.title || ''),
    };
  });

  const featured = work.featured.filter(w => FEATURED_THUMBS[w.id]);

  // Entrance classes: off entirely with reduced motion.
  const enter = reduceMotion ? '' : 'animate-[rise-in_600ms_cubic-bezier(0.16,1,0.3,1)_both]';
  const enterText = reduceMotion ? '' : 'animate-[hero-rise_700ms_cubic-bezier(0.16,1,0.3,1)_both]';

  return (
    <section
      id="home"
      data-header="auto"
      ref={sectionRef}
      dir={ar ? 'rtl' : 'ltr'}
      className="relative z-0 min-h-svh flex flex-col items-center justify-center overflow-hidden px-6 pt-28 pb-10 [@media(min-height:800px)]:pt-32 bg-white dark:bg-[#050810] border-b border-gray-200 dark:border-transparent"
    >
      {/* Background: a quiet network of nodes (paused off screen, with reduced
          motion and on weak devices) and one soft light behind the headline.
          Both follow the theme. */}
      <div aria-hidden="true" className="eng-grid absolute inset-0 pointer-events-none" />
      <HeroNetwork />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[70%] pointer-events-none opacity-60 dark:opacity-100"
        style={{ background: 'radial-gradient(ellipse 60% 100% at 50% 0%, rgba(26,127,255,0.14), transparent 70%)' }}
      />

      <div className="relative z-20 w-full max-w-5xl mx-auto flex flex-col items-center text-center">
        <h1 className="text-[1.75rem]/[1.6] sm:text-4xl/[1.6] md:text-[2.75rem]/[1.6] lg:text-5xl/[1.6] font-bold text-gray-900 dark:text-white px-2 mb-5 [@media(min-height:800px)]:mb-6">
          <span className={`block ${enterText}`}>{t.headline[0]}</span>
          <span className={`block text-[#0158B0] dark:text-[#1a7fff] ${enterText}`} style={rise(90)}>{t.headline[1]}</span>
        </h1>

        <p
          className={`text-base md:text-lg text-gray-600 dark:text-slate-300 max-w-[38rem] leading-loose mb-9 [@media(min-height:800px)]:mb-11 ${enterText}`}
          style={rise(180)}
        >
          {t.sub}
        </p>

        <div className={`flex flex-wrap items-center justify-center gap-x-6 gap-y-3 ${enter}`} style={rise(260)}>
          {/* One clear primary action; the secondary is a quiet text link, so
              the two never compete for the eye. */}
          <a
            href="#contact"
            className="group inline-flex items-center gap-3 rounded-lg bg-[#0158B0] hover:bg-[#014a94] dark:bg-[#1a7fff] dark:hover:bg-[#3a8fff] text-white font-semibold text-base ps-6 pe-5 py-3.5 min-h-12 transition-colors duration-200 no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a7fff] focus-visible:ring-offset-4 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#050810]"
          >
            {t.btnPrimary}
            <Forward size={18} aria-hidden="true" className="transition-transform duration-200 ltr:group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
          </a>
          <a
            href="#portfolio"
            className="inline-flex items-center gap-2 px-1 py-3 min-h-11 text-gray-700 hover:text-gray-950 dark:text-slate-300 dark:hover:text-white font-medium text-base underline decoration-gray-300 dark:decoration-white/25 underline-offset-[6px] hover:decoration-current transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a7fff] rounded-md"
          >
            {t.btnSecondary}
            <ArrowDown size={16} aria-hidden="true" />
          </a>
        </div>

        {/* The shortest path for anyone who does not want a form. */}
        {waHref && (
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className={`mt-3 inline-flex items-center gap-2 min-h-11 text-sm text-gray-500 hover:text-gray-900 dark:text-slate-400 dark:hover:text-white transition-colors duration-200 ${enter}`}
            style={rise(340)}
          >
            <WaIcon size={15} aria-hidden="true" className="text-[#25D366]" />
            {t.waLine}
          </a>
        )}

        {/* The real figures — the row does not show without any. */}
        {stats.length > 0 && (
          <div
            className={`w-full max-w-3xl mx-auto grid ${STAT_COLS[stats.length] ?? 'grid-cols-2 md:grid-cols-4'} gap-y-6 gap-x-3 mt-8 pt-6 sm:mt-10 sm:pt-8 border-t border-gray-200 dark:border-white/10 ${enter}`}
            style={rise(420)}
          >
            {stats.map((stat, idx) => {
              const numValue = parseFloat(stat.num);
              return (
                <div key={idx} className="text-center">
                  <div className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 dark:text-white font-mono" dir="ltr">
                    {Number.isNaN(numValue) ? stat.num : <Counter to={numValue} />}
                    <span className="text-[#0158B0] dark:text-[#1a7fff]">{stat.suffix}</span>
                  </div>
                  <div className="text-xs md:text-sm text-gray-500 dark:text-slate-400 mt-1.5 sm:mt-2 leading-snug">{stat.label}</div>
                </div>
              );
            })}
          </div>
        )}

        {/* Proof on the first screen: four real works, partly in view, each
            opening its own page. */}
        {featured.length > 0 && (
          <div className={`w-full mt-10 sm:mt-12 ${enter}`} style={rise(520)}>
            <div className="flex items-center justify-between mb-4 text-sm">
              <h2 className="font-semibold text-gray-700 dark:text-slate-300">{t.works}</h2>
              <Link to="/projects" className="inline-flex items-center gap-1 min-h-11 text-gray-500 hover:text-gray-900 dark:text-slate-400 dark:hover:text-white transition-colors duration-200">
                {t.allWorks}
                <Forward size={14} aria-hidden="true" />
              </Link>
            </div>
            <ul className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 list-none text-start">
              {featured.map((w) => {
                const title = ar ? w.title : (w.title_en || w.title);
                const category = ar ? w.category : (w.category_en || w.category);
                return (
                  <li key={w.id}>
                    <Link
                      to={`/projects/${w.id}`}
                      className="group block rounded-lg overflow-hidden border border-gray-200 bg-white hover:border-gray-400 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/25 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a7fff]"
                    >
                      <img
                        src={FEATURED_THUMBS[w.id]}
                        alt=""
                        width="640"
                        height="400"
                        loading="lazy"
                        decoding="async"
                        className="block w-full h-auto aspect-[16/10] object-cover object-top bg-gray-100 dark:bg-[#0d1428]"
                      />
                      <span className="block p-3">
                        <span className="block text-sm font-semibold text-gray-900 dark:text-white leading-snug line-clamp-2">{title}</span>
                        {category && <span className="block mt-1 text-xs text-gray-500 dark:text-slate-400 line-clamp-1">{category}</span>}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
};

export default Hero;
