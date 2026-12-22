import { useState, useEffect } from 'react';
// Links in the current language (/ar/… on the Arabic site).
import Link from '../components/LocalLink';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useLang } from '../context/LangContext';
import { apiGetProjects } from '../services/api';
import { staggerContainer } from '../utils/motion';
import { fromApiProject, publishedNewest } from '../utils/project';
import { HOME_WORK_IDS, HOME_WORK_COUNT } from '../utils/featuredIds';
import WorkCard from '../components/WorkCard';

const LABELS = {
  ar: {
    title: 'أعمالنا',
    sub: 'مختارات من قطاعات مختلفة — اضغط أي عمل لاستعراض تفاصيله.',
    view: 'استعراض العمل',
    all: (n) => `كل الأعمال (${n})`,
  },
  en: {
    title: 'Our Work',
    sub: 'A selection across sectors — open any piece to see the detail.',
    view: 'View the work',
    all: (n) => `All work (${n})`,
  },
};

// The home page's selection: the chosen ids in their order, topped up with the
// newest works if some are no longer published.
const homeSelection = (newest) => {
  const chosen = HOME_WORK_IDS.map(id => newest.find(p => p.id === id)).filter(Boolean);
  const rest = newest.filter(p => !chosen.includes(p));
  return [...chosen, ...rest].slice(0, HOME_WORK_COUNT);
};

// Six works, not all of them: the section used to hold every work in tabs —
// 24 cards, the longest stretch of the page. The full list, with filters, is
// one link away at /projects.
const Portfolio = () => {
  const { lang } = useLang();
  const ar = lang === 'ar';
  const lbl = LABELS[lang];
  const Arrow = ar ? ArrowLeft : ArrowRight;
  const [works, setWorks] = useState([]);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    apiGetProjects()
      .then(res => {
        const newest = publishedNewest(res.data);
        setTotal(newest.length);
        setWorks(homeSelection(newest).map(fromApiProject));
      })
      .catch(() => {});
  }, []);

  // Nothing real to show yet — keep the anchor target, show no content.
  if (works.length === 0) return <section id="portfolio" />;

  return (
    <section id="portfolio" data-header="dark" className="relative z-10 py-24 w-full overflow-hidden" style={{ backgroundColor: '#0a0f1e' }}>
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[60%] pointer-events-none"
        style={{ background: 'radial-gradient(ellipse 55% 100% at 50% 0%, rgba(26,127,255,0.12), transparent 70%)' }}
      />

      <div className="relative max-w-7xl mx-auto px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
          transition={{ duration: 0.5 }}
          className="text-center flex flex-col items-center mb-12"
        >
          <span className="sec-index mb-3 !text-[#1a7fff]">02 — {lang === 'ar' ? 'الأعمال' : 'Work'}</span>
          <h2 className="text-3xl md:text-5xl font-bold mb-4 tracking-tight text-white">{lbl.title}</h2>
          <p className="text-slate-400 text-lg max-w-2xl mx-auto leading-relaxed">{lbl.sub}</p>
        </motion.div>

        <motion.div
          variants={staggerContainer(0.08)}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.05 }}
          className="flex flex-wrap justify-center gap-6"
        >
          {works.map(p => <WorkCard key={p.id} project={p} ar={ar} viewLabel={lbl.view} />)}
        </motion.div>

        {total > works.length && (
          <div className="mt-12 flex justify-center">
            <Link
              to="/projects"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 hover:border-white/50 px-6 py-3 min-h-11 text-white font-semibold no-underline transition-colors"
            >
              {lbl.all(total)}
              <Arrow size={18} aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
};

export default Portfolio;
