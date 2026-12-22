import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
// Links in the current language (/en/… on the English site).
import Link from '../components/LocalLink';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import Navbar from '../components/Navbar';
import WorkCard from '../components/WorkCard';
import { useLang } from '../context/LangContext';
import { apiGetProjects } from '../services/api';
import { fromApiProject, publishedNewest } from '../utils/project';
import { WORK_KINDS, WORK_TABS, kindOf } from '../utils/workKinds';
import { staggerContainer } from '../utils/motion';

const Footer = lazyWithRetry(() => import('../components/Footer'));

const LABELS = {
  ar: {
    title: 'أعمالنا', sub: 'كل ما سلّمناه لعملائنا: مواقع وأنظمة، وتطبيقات، وشبكات ومراقبة، وتصميم وموشن.',
    filter: 'تصفية الأعمال', view: 'استعراض العمل', home: 'الرئيسية', loading: 'جاري التحميل...',
    empty: 'لا توجد أعمال منشورة في هذا التصنيف بعد.', count: (n) => `${n} عمل`,
    ctaTitle: 'تريد مشروعًا مثل هذه؟', cta: 'ابدأ مشروعك',
  },
  en: {
    title: 'Our Work', sub: 'Everything we have delivered: websites and systems, apps, networks and CCTV, design and motion.',
    filter: 'Filter work', view: 'View the work', home: 'Home', loading: 'Loading...',
    empty: 'Nothing published in this category yet.', count: (n) => `${n} ${n === 1 ? 'work' : 'works'}`,
    ctaTitle: 'Want a project like these?', cta: 'Start your project',
  },
};

const tabOf = (p) => WORK_KINDS[kindOf(p.type)].tab;
const setTitle = (t) => { document.title = t; };

// Every published work, filtered by kind. The filter lives in the address
// (/projects?type=infra), so a filtered list can be shared, bookmarked and
// opened from a service ("see our work" on the networks service lands here
// already filtered), and Back returns to the same filter.
const Projects = () => {
  const { lang } = useLang();
  const ar = lang === 'ar';
  const lbl = LABELS[lang];
  const Arrow = ar ? ArrowLeft : ArrowRight;
  const [params, setParams] = useSearchParams();
  const [projects, setProjects] = useState(null);

  useEffect(() => {
    let live = true;
    apiGetProjects()
      .then(res => { if (live) setProjects(publishedNewest(res.data).map(fromApiProject)); })
      .catch(() => { if (live) setProjects([]); });
    return () => { live = false; };
  }, []);

  useEffect(() => { setTitle(`${lbl.title} | ${ar ? 'كودلانكو' : 'Codelanco'}`); }, [lbl.title, ar]);

  const list = projects ?? [];
  const counts = list.reduce((m, p) => m.set(tabOf(p), (m.get(tabOf(p)) ?? 0) + 1), new Map());
  // Only the kinds that have work in them.
  const tabs = WORK_TABS.filter(t => t.key === 'all' || counts.has(t.key));
  const asked = params.get('type');
  // An unknown or empty kind in the address shows everything rather than an
  // empty page; the address is left as it is.
  const current = asked && counts.has(asked) ? asked : 'all';
  const shown = current === 'all' ? list : list.filter(p => tabOf(p) === current);

  const choose = (key) => {
    const next = new URLSearchParams(params);
    if (key === 'all') next.delete('type'); else next.set('type', key);
    setParams(next, { replace: true, preventScrollReset: true });
  };

  return (
    <>
      <Navbar />
      <main data-header="dark" className="min-h-screen pt-28 pb-24 px-6" style={{ backgroundColor: '#0a0f1e' }}>
        <div className="max-w-7xl mx-auto">
          <header className="text-center flex flex-col items-center mb-10">
            <h1 className="text-3xl md:text-5xl font-bold mb-4 tracking-tight text-white">{lbl.title}</h1>
            <p className="text-slate-400 text-lg max-w-2xl leading-relaxed">{lbl.sub}</p>
          </header>

          {tabs.length > 2 && (
            <div role="group" aria-label={lbl.filter} className="flex flex-wrap justify-center gap-2 mb-4">
              {tabs.map(t => {
                const selected = t.key === current;
                const n = t.key === 'all' ? list.length : counts.get(t.key);
                return (
                  <button
                    key={t.key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => choose(t.key)}
                    className={`inline-flex items-center gap-2 px-4 min-h-11 rounded-full text-sm font-medium border transition-colors ${selected
                      ? 'bg-white text-[#0a0f1e] border-white'
                      : 'text-slate-300 border-white/15 hover:border-white/40 hover:text-white'}`}
                  >
                    {ar ? t.ar : t.en}
                    <span className={`font-english text-xs ${selected ? 'text-slate-500' : 'text-slate-500'}`}>{n}</span>
                  </button>
                );
              })}
            </div>
          )}
          <p aria-live="polite" className="text-center text-sm text-slate-500 mb-10">
            {projects === null ? lbl.loading : lbl.count(shown.length)}
          </p>

          {projects !== null && shown.length === 0 && (
            <p className="text-center text-slate-400 py-16">{lbl.empty}</p>
          )}

          <motion.div
            key={current}
            variants={staggerContainer(0.04)}
            initial="hidden"
            animate="visible"
            className="flex flex-wrap justify-center gap-6"
          >
            {shown.map(p => <WorkCard key={p.id} project={p} ar={ar} viewLabel={lbl.view} />)}
          </motion.div>

          {shown.length > 0 && (
            <div className="mt-16 text-center">
              <p className="text-white text-xl font-bold mb-4">{lbl.ctaTitle}</p>
              <Link to="/#contact" className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-6 py-3 rounded-xl font-semibold no-underline transition-colors">
                {lbl.cta}
                <Arrow size={18} aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      </main>
      <Suspense fallback={null}><Footer /></Suspense>
    </>
  );
};

export default Projects;
