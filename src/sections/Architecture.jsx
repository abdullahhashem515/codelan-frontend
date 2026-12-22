import { useState, useEffect, useRef } from 'react';
import { useLang } from '../context/LangContext';
import { apiGetProjects } from '../services/api';
import { fromApiProject } from '../utils/project';
import Link from '../components/LocalLink';

// "Every layer, one team": the stack a business runs on, drawn as an
// engineering diagram — interfaces, application, data, and the network on
// site — each layer naming the services that build it. Beside it, the
// technologies that actually appear in the published work, counted from the
// works themselves (never a typed-in list).
//
// No animation library: the connectors draw in once when the section comes
// into view (one IntersectionObserver), and a single packet travels down the
// spine in CSS. Both are off with reduced motion.

const LAYERS = [
  {
    id: 'L1', en: 'Interfaces', ar: 'الواجهات',
    noteEn: 'What your customers and staff touch.', noteAr: 'ما يستخدمه عملاؤك وموظفوك.',
    nodes: [
      { en: 'Web apps', ar: 'تطبيقات الويب', to: '/services/web-systems' },
      { en: 'Mobile apps', ar: 'تطبيقات الجوال', to: '/services/mobile-apps' },
      { en: 'UI / UX', ar: 'تصميم الواجهات', to: '/services/ui-ux-design' },
    ],
  },
  {
    id: 'L2', en: 'Application', ar: 'التطبيق',
    noteEn: 'The logic, the dashboard and the API between them.', noteAr: 'المنطق ولوحة التحكم والـ API بينهما.',
    nodes: [
      { en: 'REST APIs', ar: 'واجهات REST' },
      { en: 'Admin dashboards', ar: 'لوحات التحكم' },
      { en: 'Integrations', ar: 'التكاملات' },
    ],
  },
  {
    id: 'L3', en: 'Data', ar: 'البيانات',
    noteEn: 'Where the records live, and how they are kept safe.', noteAr: 'أين تُحفظ السجلات وكيف تُحمى.',
    nodes: [
      { en: 'Databases', ar: 'قواعد البيانات' },
      { en: 'Cloud hosting', ar: 'الاستضافة السحابية' },
      { en: 'Storage & backup', ar: 'التخزين والنسخ الاحتياطي' },
    ],
  },
  {
    id: 'L4', en: 'Network & site', ar: 'الشبكة والموقع',
    noteEn: 'The physical layer everything above runs on.', noteAr: 'الطبقة المادية التي يعمل عليها كل ما سبق.',
    nodes: [
      { en: 'Structured cabling', ar: 'التمديدات الشبكية', to: '/services/network-infrastructure' },
      { en: 'Firewalls', ar: 'الجدران النارية', to: '/services/network-security' },
      { en: 'CCTV', ar: 'كاميرات المراقبة', to: '/services/cctv' },
      { en: 'IP PBX', ar: 'البدالات الشبكية', to: '/services/ip-pbx' },
    ],
  },
];

const T = {
  en: {
    eyebrow: 'Architecture', title: 'Every layer, one team',
    sub: 'Most projects fail between suppliers: the app team blames the network, the network team blames the app. We build the whole stack, so there is one owner from the screen to the cable.',
    stack: 'Technologies in our delivered work', stackNote: (n) => `Counted from ${n} published projects`, uses: (k) => `${k} ${k === 1 ? 'project' : 'projects'}`,
    layer: 'Layer',
  },
  ar: {
    eyebrow: 'البنية', title: 'كل الطبقات، فريق واحد',
    sub: 'تتعثر أغلب المشاريع بين المورّدين: فريق التطبيق يلوم الشبكة، وفريق الشبكة يلوم التطبيق. نحن نبني الطبقات كلها، فيبقى لمشروعك مسؤول واحد من الشاشة حتى الكابل.',
    stack: 'التقنيات في أعمالنا المسلَّمة', stackNote: (n) => `محسوبة من ${n} عملًا منشورًا`, uses: (k) => `${k} ${k === 1 ? 'عمل' : k === 2 ? 'عملان' : k <= 10 ? 'أعمال' : 'عملًا'}`,
    layer: 'الطبقة',
  },
};

// How many published works name each technology. Spellings that differ only
// in case are one entry.
const countStack = (list) => {
  const active = (list ?? []).filter(p => !p.status || p.status === 'active').map(fromApiProject);
  const counts = new Map();
  for (const p of active) {
    // Specs such as "6 TB storage" sit in the same list; they are not technologies.
    for (const raw of new Set(p.stack.map(s => String(s).trim()).filter(s => s && !/^\d/.test(s)))) {
      const key = raw.toLowerCase();
      const prev = counts.get(key);
      counts.set(key, { name: prev?.name ?? raw, n: (prev?.n ?? 0) + 1 });
    }
  }
  return { total: active.length, items: [...counts.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)) };
};

const SHOWN = 14;

