import { useState, useEffect, Suspense } from 'react';
import { useParams } from 'react-router-dom';
// Links in the current language (/en/… on the English site).
import Link from '../components/LocalLink';
import { ArrowLeft, ArrowRight, Check, ChevronDown } from 'lucide-react';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import Navbar from '../components/Navbar';
import BrandedLoader from '../components/BrandedLoader';
import NoIndex from '../components/NoIndex';
import { useLang } from '../context/LangContext';
import { useSettings } from '../context/SettingsContext';
import { apiGetServices, apiGetProjects } from '../services/api';
import { TRACKS, SHARED_FAQ, kindForSlug } from '../content/services';
import { fromApiService, isActiveService, worksFor, workTabFor, workTabsOf } from '../utils/serviceModel';
import { fromApiProject } from '../utils/project';
import { SOCIAL_ICONS } from '../utils/socialIcons';
import { requestContactDraft, serviceText, waLink, setPageLine } from '../utils/contactDraft';

const Footer = lazyWithRetry(() => import('../components/Footer'));

const LABELS = {
  ar: {
    back: 'كل الخدمات', loading: 'جاري التحميل...', notFound: 'لم نعثر على هذه الخدمة', notFoundSub: 'ربما تغيّر رابطها.',
    problem: 'المشكلة', outcome: 'النتيجة', get: 'ما تستلمه', tech: 'التقنيات والأدوات', works: 'أعمال ذات صلة', allWorks: 'كل أعمال هذا المجال',
    faq: 'أسئلة شائعة', ctaTitle: 'لديك مشروع في هذا المجال؟', ctaSub: 'أرسل لنا وصفًا مختصرًا لما تحتاجه، ونتواصل معك لنفهم التفاصيل.',
    start: 'ابدأ مشروعك', wa: 'راسلنا على واتساب', more: 'خدمات أخرى في هذا المسار',
  },
  en: {
    back: 'All services', loading: 'Loading...', notFound: 'We could not find this service', notFoundSub: 'Its link may have changed.',
    problem: 'The problem', outcome: 'The result', get: 'What you get', tech: 'Technology & tools', works: 'Related work', allWorks: 'All work in this field',
    faq: 'Questions', ctaTitle: 'Have a project in this field?', ctaSub: 'Send us a short description of what you need, and we will get back to you to go through the details.',
    start: 'Start your project', wa: 'Message us on WhatsApp', more: 'More in this track',
  },
};

const setMeta = (selector, attr, value, create) => {
  if (!value) return;
  let el = document.querySelector(selector);
  if (!el) { el = create(); document.head.appendChild(el); }
  el.setAttribute(attr, value);
};
const setTitle = (t) => { document.title = t; };
const propMeta = (prop) => () => { const m = document.createElement('meta'); m.setAttribute('property', prop); return m; };

// How many related works the page shows; the rest are one link away.
const WORKS_SHOWN = 6;

