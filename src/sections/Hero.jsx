import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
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

// The first screen answers two questions in five seconds: what we make, and
// for whom. The headline names the work (websites, systems, networks) and the
// outcome for the visitor's business; the subline lists the concrete things
// and where the team is. Proof follows on the same screen: the real figures,
// and four real works partly in view.
//
// No framer-motion on this screen: its 44KB used to be part of the bundle
// every visit downloads before the first paint. Entrances are CSS keyframes
// (index.css: hero-rise, rise-in), the exit is a scroll-driven animation
// (hero-exit, hero-veil), and the headline and subline never start invisible,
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

// The hero is dark in both themes on purpose: every other section is white or
// near-white, so a dark opening gives the page contrast and lets the brand
// glows register.
const HERO_BG = '#050810';
// Mirrors theme.brand['blue-light'] (tailwind.config.js).
const HIGHLIGHT = '#1a7fff';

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

  // Sticky from its bottom when taller than the screen (the works strip makes
  // it so on most screens), so it is read in full and then covered by the next
  // section sliding over it. Not sticky with reduced motion.
  const [stickTop, setStickTop] = useState(0);
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return undefined;
    const measure = () => setStickTop(Math.min(0, window.innerHeight - el.offsetHeight));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure, { passive: true });
    return () => { ro.disconnect(); window.removeEventListener('resize', measure); };
  }, []);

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
  const waDigits = String(settings.whatsapp ?? '').replace(/\D/g, '');
  const waHref = waDigits ? `https://wa.me/${waDigits}` : null;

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
      data-header="dark"
      ref={sectionRef}
      dir={ar ? 'rtl' : 'ltr'}
      className={`${reduceMotion ? 'relative' : 'sticky'} z-0 min-h-svh flex flex-col items-center justify-center overflow-hidden px-6 pt-28 pb-10 [@media(min-height:800px)]:pt-32`}
      style={{ backgroundColor: HERO_BG, top: stickTop }}
    >
      {/* A veil that darkens the hero as it recedes under the next section. */}
      <div aria-hidden="true" className="hero-veil absolute inset-0 z-30 pointer-events-none bg-black opacity-0" />

      {/* Background: a network of nodes and packets (paused off screen, with
          reduced motion and on weak devices), a wide light behind the headline,
          and a touch of the brand red. */}
      <HeroNetwork />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[70%] pointer-events-none"
        style={{ background: 'radial-gradient(ellipse 60% 100% at 50% 0%, rgba(26,127,255,0.18), transparent 70%)' }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'radial-gradient(ellipse 35% 30% at 85% 88%, rgba(220,27,28,0.10), transparent 70%)' }}
      />

      <div className="hero-exit relative z-20 w-full max-w-5xl mx-auto flex flex-col items-center text-center">
        <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold leading-[1.4] tracking-tight text-white px-2 mb-6 [@media(min-height:800px)]:mb-8">
          <span className={`block ${enterText}`}>{t.headline[0]}</span>
          <span className={`block ${enterText}`} style={{ ...rise(90), color: HIGHLIGHT }}>{t.headline[1]}</span>
        </h1>

        <p
          className={`text-base sm:text-lg md:text-xl text-slate-300 max-w-[40rem] leading-relaxed mb-9 [@media(min-height:800px)]:mb-11 ${enterText}`}
          style={rise(180)}
        >
          {t.sub}
        </p>

        <div className={`flex flex-wrap items-center justify-center gap-x-5 gap-y-3 ${enter}`} style={rise(260)}>
          {/* Primary: a beam in the logo's blue-to-red circling its frame, like
              a packet on a ring. The frame is a 1.5px wrapper with a rotating
              conic gradient behind an opaque inner pill. */}
          <div className="relative">
            <span aria-hidden="true" className="absolute -inset-3 rounded-full bg-[#1a7fff]/20 blur-2xl -z-10" />
            <a
              href="#contact"
              className="group relative isolate inline-flex rounded-full p-[1.5px] overflow-hidden transition-transform duration-200 active:scale-[0.97] motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a7fff] focus-visible:ring-offset-4 focus-visible:ring-offset-[#050810]"
            >
              <span aria-hidden="true" className="absolute inset-0 rounded-full bg-white/15" />
              <span
                aria-hidden="true"
                className="absolute left-1/2 top-1/2 w-[300%] aspect-square -translate-x-1/2 -translate-y-1/2 animate-[beam-spin_3.2s_linear_infinite] motion-reduce:animate-none"
                style={{ background: 'conic-gradient(from 0deg, transparent 0 60%, rgba(26,127,255,0.9) 76%, #DC1B1C 90%, transparent 100%)' }}
              />
              <span className="relative inline-flex items-center gap-3 rounded-full bg-[#0b1220] group-hover:bg-[#0f1a30] transition-colors duration-200 ps-7 pe-2 py-2 text-white font-semibold text-base">
                {t.btnPrimary}
                <span className="w-10 h-10 rounded-full flex items-center justify-center bg-gradient-to-br from-[#1a7fff] to-[#0158B0] shadow-[0_6px_18px_rgba(26,127,255,0.45)] transition-transform duration-200 ltr:group-hover:translate-x-1 rtl:group-hover:-translate-x-1">
                  <Forward size={18} aria-hidden="true" />
                </span>
              </span>
            </a>
          </div>

          {/* Secondary is a quiet text link, not a second button: two buttons of
              equal weight compete for the eye. */}
          <a
            href="#portfolio"
            className="group inline-flex items-center gap-2 px-2 py-3 min-h-11 text-slate-300 hover:text-white font-medium text-base transition-colors duration-200 no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded-md"
          >
            <span className="relative">
              {t.btnSecondary}
              <span aria-hidden="true" className="absolute -bottom-1 inset-x-0 h-px bg-white/25" />
              <span aria-hidden="true" className="absolute -bottom-1 inset-x-0 h-px bg-white scale-x-0 group-hover:scale-x-100 transition-transform duration-200 ltr:origin-left rtl:origin-right" />
            </span>
            <ArrowDown size={16} aria-hidden="true" className="transition-transform duration-200 group-hover:translate-y-0.5" />
          </a>
        </div>

        {/* The shortest path for anyone who does not want a form. */}
        {waHref && (
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className={`mt-3 inline-flex items-center gap-2 min-h-11 text-sm text-slate-400 hover:text-green-400 transition-colors duration-200 ${enter}`}
            style={rise(340)}
          >
            <WaIcon size={15} aria-hidden="true" className="text-green-500" />
            {t.waLine}
          </a>
        )}

        {/* The real figures — the row does not show without any. */}
        {stats.length > 0 && (
          <div
            className={`w-full max-w-3xl mx-auto grid ${STAT_COLS[stats.length] ?? 'grid-cols-2 md:grid-cols-4'} gap-y-6 gap-x-3 mt-8 pt-6 sm:mt-10 sm:pt-8 border-t border-white/10 ${enter}`}
            style={rise(420)}
          >
            {stats.map((stat, idx) => {
              const numValue = parseFloat(stat.num);
              return (
                <div key={idx} className="text-center">
                  <div className="text-2xl sm:text-3xl md:text-4xl font-bold text-white font-mono" dir="ltr">
                    {Number.isNaN(numValue) ? stat.num : <Counter to={numValue} />}
                    <span style={{ color: HIGHLIGHT }}>{stat.suffix}</span>
                  </div>
                  <div className="text-xs md:text-sm text-slate-400 mt-1.5 sm:mt-2 leading-snug">{stat.label}</div>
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
              <h2 className="font-semibold text-slate-300">{t.works}</h2>
              <Link to="/projects" className="inline-flex items-center gap-1 min-h-11 text-slate-400 hover:text-white transition-colors duration-200">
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
                      className="group block rounded-xl overflow-hidden border border-white/10 bg-white/[0.03] hover:border-white/25 transition-[border-color,transform] duration-200 hover:-translate-y-1 motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a7fff]"
                    >
                      <img
                        src={FEATURED_THUMBS[w.id]}
                        alt=""
                        width="640"
                        height="400"
                        loading="lazy"
                        decoding="async"
                        className="block w-full h-auto aspect-[16/10] object-cover object-top bg-[#0d1428]"
                      />
                      <span className="block p-3">
                        <span className="block text-sm font-semibold text-white leading-snug line-clamp-2">{title}</span>
                        {category && <span className="block mt-1 text-xs text-slate-400 line-clamp-1">{category}</span>}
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