const Architecture = () => {
  const { lang } = useLang();
  const ar = lang === 'ar';
  const t = T[lang];
  const [stack, setStack] = useState({ total: 0, items: [] });
  const [drawn, setDrawn] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    let live = true;
    apiGetProjects().then(res => { if (live) setStack(countStack(res.data)); }).catch(() => {});
    return () => { live = false; };
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setDrawn(true); return undefined; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setDrawn(true); io.disconnect(); } }, { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const top = stack.items.slice(0, SHOWN);
  const max = top[0]?.n || 1;

  return (
    <section id="architecture" ref={ref} data-drawn={drawn || undefined} className="arch relative z-10 py-24 bg-white dark:bg-[#050810] border-t border-gray-200 dark:border-white/5 overflow-hidden">
      <div aria-hidden="true" className="eng-grid absolute inset-0 pointer-events-none" />
      <div className="relative max-w-7xl mx-auto px-6">
        <header className="max-w-3xl mb-14">
          <span className="sec-index">03 — {t.eyebrow}</span>
          <h2 className="mt-3 text-3xl md:text-4xl font-bold text-gray-900 dark:text-white ltr:leading-tight rtl:leading-[1.4]">{t.title}</h2>
          <p className="mt-4 text-gray-600 dark:text-slate-300 text-lg leading-relaxed">{t.sub}</p>
        </header>

        <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* The diagram */}
          <ol className="lg:col-span-8 relative list-none">
            {/* The spine joining the layers, with one packet travelling down it. */}
            <span aria-hidden="true" className="arch-spine absolute start-[1.1rem] top-6 bottom-6 w-px bg-gray-300 dark:bg-white/15">
              <span className="arch-packet absolute -start-[3px] w-[7px] h-[7px] rounded-full bg-[#0158B0] dark:bg-[#1a7fff]" />
            </span>
            {LAYERS.map((layer, i) => (
              <li key={layer.id} className="arch-layer relative ps-12 pb-8 last:pb-0" style={{ '--i': i }}>
                <span aria-hidden="true" className="absolute start-[0.6rem] top-3 w-[1.1rem] h-[1.1rem] rounded-sm border-2 border-[#0158B0] dark:border-[#1a7fff] bg-white dark:bg-[#050810]" />
                <div className="rounded-lg border border-gray-200 dark:border-white/10 bg-white/80 dark:bg-white/[0.02] backdrop-blur-[2px]">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 pt-4 pb-3 border-b border-gray-100 dark:border-white/5">
                    <h3 className="font-bold text-gray-900 dark:text-white">
                      <span className="font-mono text-xs text-[#0158B0] dark:text-[#1a7fff] me-2">{layer.id}</span>
                      {ar ? layer.ar : layer.en}
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-slate-400">{ar ? layer.noteAr : layer.noteEn}</p>
                  </div>
                  <ul className="flex flex-wrap gap-2 p-4 list-none">
                    {layer.nodes.map((n) => {
                      const label = ar ? n.ar : n.en;
                      const cls = `arch-node inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm ${ar ? '' : 'font-mono'} border-gray-200 dark:border-white/10 text-gray-700 dark:text-slate-300`;
                      return (
                        <li key={n.en}>
                          {n.to
                            ? <Link to={n.to} className={`${cls} hover:border-[#0158B0] hover:text-[#0158B0] dark:hover:border-[#1a7fff] dark:hover:text-white transition-colors no-underline`}><span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-current opacity-60" />{label}</Link>
                            : <span className={cls}><span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-current opacity-40" />{label}</span>}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </li>
            ))}
          </ol>

          {/* Technologies, counted from the published works */}
          {top.length > 0 && (
            <aside className="lg:col-span-4 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50/80 dark:bg-white/[0.02]">
              <div className="px-5 pt-4 pb-3 border-b border-gray-200 dark:border-white/10">
                <h3 className="font-bold text-gray-900 dark:text-white">{t.stack}</h3>
                <p className="mt-1 text-xs text-gray-500 dark:text-slate-400">{t.stackNote(stack.total)}</p>
              </div>
              <ul className="list-none divide-y divide-gray-200/70 dark:divide-white/5">
                {top.map((s) => (
                  <li key={s.name} className="px-5 py-2.5">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span dir="ltr" className="font-mono text-gray-800 dark:text-slate-200 truncate">{s.name}</span>
                      <span className="shrink-0 text-xs text-gray-500 dark:text-slate-400">{t.uses(s.n)}</span>
                    </div>
                    <div aria-hidden="true" className="mt-1.5 h-[3px] rounded-full bg-gray-200 dark:bg-white/5 overflow-hidden">
                      <div className="arch-bar h-full rounded-full bg-[#0158B0] dark:bg-[#1a7fff]" style={{ '--w': `${Math.max(6, (s.n / max) * 100)}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </aside>
          )}
        </div>
      </div>
    </section>
  );
};

export default Architecture;