const ServiceDetails = () => {
  const { slug } = useParams();
  const { lang } = useLang();
  const settings = useSettings();
  const ar = lang === 'ar';
  const lbl = LABELS[lang];
  const Back = ar ? ArrowRight : ArrowLeft;
  const Forward = ar ? ArrowLeft : ArrowRight;
  const kind = kindForSlug(slug);

  // All services (the page also lists the others in the same track) and all
  // works; both requests are shared with the home page (services/api.js).
  const [services, setServices] = useState(null);
  const [projects, setProjects] = useState([]);
  useEffect(() => {
    let live = true;
    apiGetServices()
      .then(res => { if (live) setServices((res.data ?? []).filter(isActiveService).map(fromApiService)); })
      .catch(() => { if (live) setServices([]); });
    apiGetProjects()
      .then(res => { if (live) setProjects(res.data ?? []); })
      .catch(() => {});
    return () => { live = false; };
  }, []);

  const service = services?.find(s => s.kind === kind && s.content) ?? null;
  const title = service ? (ar ? service.title : (service.titleEn || service.title)) : '';
  const c = service?.content;
  const outcome = c ? (ar ? c.outcomeAr : c.outcomeEn) : '';
  // Under the title: the admin's own description of the service; the outcome
  // is said once, in the problem / result pair below.
  const lead = service ? ((ar ? service.desc : (service.descEn || service.desc)) || outcome) : '';

  useEffect(() => {
    if (!service) return;
    setTitle(`${title} | ${ar ? 'كودلانكو' : 'Codelanco'}`);
    setMeta('meta[name="description"]', 'content', lead, () => Object.assign(document.createElement('meta'), { name: 'description' }));
    setMeta('meta[property="og:title"]', 'content', title, propMeta('og:title'));
    setMeta('meta[property="og:description"]', 'content', lead, propMeta('og:description'));
  }, [service, title, lead, ar]);

  // The floating WhatsApp button opens with this service's line while it is open.
  useEffect(() => {
    if (!service) return undefined;
    setPageLine((isAr) => serviceText(isAr ? service.title : (service.titleEn || service.title), isAr));
    return () => setPageLine(null);
  }, [service]);

  if (!kind || (services && !service)) return (
    <>
      <NoIndex />
      <Navbar />
      <main className="min-h-screen flex flex-col items-center justify-center px-6 text-center">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">{lbl.notFound}</h1>
        <p className="text-gray-600 dark:text-slate-400 mb-8">{lbl.notFoundSub}</p>
        <Link to="/#services" className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-6 py-3 rounded-xl font-semibold no-underline transition-colors">
          <Back size={18} aria-hidden="true" />
          {lbl.back}
        </Link>
      </main>
      <Suspense fallback={null}><Footer /></Suspense>
    </>
  );

  if (!service) return (
    <>
      <Navbar />
      <BrandedLoader />
    </>
  );

  const track = TRACKS.find(t => t.key === c.track);
  const works = worksFor(service, projects).slice(0, WORKS_SHOWN).map(fromApiProject);
  const tab = workTabFor(service, workTabsOf(projects));
  const siblings = services.filter(s => s !== service && s.content?.track === c.track);
  const faq = [...c.faq, ...SHARED_FAQ];
  // Both ways in start with this service named, and the form's type chosen.
  const waHref = waLink(settings.whatsapp, serviceText(title, ar));
  const toForm = () => requestContactDraft(serviceText(title, ar), c.track);
  const WaIcon = SOCIAL_ICONS.whatsapp;

  const h2 = 'text-xl md:text-2xl font-bold text-gray-900 dark:text-white mb-5';

  return (
    <>
      <Navbar />
      <main className="min-h-screen pt-28 pb-24 px-6">
        <div className="max-w-5xl mx-auto">
          <Link to="/#services" className="inline-flex items-center gap-2 min-h-11 text-sm text-gray-600 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white no-underline mb-6 transition-colors">
            <Back size={16} aria-hidden="true" />
            {lbl.back}
          </Link>

          <header className="mb-12">
            {track && (
              <span className="inline-block font-mono text-xs text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-500/10 px-2.5 py-1 rounded mb-4">
                {ar ? track.ar : track.en}
              </span>
            )}
            <h1 className="text-3xl md:text-5xl font-bold tracking-tight ltr:leading-tight rtl:leading-[1.45] text-gray-900 dark:text-white mb-4">{title}</h1>
            <p className="text-lg md:text-xl text-gray-700 dark:text-slate-300 leading-relaxed max-w-3xl">{lead}</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link to="/#contact" onClick={toForm} className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-6 py-3 rounded-xl font-semibold no-underline transition-colors">
                {lbl.start}
                <Forward size={18} aria-hidden="true" />
              </Link>
              {waHref && (
                <a href={waHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 min-h-11 text-gray-700 dark:text-slate-300 hover:text-green-600 dark:hover:text-green-400 font-medium no-underline transition-colors">
                  <WaIcon size={17} aria-hidden="true" className="text-green-500" />
                  {lbl.wa}
                </a>
              )}
            </div>
          </header>

          {/* Problem and result side by side: what the visitor has now, and
              what they will have. */}
          <section className="grid md:grid-cols-2 gap-4 mb-14" aria-label={`${lbl.problem} / ${lbl.outcome}`}>
            <div className="rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.03] p-6">
              <h2 className="text-sm font-semibold text-gray-500 dark:text-slate-400 mb-2">{lbl.problem}</h2>
              <p className="text-gray-800 dark:text-slate-200 leading-relaxed">{ar ? c.problemAr : c.problemEn}</p>
            </div>
            <div className="rounded-2xl border border-blue-200 dark:border-blue-500/25 bg-blue-50/60 dark:bg-blue-500/[0.06] p-6">
              <h2 className="text-sm font-semibold text-blue-700 dark:text-blue-300 mb-2">{lbl.outcome}</h2>
              <p className="text-gray-800 dark:text-slate-200 leading-relaxed">{outcome}</p>
            </div>
          </section>

          <section className="mb-14">
            <h2 className={h2}>{lbl.get}</h2>
            <ul className="grid sm:grid-cols-2 gap-3">
              {c.deliverables.map((d, i) => (
                <li key={i} className="flex items-start gap-3 rounded-xl border border-gray-200 dark:border-white/10 p-4 text-gray-800 dark:text-slate-200">
                  <Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" />
                  <span>{ar ? d.ar : d.en}</span>
                </li>
              ))}
            </ul>
            {service.tags.length > 0 && (
              <div className="mt-6">
                <h3 className="text-xs font-semibold text-gray-500 dark:text-slate-400 mb-2">{lbl.tech}</h3>
                <ul dir="ltr" className={`flex flex-wrap gap-2 ${ar ? 'justify-end' : ''}`}>
                  {service.tags.map(t => (
                    <li key={t} className="font-mono text-xs px-2.5 py-1 rounded bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-slate-300 border border-gray-200 dark:border-white/10">{t}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Real works only; the section is left out when none is published. */}
          {works.length > 0 && (
            <section className="mb-14">
              <div className="flex flex-wrap items-baseline justify-between gap-3 mb-5">
                <h2 className={`${h2} mb-0`}>{lbl.works}</h2>
                {tab && (
                  <Link to={`/projects?type=${tab}`} className="inline-flex items-center gap-1 min-h-11 text-sm font-semibold text-blue-600 dark:text-blue-400 no-underline">
                    {lbl.allWorks}
                    <Forward size={15} aria-hidden="true" />
                  </Link>
                )}
              </div>
              <ul className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {works.map(w => (
                  <li key={w.id}>
                    <Link to={`/projects/${w.id}`} className="group block rounded-xl overflow-hidden border border-gray-200 dark:border-white/10 hover:border-blue-400/60 transition-colors no-underline">
                      <div className="aspect-[16/10] bg-gray-100 dark:bg-white/5 overflow-hidden">
                        {w.image && <img src={w.image} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transform-none" />}
                      </div>
                      <span className="block p-3">
                        <span className="block text-sm font-semibold text-gray-900 dark:text-white leading-snug line-clamp-2">{ar ? w.title : (w.titleEn || w.title)}</span>
                        {(w.category || w.categoryEn) && <span className="block mt-1 text-xs text-gray-500 dark:text-slate-400 line-clamp-1">{ar ? w.category : w.categoryEn}</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="mb-14">
            <h2 className={h2}>{lbl.faq}</h2>
            <div className="divide-y divide-gray-200 dark:divide-white/10 border-y border-gray-200 dark:border-white/10">
              {faq.map((f, i) => (
                <details key={i} className="group py-1">
                  <summary className="flex items-center justify-between gap-4 cursor-pointer list-none min-h-12 py-3 font-semibold text-gray-900 dark:text-white [&::-webkit-details-marker]:hidden">
                    {ar ? f.qAr : f.qEn}
                    <ChevronDown size={18} aria-hidden="true" className="shrink-0 text-gray-400 transition-transform duration-200 group-open:rotate-180" />
                  </summary>
                  <p className="pb-4 text-gray-600 dark:text-slate-300 leading-relaxed">{ar ? f.aAr : f.aEn}</p>
                </details>
              ))}
            </div>
          </section>

          <section className="rounded-2xl p-8 md:p-10 text-center bg-[#050810] text-white mb-14">
            <h2 className="text-2xl md:text-3xl font-bold mb-3">{lbl.ctaTitle}</h2>
            <p className="text-slate-300 mb-7 max-w-xl mx-auto leading-relaxed">{lbl.ctaSub}</p>
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
              <Link to="/#contact" onClick={toForm} className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-6 py-3 rounded-xl font-semibold no-underline transition-colors">
                {lbl.start}
                <Forward size={18} aria-hidden="true" />
              </Link>
              {waHref && (
                <a href={waHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 min-h-11 text-slate-300 hover:text-green-400 font-medium no-underline transition-colors">
                  <WaIcon size={17} aria-hidden="true" className="text-green-500" />
                  {lbl.wa}
                </a>
              )}
            </div>
          </section>

          {siblings.length > 0 && (
            <nav aria-label={lbl.more}>
              <h2 className="text-sm font-semibold text-gray-500 dark:text-slate-400 mb-3">{lbl.more}</h2>
              <ul className="flex flex-wrap gap-3">
                {siblings.map(s => (
                  <li key={s.id}>
                    <Link to={`/services/${s.content.slug}`} className="inline-flex items-center gap-2 min-h-11 px-4 rounded-full border border-gray-200 dark:border-white/10 text-sm text-gray-700 dark:text-slate-300 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-300 no-underline transition-colors">
                      {ar ? s.title : (s.titleEn || s.title)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </div>
      </main>
      <Suspense fallback={null}><Footer /></Suspense>
    </>
  );
};

export default ServiceDetails;
