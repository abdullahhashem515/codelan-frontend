import { useState, useEffect } from 'react';
import { useLang } from '../context/LangContext';
import { apiGetMethodology } from '../services/api';

// The methodology as a still, readable process: four numbered stages on one
// line, the way established firms present how they work. No pinned scroll, no
// animated scenes — it used to take four screens of scrolling and its own
// animation code to say what fits in one glance.

const LABELS = {
  ar: { eyebrow: 'كيف نعمل', title: 'منهجية العمل', sub: 'أربع مراحل واضحة من أول حديث حتى الإطلاق، تعرف في كل واحدة منها أين وصل مشروعك.', step: 'المرحلة' },
  en: { eyebrow: 'How we work', title: 'Our process', sub: 'Four clear stages from the first conversation to launch — at each one you know where your project stands.', step: 'Stage' },
};

const FALLBACK = [
  { title: 'التواصل وفهم الاحتياج', titleEn: 'Consultation & Requirements', desc: 'نجتمع بالعميل لفهم أهدافه ومتطلباته بدقة قبل البدء بأي خطوة تقنية.', descEn: 'We meet with the client to understand goals and requirements before any technical step.' },
  { title: 'التخطيط والتصميم', titleEn: 'Planning & Design', desc: 'إعداد مخطط تقني وتصميم واجهات يعكس هوية المشروع.', descEn: 'Preparing a technical plan and designing interfaces reflecting the project identity.' },
  { title: 'التطوير والبرمجة', titleEn: 'Development', desc: 'تنفيذ المشروع بأحدث التقنيات مع مراجعات دورية للجودة.', descEn: 'Building the project with the latest technologies and regular quality reviews.' },
  { title: 'الاختبار والتسليم', titleEn: 'Testing & Delivery', desc: 'اختبار شامل قبل التسليم النهائي وتقديم الدعم الفني بعد الإطلاق.', descEn: 'Comprehensive testing before final delivery, plus technical support after launch.' },
];

const fromApi = (s) => ({
  title:   s.title       ?? '',
  titleEn: s.title_en    ?? s.title ?? '',
  desc:    s.description ?? '',
  descEn:  s.description_en ?? s.description ?? '',
});

const pad = (k) => String(k).padStart(2, '0');

const Methodology = () => {
  const { lang } = useLang();
  const ar = lang === 'ar';
  const lbl = LABELS[lang];
  const [steps, setSteps] = useState(FALLBACK);

  useEffect(() => {
    apiGetMethodology()
      .then(res => {
        const data = (res.data ?? []).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        if (data.length > 0) setSteps(data.map(fromApi));
      })
      .catch(() => {});
  }, []);

  const cols = { 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4', 5: 'lg:grid-cols-5' }[steps.length] ?? 'lg:grid-cols-4';

  return (
    <section id="methodology" className="py-24 bg-gray-50 dark:bg-[#0a0f1e] border-t border-gray-200 dark:border-white/5 relative z-10">
      <div className="max-w-7xl mx-auto px-6">
        <div className="max-w-2xl mb-14">
          <span className="text-sm font-semibold text-[#0158B0] dark:text-[#1a7fff]">{lbl.eyebrow}</span>
          <h2 className="mt-2 text-3xl md:text-4xl font-bold text-gray-900 dark:text-white ltr:leading-tight rtl:leading-[1.4]">{lbl.title}</h2>
          <p className="mt-4 text-gray-600 dark:text-slate-300 text-lg leading-relaxed">{lbl.sub}</p>
        </div>

        <ol className={`grid sm:grid-cols-2 ${cols} gap-x-8 gap-y-12 list-none`}>
          {steps.map((s, i) => (
            <li key={i} className="relative pt-6 border-t-2 border-gray-200 dark:border-white/10 first:border-[#0158B0] dark:first:border-[#1a7fff]">
              <div className="flex items-baseline gap-3 mb-3">
                <span className="font-mono text-sm font-bold text-[#0158B0] dark:text-[#1a7fff]" aria-hidden="true">{pad(i + 1)}</span>
                <span className="sr-only">{lbl.step} {i + 1}</span>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white leading-snug">{ar ? s.title : (s.titleEn || s.title)}</h3>
              </div>
              <p className="text-sm leading-relaxed text-gray-600 dark:text-slate-300">{ar ? s.desc : (s.descEn || s.desc)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};

export default Methodology;
