import { useState, useEffect, useRef } from 'react';
// Links in the current language (/ar/… on the Arabic site).
import Link from '../components/LocalLink';
import { motion, useScroll, useTransform } from 'framer-motion';
import { useLang } from '../context/LangContext';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { apiGetServices, apiGetProjects } from '../services/api';
import { fromApiService, isActiveService, groupByTrack, workTabsOf, workTabFor } from '../utils/serviceModel';
import TiltCard from '../components/TiltCard';
import { fadeUp, staggerContainer } from '../utils/motion';
import ServiceArt from '../components/illustrations/ServiceArt';

const LABELS = {
  ar: { title: 'خدماتنا', sub: 'ثلاثة مسارات تحت سقف واحد: البرمجيات، والشبكات التي تعمل عليها، والتصميم والمحتوى.', seeWork: 'شاهد أعمالنا', details: 'تفاصيل الخدمة', get: 'تستلم' },
  en: { title: 'What We Do', sub: 'Three tracks under one roof: software, the networks it runs on, and design and content.', seeWork: 'See our work', details: 'Service details', get: 'You get' },
};

// Shown only when the API fails or has no services. Same nine services, same
// tracks: titles here are matched by serviceModel like the live ones.
const FALLBACK = [
  { title: 'تطوير وبرمجة أنظمة الويب', title_en: 'Web Systems Development', description: 'بناء أنظمة سحابية وتطبيقات ويب مخصصة لتلبية احتياجات الشركات، مع لوحات تحكم متكاملة.', description_en: 'Custom cloud systems and web applications, with integrated dashboards.', tags: 'React, Laravel' },
  { title: 'تطوير تطبيقات الهواتف الذكية', title_en: 'Mobile Apps Development', description: 'تطبيقات سريعة لمنصتي أندرويد و iOS.', description_en: 'Fast apps for Android and iOS.', tags: 'Flutter, Dart' },
  { title: 'الأمن السيبراني وحلول الشبكات', title_en: 'Cybersecurity & Network Solutions', description: 'تصميم وإدارة الشبكات وإعداد السيرفرات وتأمين نقل البيانات.', description_en: 'Network design and management, server setup and secure data transfer.', tags: 'MikroTik, Linux, VPN' },
  { title: 'تأسيس البنية التحتية للشبكات', title_en: 'Network Infrastructure Setup', description: 'تمديدات UTP والألياف الضوئية وخزائن الشبكة والسويتشات.', description_en: 'UTP and fibre cabling, cabinets and switches.', tags: 'MikroTik, Fiber Optics' },
  { title: 'تركيب أنظمة البدالات الشبكية', title_en: 'IP PBX Systems Installation', description: 'أنظمة اتصال داخلي تربط المكاتب والفروع.', description_en: 'Internal VoIP systems linking offices and branches.', tags: 'Grandstream, VoIP' },
  { title: 'تركيب كاميرات المراقبة الأمنية', title_en: 'CCTV & Security Cameras Installation', description: 'كاميرات شبكية بتسجيل مركزي ومتابعة عن بُعد.', description_en: 'IP cameras with central recording and remote viewing.', tags: 'IP Cameras, NVR' },
  { title: 'تصميم واجهات وتجربة المستخدم', title_en: 'UI/UX Design', description: 'تصاميم تسهّل تفاعل المستخدم مع الأنظمة والمنصات الرقمية.', description_en: 'Designs that make digital platforms easier to use.', tags: 'Figma' },
  { title: 'إدارة حسابات التواصل الاجتماعي', title_en: 'Social Media Management', description: 'خطة محتوى شهرية ومنشورات منتظمة وتقارير أداء.', description_en: 'A monthly content plan, regular posts and performance reports.', tags: 'Instagram, Facebook' },
  { title: 'تصميم البوسترات والموشن جرافيك', title_en: 'Posters & Motion Graphics', description: 'بوسترات وإعلانات وفيديوهات موشن جرافيك.', description_en: 'Posters, ads and motion-graphics videos.', tags: 'Photoshop, After Effects' },
].map(fromApiService);

// Card widths by how many services a track has: four sit in a row on wide
// screens, three otherwise; two or one stay centred (flex-wrap + justify-center).
// Computed against the 1.5rem gap so rows fill exactly.
const cardWidth = (count) => (count >= 4
  ? 'w-full sm:w-[calc((100%-1.5rem)/2)] xl:w-[calc((100%-4.5rem)/4)]'
  : 'w-full sm:w-[calc((100%-1.5rem)/2)] lg:w-[calc((100%-3rem)/3)]');

const Services = () => {
  const { lang } = useLang();
  // null until the API answers: the placeholder list used to render first and
  // then be swapped for the real one, which read as cards appearing late or
  // out of order. The fallback is shown only when the request fails or
  // returns nothing.
  const [items, setItems] = useState(null);
  // Portfolio tabs that have published work — a card links to its examples
  // only when there are some to see.
  const [workTabs, setWorkTabs] = useState(() => new Set());
  const sectionRef = useRef(null);

  // انتقال مرتبط بالتمرير — القسم كامل يرتفع/يكبر تدريجياً وهو يدخل من أسفل
  // الشاشة، فيبدو الانتقال بينه وبين خروج الهيرو متصلاً.
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start end', 'start 0.3'] });
  const enterY = useTransform(scrollYProgress, [0, 1], [90, 0]);
  const enterScale = useTransform(scrollYProgress, [0, 1], [0.96, 1]);

  useEffect(() => {
    apiGetServices()
      .then(res => {
        const active = (res.data ?? []).filter(isActiveService);
        setItems(active.length > 0 ? active.map(fromApiService) : FALLBACK);
      })
      .catch(() => setItems(FALLBACK));
    apiGetProjects()
      .then(res => setWorkTabs(workTabsOf(res.data)))
      .catch(() => {});
  }, []);

  const lbl = LABELS[lang];
  const ar = lang === 'ar';
  const Arrow = ar ? ArrowLeft : ArrowRight;
  const groups = items ? groupByTrack(items) : [];

  return (
    <section id="services" ref={sectionRef} className="py-24 px-6 relative z-10 bg-white dark:bg-[#050810]">
      <div className="max-w-7xl mx-auto">
      <motion.div style={{ y: enterY, scale: enterScale }}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-100px' }}
        transition={{ duration: 0.5 }}
        className="text-center flex flex-col items-center"
      >
        <span className="sec-index mb-3">01 — {lang === 'ar' ? 'الخدمات' : 'Services'}</span>
        <h2 className="text-3xl md:text-5xl font-bold mb-4 tracking-tight">{lbl.title}</h2>
        <p className="text-gray-600 dark:text-slate-300 text-lg max-w-2xl mx-auto mb-16 leading-relaxed">{lbl.sub}</p>
      </motion.div>

      {/* One reveal for the whole grid: every card starts as soon as the grid
          enters the screen, instead of each track waiting for its own trigger.
          It mounts only once the services are here: mounted earlier, around
          an empty placeholder, it fired at once when the section was already
          on screen (arriving from the menu's "Services" link), and the cards
          that arrived after it stayed invisible. */}
      {!items && <div aria-hidden="true" style={{ minHeight: 600 }} />}
      {items && (
      <motion.div
        variants={staggerContainer(0.05)}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.05 }}
      >
      {groups.map((group, gi) => (
        <div key={group.track?.key ?? `g${gi}`} className={gi > 0 ? 'mt-20' : ''}>
          {/* The track: its name, and one line on what it is for. */}
          {group.track && (
            <motion.div variants={fadeUp} className="mb-8 flex flex-col items-center text-center">
              <h3 className="flex items-center gap-3 text-2xl md:text-3xl font-bold text-gray-900 dark:text-white">
                <span aria-hidden="true" className="font-mono text-sm text-blue-600 dark:text-blue-400">0{gi + 1}</span>
                {ar ? group.track.ar : group.track.en}
              </h3>
              <p className="mt-2 text-gray-600 dark:text-slate-400 max-w-xl leading-relaxed">
                {ar ? group.track.pitchAr : group.track.pitchEn}
              </p>
            </motion.div>
          )}
          <motion.div variants={staggerContainer(0.05)} className="flex flex-wrap justify-center gap-6">
            {group.items.map((srv, idx) => {
              const c = srv.content;
              const tab = workTabFor(srv, workTabs);
              const title = ar ? srv.title : (srv.titleEn || srv.title);
              return (
                <TiltCard
                  key={srv.id ?? idx}
                  // Anchor for the footer's service links.
                  id={srv.id ? `service-${srv.id}` : undefined}
                  variants={fadeUp}
                  className={`${cardWidth(group.items.length)} flex flex-col bg-white dark:bg-[#111827] border border-gray-200 dark:border-white/10 rounded-2xl relative overflow-hidden group hover:border-blue-400/60 dark:hover:border-blue-500/40 transition-[transform,border-color] duration-300 hover:-translate-y-2 shadow-sm hover:shadow-[0_20px_60px_rgba(1,88,176,0.18)] dark:shadow-none dark:hover:shadow-[0_20px_60px_rgba(0,0,0,0.5)]`}
                >
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-0 h-1 z-10 opacity-60 group-hover:opacity-100 transition-opacity duration-300"
                    style={{ background: 'linear-gradient(90deg, #0158B0, #1a7fff)' }}
                  />

                  <ServiceArt service={srv} />

                  <div className="relative flex flex-col flex-1 p-6">
                    <h4 className="text-xl font-bold mb-3 text-gray-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors leading-snug">
                      {title}
                    </h4>

                    {/* The problem first, in the visitor's words, then what
                        changes. Without page content, the admin's description. */}
                    {c ? (
                      <>
                        <p className="text-gray-500 dark:text-slate-400 text-sm leading-relaxed mb-2">{ar ? c.problemAr : c.problemEn}</p>
                        <p className="text-gray-800 dark:text-slate-200 text-[0.95rem] font-medium leading-relaxed mb-5">{ar ? c.outcomeAr : c.outcomeEn}</p>
                      </>
                    ) : (
                      <p className="text-gray-600 dark:text-slate-300 text-sm leading-relaxed mb-5">{ar ? srv.desc : (srv.descEn || srv.desc)}</p>
                    )}

                    {c?.deliverables?.length > 0 && (
                      <div className="mb-5">
                        <p className="text-xs font-semibold text-gray-500 dark:text-slate-400 mb-2">{lbl.get}</p>
                        <ul className="space-y-1.5 text-sm text-gray-700 dark:text-slate-300">
                          {c.deliverables.slice(0, 3).map((d, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <Check size={15} aria-hidden="true" className="mt-1 shrink-0 text-blue-600 dark:text-blue-400" />
                              <span>{ar ? d.ar : d.en}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Technologies: a secondary line, not the headline. */}
                    {srv.tags.length > 0 && (
                      <p dir="ltr" className={`mt-auto font-mono text-xs text-gray-400 dark:text-slate-500 leading-relaxed ${ar ? 'text-right' : 'text-left'}`}>
                        {srv.tags.slice(0, 4).join(' · ')}
                      </p>
                    )}

                    <div className={`${srv.tags.length > 0 ? 'mt-5' : 'mt-auto'} pt-4 border-t border-gray-100 dark:border-white/5 flex flex-wrap items-center gap-x-5 gap-y-2`}>
                      {c && (
                        <Link
                          to={`/services/${c.slug}`}
                          className="inline-flex items-center gap-1.5 min-h-11 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors no-underline"
                        >
                          {lbl.details}
                          <span className="sr-only">: {title}</span>
                          <Arrow size={15} aria-hidden="true" />
                        </Link>
                      )}
                      {/* Opens the works filtered to this service; hidden when
                          none is published. */}
                      {tab && (
                        <Link
                          to={`/projects?type=${tab}`}
                          className="inline-flex items-center min-h-11 text-sm font-medium text-gray-600 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white transition-colors no-underline"
                        >
                          {lbl.seeWork}
                          <span className="sr-only">: {title}</span>
                        </Link>
                      )}
                    </div>
                  </div>
                </TiltCard>
              );
            })}
          </motion.div>
        </div>
      ))}
      </motion.div>
      )}
      </motion.div>
      </div>
    </section>
  );
};

export default Services;
