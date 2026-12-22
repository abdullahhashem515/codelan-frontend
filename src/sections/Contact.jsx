import { useState, useEffect, useRef } from 'react';
// Links in the current language (/en/… on the English site).
import Link from '../components/LocalLink';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, Phone, MapPin, CheckCircle2, Clock, Copy, Check, ArrowLeft, ArrowRight, Loader2 } from 'lucide-react';
import { useLang } from '../context/LangContext';
import { useSettings } from '../context/SettingsContext';
import { apiSendContact } from '../services/api';
import { SOCIAL_ICONS } from '../utils/socialIcons';
import { useLenis } from '../components/SmoothScrollProvider';
import { BOOT } from '../utils/boot';
import {
  CONTACT_DRAFT_EVENT, takeContactDraft, peekContactDraft, TOPICS, topicLabel, topicText,
  digits, formatPhone, telHref, waLink,
} from '../utils/contactDraft';

// Two equal ways in, side by side:
//
//  • WhatsApp, with the first line already written for what the visitor was
//    looking at (a service, a work, the project type they picked). It is how
//    most people here reach a company, and needs no form at all.
//  • One short form: name, one way to reach them, what the project is about
//    (with "not sure" as a choice) and a line about it. Nothing else.
//
// Errors appear once a field has been left, under that field, and clear as
// soon as it is fixed. A failed send keeps everything typed — also across a
// reload — and offers to send the same request over WhatsApp instead.

// The backend asks for an email today. Once it accepts a phone number in its
// place (email: required_without:phone), set VITE_CONTACT_PHONE_OR_EMAIL=1 and
// the form asks for one or the other instead of an email plus an optional phone.
const ONE_WAY = import.meta.env.VITE_CONTACT_PHONE_OR_EMAIL === '1';

// A reply time is promised only when the owner has committed to one:
// VITE_REPLY_HOURS=24 puts "within 24 hours" back. Unset, no time is promised.
const REPLY_HOURS = Number(import.meta.env.VITE_REPLY_HOURS) || 0;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN_MESSAGE = 10;
const phoneOk = (s) => { const n = digits(s).length; return n >= 7 && n <= 15; };

// Limits per field — generous for people, and a hard ceiling on what a script
// can push through the form in one request.
const MAX = { name: 100, email: 254, phone: 30, message: 5000 };

// Anti-spam, invisible to people:
//  • HONEYPOT — a field hidden from sighted users and screen readers alike.
//    Form-filling bots fill every input they find; a person never sees it.
//  • MIN_FILL_MS — nobody reads the form and writes a project description in
//    under a couple of seconds; bots submit instantly.
// A bot caught by the honeypot gets the normal success screen, so it learns
// nothing. A submit that is merely too fast is NOT faked: a real person who
// pastes a prepared message could hit it, and a fake "received" would lose
// their request silently. They are asked to check and press again instead —
// the backend's rate limit (3 a minute, 20 a day) is the real flood guard.
const HONEYPOT = 'company_website';
const MIN_FILL_MS = 2500;

// What was typed survives a reload of the tab until the request is sent. It
// stays in this tab only (sessionStorage), never leaves the browser.
const SAVE_KEY = 'cl-contact';
const EMPTY = { name: '', email: '', phone: '', message: '', topic: '', method: 'phone' };
const loadSaved = () => {
  try { return { ...EMPTY, ...JSON.parse(sessionStorage.getItem(SAVE_KEY) || '{}') }; } catch { return { ...EMPTY }; }
};
const save = (form) => {
  try {
    if (form.name || form.email || form.phone || form.message) sessionStorage.setItem(SAVE_KEY, JSON.stringify(form));
    else sessionStorage.removeItem(SAVE_KEY);
  } catch { /* storage blocked — the form still works */ }
};

const T = {
  ar: {
    eyebrow: 'تواصل معنا', title: 'ابدأ مشروعك اليوم',
    sub: 'طريقتان بنفس القيمة: رسالة واتساب جاهزة، أو نموذج قصير من أربعة أسئلة. اختر الأسهل لك.',
    waTitle: 'راسلنا على واتساب', waSub: 'الرسالة الأولى مكتوبة، عدّلها كما تريد ثم أرسل',
    email: 'البريد الإلكتروني', phone: 'الهاتف', location: 'الموقع',
    copy: 'نسخ البريد', copied: 'تم النسخ',
    proof: (n, k) => `${n} عملًا منشورًا في ${k} مجالات`, proofLink: 'شاهدها',
    reply: (h) => `نرد على كل طلب خلال ${h} ساعة`,
    formTitle: 'أخبرنا عن مشروعك', formSub: 'أربعة أسئلة فقط، ونعود إليك بعدها.',
    topicQ: 'ما نوع مشروعك؟',
    name: 'اسمك', namePh: 'مثال: محمد أحمد',
    how: 'كيف نتواصل معك؟', byPhone: 'واتساب أو اتصال', byMail: 'بريد إلكتروني',
    mail: 'البريد الإلكتروني', mailPh: 'you@example.com',
    tel: 'رقم الهاتف أو واتساب', telPh: '+967 7xx xxx xxx', optional: 'اختياري',
    msg: 'باختصار، ما الذي تريده؟', msgPh: 'مثال: نظام لإدارة المبيعات والمخزون لثلاثة فروع.',
    submit: 'إرسال الطلب', sending: 'جاري الإرسال…',
    errTopic: 'اختر نوع المشروع، أو «لست متأكدًا»',
    errName: 'اكتب اسمك حتى نعرف بمن نتواصل',
    errMail: 'اكتب بريدك الإلكتروني', errMailBad: 'البريد غير مكتمل، مثال صحيح: name@gmail.com',
    errPhone: 'اكتب رقمًا نصل إليك عليه', errPhoneBad: 'الرقم غير مكتمل، تأكد من الأرقام',
    errMsg: `اكتب سطرًا قصيرًا عن مشروعك (${MIN_MESSAGE} أحرف على الأقل)`,
    errSend: 'لم يصل الطلب بسبب مشكلة في الاتصال. ما كتبته ما زال هنا: حاول مرة أخرى، أو أرسله على واتساب.',
    errFast: 'راجع بياناتك ثم اضغط «إرسال الطلب» مرة أخرى.',
    errRate: 'أُرسلت عدة طلبات خلال وقت قصير. انتظر دقيقة ثم حاول، أو أرسل طلبك على واتساب.',
    errInvalid: 'لم نقبل بعض البيانات، راجع الحقول المعلَّمة ثم حاول مجددًا.',
    sendWa: 'أرسل الطلب نفسه على واتساب',
    ok: 'وصلنا طلبك', okThanks: (n) => `شكرًا ${n}.`,
    next: 'ماذا يحدث الآن؟',
    step1: 'نقرأ طلبك ونحدد ما نحتاج أن نسألك عنه.',
    step2Phone: (v) => `نتواصل معك على ${v} عبر واتساب أو اتصال.`,
    step2Mail: (v) => `نرد عليك على ${v}.`,
    within: (h) => ` خلال ${h} ساعة.`,
    wrong: 'إن كانت وسيلة التواصل خاطئة، أو كان الأمر عاجلًا، راسلنا على واتساب مباشرة.',
    okWa: 'راسلنا على واتساب', again: 'إرسال طلب آخر',
    consentA: 'نستخدم بياناتك للرد على طلبك فقط. ', consentB: 'سياسة الخصوصية',
    waBody: (f, topic) => [topicText(f.topic, true), f.message.trim(), f.name.trim() && `الاسم: ${f.name.trim()}`, topic && `النوع: ${topic}`].filter(Boolean).join('\n'),
  },
  en: {
    eyebrow: 'Contact', title: 'Start Your Project Today',
    sub: 'Two equal ways in: a ready-written WhatsApp message, or a short form of four questions. Pick whichever is easier.',
    waTitle: 'Message us on WhatsApp', waSub: 'The first line is written — edit it as you like, then send',
    email: 'Email', phone: 'Phone', location: 'Location',
    copy: 'Copy email', copied: 'Copied',
    proof: (n, k) => `${n} published works across ${k} fields`, proofLink: 'See them',
    reply: (h) => `We reply to every request within ${h} hours`,
    formTitle: 'Tell us about your project', formSub: 'Four questions, and we get back to you.',
    topicQ: 'What is your project about?',
    name: 'Your name', namePh: 'e.g. Mohammed Ahmed',
    how: 'How should we reach you?', byPhone: 'WhatsApp or call', byMail: 'Email',
    mail: 'Email', mailPh: 'you@example.com',
    tel: 'Phone or WhatsApp number', telPh: '+967 7xx xxx xxx', optional: 'optional',
    msg: 'In short, what do you need?', msgPh: 'e.g. A sales and stock system for three branches.',
    submit: 'Send request', sending: 'Sending…',
    errTopic: 'Pick a project type, or "Not sure yet"',
    errName: 'Enter your name so we know who to reach',
    errMail: 'Enter your email', errMailBad: 'That email looks incomplete, e.g. name@gmail.com',
    errPhone: 'Enter a number we can reach you on', errPhoneBad: 'That number looks incomplete',
    errMsg: `Write a short line about your project (at least ${MIN_MESSAGE} characters)`,
    errSend: 'The request did not go through because of a connection problem. What you wrote is still here: try again, or send it on WhatsApp.',
    errFast: 'Check your details, then press "Send request" again.',
    errRate: 'Several requests were sent in a short time. Wait a minute and try again, or send it on WhatsApp.',
    errInvalid: 'Some details were not accepted. Check the marked fields and try again.',
    sendWa: 'Send the same request on WhatsApp',
    ok: 'Request received', okThanks: (n) => `Thank you, ${n}.`,
    next: 'What happens now?',
    step1: 'We read your request and work out what we need to ask you.',
    step2Phone: (v) => `We contact you on ${v}, by WhatsApp or a call.`,
    step2Mail: (v) => `We reply to ${v}.`,
    within: (h) => ` Within ${h} hours.`,
    wrong: 'If the contact detail is wrong, or it is urgent, message us on WhatsApp directly.',
    okWa: 'Message us on WhatsApp', again: 'Send another request',
    consentA: 'We use your details only to reply to your request. ', consentB: 'Privacy policy',
    waBody: (f, topic) => [topicText(f.topic, false), f.message.trim(), f.name.trim() && `Name: ${f.name.trim()}`, topic && `Type: ${topic}`].filter(Boolean).join('\n'),
  },
};

const inputCls = (bad) =>
  `w-full h-12 rounded-xl px-4 bg-gray-50 dark:bg-white/[0.03] border text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-slate-500 outline-none transition-[border-color,box-shadow] duration-200 focus:ring-4 ${
    bad
      ? 'border-red-400 dark:border-red-500/60 focus:ring-red-500/15'
      : 'border-gray-200 dark:border-white/10 focus:border-blue-500 focus:ring-blue-500/15'
  }`;

const ErrorText = ({ id, children }) => (
  <AnimatePresence initial={false}>
    {children && (
      <motion.p
        id={id}
        initial={{ opacity: 0, height: 0 }}
        animate={{ opacity: 1, height: 'auto' }}
        exit={{ opacity: 0, height: 0 }}
        className="mt-1.5 text-xs text-red-600 dark:text-red-400 overflow-hidden"
      >
        {children}
      </motion.p>
    )}
  </AnimatePresence>
);

const Field = ({ id, label, hint, error, children }) => (
  <div>
    <label htmlFor={id} className="flex items-baseline gap-1.5 mb-1.5 text-sm font-medium text-gray-700 dark:text-slate-300">
      {label}
      {hint && <span className="text-xs font-normal text-gray-400 dark:text-slate-500">({hint})</span>}
    </label>
    {children}
    <ErrorText id={`${id}-err`}>{error}</ErrorText>
  </div>
);

const chipCls = (on) => `relative cursor-pointer select-none rounded-full border px-4 py-2 text-sm transition-[background-color,border-color,color] duration-200 focus-within:ring-2 focus-within:ring-blue-500 ${
  on
    ? 'bg-blue-600 border-blue-600 text-white'
    : 'bg-gray-50 dark:bg-white/[0.03] border-gray-200 dark:border-white/10 text-gray-700 dark:text-slate-300 hover:border-blue-400 dark:hover:border-blue-500/50'
}`;

// Checks one field; '' when it is fine. `form` is the whole form, since what
// the contact field needs depends on the chosen way of reaching the visitor.
const check = (k, form, t) => {
  const v = String(form[k] ?? '').trim();
  switch (k) {
    case 'topic': return v ? '' : t.errTopic;
    case 'name': return v ? '' : t.errName;
    case 'message': return v.length >= MIN_MESSAGE ? '' : t.errMsg;
    case 'email':
      if (ONE_WAY && form.method !== 'email') return '';
      if (!v) return t.errMail;
      return EMAIL_RE.test(v) ? '' : t.errMailBad;
    case 'phone':
      if (ONE_WAY && form.method === 'phone' && !v) return t.errPhone;
      return !v || phoneOk(v) ? '' : t.errPhoneBad;
    default: return '';
  }
};
// Brings an element to the middle of the screen through the site's smooth
// scroller (which overrides native scrollIntoView), clear of the fixed navbar.
const centre = (lenis, el) => {
  const r = el.getBoundingClientRect();
  lenis.scrollTo(el, { offset: -Math.max(96, (window.innerHeight - r.height) / 2) });
};

const FIELDS = ['topic', 'name', 'phone', 'email', 'message'];

const Contact = () => {
  const { lang } = useLang();
  const settings = useSettings();
  const lenis = useLenis();
  const ar = lang === 'ar';
  const t = T[lang];

  // A service's or a work's button may have started the message and picked the
  // type; otherwise whatever was typed earlier in this tab comes back.
  const [first] = useState(() => ({ saved: loadSaved(), draft: peekContactDraft() }));
  const [form, setForm] = useState(() => {
    const { saved, draft } = first;
    if (!draft) return saved;
    return { ...saved, message: saved.message.trim() ? saved.message : draft.text, topic: draft.topic || saved.topic };
  });
  // The line a service or work started, for the WhatsApp card too.
  const [lead, setLead] = useState(first.draft?.text ?? '');
  const [touched, setTouched] = useState({});
  const [serverErrors, setServerErrors] = useState({});
  const [sendError, setSendError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(null);
  const [copied, setCopied] = useState(false);
  const [trap, setTrap] = useState('');
  const openedAt = useRef(0);
  const busy = useRef(false);
  const okRef = useRef(null);
  const refs = { topic: useRef(null), name: useRef(null), phone: useRef(null), email: useRef(null), message: useRef(null) };

  useEffect(() => { openedAt.current = Date.now(); }, [sent]);
  useEffect(() => { if (!sent) save(form); }, [form, sent]);

  // The confirmation is much shorter than the form it replaces, so on a phone
  // the page was left showing the footer below it. Bring it into view and put
  // focus on it, so the visitor (and a screen reader) lands on the outcome.
  useEffect(() => {
    if (!sent) return undefined;
    const id = window.setTimeout(() => {
      const el = okRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.top < 96 || r.bottom > window.innerHeight) centre(lenis, el);
      el.focus({ preventScroll: true });
    }, 320);
    return () => window.clearTimeout(id);
  }, [sent, lenis]);

  useEffect(() => {
    takeContactDraft();
    const onDraft = (e) => {
      takeContactDraft();
      const { text, topic } = e.detail ?? {};
      setSent(null);
      setLead(text ?? '');
      // Never over what the visitor has typed: the draft only fills an empty message.
      setForm(f => ({ ...f, message: f.message.trim() ? f.message : (text ?? ''), topic: topic || f.topic }));
    };
    window.addEventListener(CONTACT_DRAFT_EVENT, onDraft);
    return () => window.removeEventListener(CONTACT_DRAFT_EVENT, onDraft);
  }, []);

  const errorOf = (k) => serverErrors[k] || (touched[k] ? check(k, form, t) : '');

  const set = (k) => (e) => {
    const value = e.target.value;
    setForm(f => ({ ...f, [k]: value }));
    if (serverErrors[k]) setServerErrors(s => ({ ...s, [k]: '' }));
  };
  const leave = (k) => () => setTouched(x => (x[k] ? x : { ...x, [k]: true }));
  const pick = (k, value) => {
    setForm(f => ({ ...f, [k]: value }));
    setTouched(x => ({ ...x, [k]: true }));
  };

  const wa = settings.whatsapp ? digits(settings.whatsapp) : null;
  const typedTopic = topicLabel(form.topic, ar);
  // The card's opening line: the one a service or work started, otherwise one
  // that follows the project type chosen in the form.
  const waCard = waLink(wa, lead || topicText(form.topic, ar));
  const waFull = waLink(wa, t.waBody(form, typedTopic));
  const address = ar ? settings.addressAr : settings.addressEn;
  // Same number for calls and WhatsApp: show it once, in the phone row, and let
  // the WhatsApp card be the action rather than repeat the digits.
  const samePhone = Boolean(digits(settings.phone)) && digits(settings.phone) === digits(settings.whatsapp);
  const WaIcon = SOCIAL_ICONS.whatsapp;
  const Arrow = ar ? ArrowLeft : ArrowRight;

  // Focus the field that needs attention and centre it: the fixed navbar would
  // otherwise cover a field the browser scrolls to the top edge.
  const focusField = (k) => {
    const el = refs[k].current;
    if (!el) return;
    el.focus({ preventScroll: true });
    centre(lenis, el.closest('fieldset') ?? el);
  };

  const onSubmit = async (ev) => {
    ev.preventDefault();
    if (busy.current) return;
    if (trap) { setSent({ name: form.name.trim() }); return; }
    setTouched(Object.fromEntries(FIELDS.map(k => [k, true])));
    setServerErrors({});
    const missing = FIELDS.find(k => check(k, form, t));
    if (missing) {
      setSendError('');
      focusField(missing);
      return;
    }
    if (Date.now() - openedAt.current < MIN_FILL_MS) {
      openedAt.current = 0; // the second press goes through
      setSendError(t.errFast);
      return;
    }

    const byMail = ONE_WAY ? form.method === 'email' : true;
    busy.current = true;
    setSubmitting(true);
    setSendError('');
    try {
      await apiSendContact({
        name: form.name.trim(),
        email: byMail ? form.email.trim() : undefined,
        phone: (!ONE_WAY || form.method === 'phone') ? (form.phone.trim() || undefined) : undefined,
        type: typedTopic || undefined,
        message: form.message.trim(),
      });
      const reach = ONE_WAY && form.method === 'phone'
        ? { by: 'phone', value: formatPhone(form.phone) }
        : { by: 'email', value: form.email.trim() };
      try { sessionStorage.removeItem(SAVE_KEY); } catch { /* nothing kept */ }
      setSent({ name: form.name.trim(), ...reach });
    } catch (err) {
      if (err?.status === 422 && err.errors) {
        // The server's word on a field goes under that field.
        const says = { name: t.errName, email: form.email.trim() ? t.errMailBad : t.errMail, phone: t.errPhoneBad, message: t.errMsg };
        const map = Object.fromEntries(Object.keys(says).filter(k => err.errors[k]).map(k => [k, says[k]]));
        setServerErrors(map);
        const firstBad = FIELDS.find(k => map[k]);
        if (firstBad) focusField(firstBad);
      }
      setSendError(err?.status === 429 ? t.errRate : err?.status === 422 ? t.errInvalid : t.errSend);
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  };

  const reset = () => {
    setForm({ ...EMPTY, method: form.method });
    setTouched({});
    setServerErrors({});
    setSendError('');
    setSent(null);
    setLead('');
    setTrap('');
  };

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(settings.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard blocked — the mailto link still works */ }
  };

  const errProps = (k) => (errorOf(k) ? { 'aria-invalid': true, 'aria-describedby': `c-${k}-err` } : {});

  const phoneField = (required) => (
    <Field id="c-phone" label={t.tel} hint={required ? null : t.optional} error={errorOf('phone')}>
      <input id="c-phone" ref={refs.phone} type="tel" dir="ltr" inputMode="tel" autoComplete="tel" maxLength={MAX.phone} value={form.phone} onChange={set('phone')} onBlur={leave('phone')} placeholder={t.telPh} className={`${inputCls(errorOf('phone'))} text-start`} {...errProps('phone')} />
    </Field>
  );
  const emailField = (
    <Field id="c-email" label={t.mail} error={errorOf('email')}>
      <input id="c-email" ref={refs.email} type="email" dir="ltr" autoComplete="email" maxLength={MAX.email} value={form.email} onChange={set('email')} onBlur={leave('email')} placeholder={t.mailPh} className={`${inputCls(errorOf('email'))} text-start`} {...errProps('email')} />
    </Field>
  );

  return (
    <section id="contact" className="py-24 bg-gray-100 dark:bg-[#0a0f1e] border-t border-gray-200 dark:border-white/5 relative z-10">
      <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-12 gap-10 lg:gap-14 items-start">

        {/* ── Channels ───────────────────────────────────────────────────── */}
        <motion.aside
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5 lg:sticky lg:top-28"
        >
          <span className="font-mono text-xs uppercase ltr:tracking-[0.2em] text-blue-600 dark:text-blue-400">{t.eyebrow}</span>
          <h2 className="mt-3 text-3xl md:text-5xl font-bold tracking-tight ltr:leading-tight rtl:leading-[1.4]">{t.title}</h2>
          <p className="mt-4 text-gray-600 dark:text-slate-300 leading-relaxed">{t.sub}</p>
          {/* Proof at the moment of decision, counted from the published works
              at build time — never a typed-in figure. */}
          {BOOT.projectCount > 0 && BOOT.workKindCount > 0 && (
            <p className="mt-4 text-sm text-gray-500 dark:text-slate-400">
              {t.proof(BOOT.projectCount, BOOT.workKindCount)}{' · '}
              <Link to="/projects" className="font-medium text-[#0158B0] dark:text-[#1a7fff] hover:underline underline-offset-4">{t.proofLink}</Link>
            </p>
          )}

          {waCard && (
            <a
              href={waCard}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative mt-8 flex items-center gap-4 p-5 rounded-xl bg-white dark:bg-[#0d1428] text-gray-900 dark:text-white border border-gray-200 dark:border-white/10 hover:border-gray-400 dark:hover:border-white/25 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a7fff]"
            >
              <span className="relative shrink-0 w-12 h-12 rounded-lg bg-[#25D366] text-white flex items-center justify-center">
                <WaIcon size={24} aria-hidden="true" />
              </span>
              <span className="relative flex-1 min-w-0">
                <span className="block font-bold">{t.waTitle}</span>
                <span className="block text-sm text-gray-500 dark:text-slate-400">{t.waSub}</span>
                {!samePhone && (
                  <span dir="ltr" className="block mt-1 text-sm text-green-400 font-mono text-start">{formatPhone(settings.whatsapp)}</span>
                )}
              </span>
              <Arrow size={20} aria-hidden="true" className="relative shrink-0 text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white transition-[transform,color] duration-300 ltr:group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
            </a>
          )}

          <ul className="mt-6 list-none divide-y divide-gray-200 dark:divide-white/10 border-y border-gray-200 dark:border-white/10">
            {settings.email && (
              <li className="flex items-center gap-4 py-4">
                <span className="shrink-0 w-10 h-10 rounded-lg bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 flex items-center justify-center text-gray-600 dark:text-slate-300"><Mail size={18} /></span>
                <a href={`mailto:${settings.email}`} className="flex-1 min-w-0 group">
                  <span className="block text-xs text-gray-500 dark:text-slate-500">{t.email}</span>
                  <span dir="ltr" className="block font-medium text-gray-900 dark:text-white truncate text-start group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">{settings.email}</span>
                </a>
                <button
                  type="button"
                  onClick={copyEmail}
                  aria-label={copied ? t.copied : t.copy}
                  title={copied ? t.copied : t.copy}
                  className="shrink-0 w-9 h-9 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  {copied ? <Check size={16} className="text-green-600 dark:text-green-400" /> : <Copy size={16} />}
                </button>
              </li>
            )}
            {telHref(settings.phone) && (
              <li>
                <a href={telHref(settings.phone)} className="flex items-center gap-4 py-4 group">
                  <span className="shrink-0 w-10 h-10 rounded-lg bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 flex items-center justify-center text-gray-600 dark:text-slate-300"><Phone size={18} /></span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-xs text-gray-500 dark:text-slate-500">{t.phone}</span>
                    <span dir="ltr" className="block font-medium text-gray-900 dark:text-white text-start group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">{formatPhone(settings.phone)}</span>
                  </span>
                </a>
              </li>
            )}
            {address && (
              <li className="flex items-center gap-4 py-4">
                <span className="shrink-0 w-10 h-10 rounded-lg bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 flex items-center justify-center text-gray-600 dark:text-slate-300"><MapPin size={18} /></span>
                <span>
                  <span className="block text-xs text-gray-500 dark:text-slate-500">{t.location}</span>
                  <span className="block font-medium text-gray-900 dark:text-white">{address}</span>
                </span>
              </li>
            )}
          </ul>

          {REPLY_HOURS > 0 && (
            <p className="mt-5 flex items-center gap-2 text-sm text-gray-500 dark:text-slate-400">
              <Clock size={16} aria-hidden="true" /> {t.reply(REPLY_HOURS)}
            </p>
          )}
        </motion.aside>

        {/* ── Form ───────────────────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-7"
        >
          <div className="rounded-3xl bg-white dark:bg-[#0d1428] border border-gray-200 dark:border-white/10 shadow-[0_24px_60px_-24px_rgba(15,23,42,0.18)] dark:shadow-2xl p-6 sm:p-8 md:p-10">
            <AnimatePresence mode="wait" initial={false}>
              {sent ? (
                <motion.div
                  key="ok"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="py-6"
                  role="status"
                >
                  <div className="flex items-center gap-3 text-green-600 dark:text-green-400">
                    <CheckCircle2 size={36} aria-hidden="true" className="shrink-0" />
                    <h3 ref={okRef} tabIndex={-1} className="text-2xl font-bold text-gray-900 dark:text-white outline-none">{t.ok}</h3>
                  </div>
                  {sent.name && <p className="mt-3 text-gray-600 dark:text-slate-300">{t.okThanks(sent.name)}</p>}

                  {sent.value && (
                    <>
                      <h4 className="mt-8 text-sm font-bold text-gray-900 dark:text-white">{t.next}</h4>
                      <ol className="mt-3 space-y-3 list-none">
                        {[t.step1, (sent.by === 'phone' ? t.step2Phone : t.step2Mail)(sent.value) + (REPLY_HOURS > 0 ? t.within(REPLY_HOURS) : '')].map((line, i) => (
                          <li key={i} className="flex gap-3 text-gray-700 dark:text-slate-300 leading-relaxed">
                            <span className="shrink-0 w-7 h-7 rounded-full bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 text-sm font-bold flex items-center justify-center">{i + 1}</span>
                            <span className="pt-0.5"><bdi>{line}</bdi></span>
                          </li>
                        ))}
                      </ol>
                      <p className="mt-6 text-sm text-gray-500 dark:text-slate-400">{t.wrong}</p>
                    </>
                  )}

                  <div className="mt-8 flex flex-col sm:flex-row items-center gap-3">
                    {wa && (
                      <a href={waLink(wa, topicText(form.topic, ar))} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 bg-green-600 hover:bg-green-500 text-white px-5 py-2.5 rounded-xl font-medium transition-colors">
                        <WaIcon size={16} aria-hidden="true" /> {t.okWa}
                      </a>
                    )}
                    <button type="button" onClick={reset} className="text-sm font-medium text-gray-600 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white px-4 py-2.5 transition-colors">
                      {t.again}
                    </button>
                  </div>
                </motion.div>
              ) : (
                <motion.form key="form" noValidate onSubmit={onSubmit} exit={{ opacity: 0 }} className="space-y-6" aria-busy={submitting || undefined}>
                  <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
                    <label htmlFor={HONEYPOT}>Website</label>
                    <input id={HONEYPOT} name={HONEYPOT} type="text" tabIndex={-1} autoComplete="off" value={trap} onChange={e => setTrap(e.target.value)} />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-gray-900 dark:text-white">{t.formTitle}</h3>
                    <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">{t.formSub}</p>
                  </div>

                  <fieldset aria-describedby={errorOf('topic') ? 'c-topic-err' : undefined}>
                    <legend className="mb-3 text-sm font-medium text-gray-700 dark:text-slate-300">{t.topicQ}</legend>
                    <div className="flex flex-wrap gap-2">
                      {TOPICS.map((opt, i) => (
                        <label key={opt.key} className={chipCls(form.topic === opt.key)}>
                          <input
                            ref={i === 0 ? refs.topic : undefined}
                            type="radio"
                            name="projectTopic"
                            value={opt.key}
                            checked={form.topic === opt.key}
                            onChange={() => pick('topic', opt.key)}
                            className="sr-only"
                          />
                          {ar ? opt.ar : opt.en}
                        </label>
                      ))}
                    </div>
                    <ErrorText id="c-topic-err">{errorOf('topic')}</ErrorText>
                  </fieldset>

                  <Field id="c-name" label={t.name} error={errorOf('name')}>
                    <input id="c-name" ref={refs.name} type="text" autoComplete="name" maxLength={MAX.name} value={form.name} onChange={set('name')} onBlur={leave('name')} placeholder={t.namePh} className={inputCls(errorOf('name'))} {...errProps('name')} />
                  </Field>

                  {ONE_WAY ? (
                    <div>
                      <fieldset>
                        <legend className="mb-3 text-sm font-medium text-gray-700 dark:text-slate-300">{t.how}</legend>
                        <div className="flex flex-wrap gap-2">
                          {[['phone', t.byPhone], ['email', t.byMail]].map(([k, label]) => (
                            <label key={k} className={chipCls(form.method === k)}>
                              <input type="radio" name="contactMethod" value={k} checked={form.method === k} onChange={() => setForm(f => ({ ...f, method: k }))} className="sr-only" />
                              {label}
                            </label>
                          ))}
                        </div>
                      </fieldset>
                      <div className="mt-4">{form.method === 'phone' ? phoneField(true) : emailField}</div>
                    </div>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-5">
                      {emailField}
                      {phoneField(false)}
                    </div>
                  )}

                  <Field id="c-message" label={t.msg} error={errorOf('message')}>
                    <textarea id="c-message" ref={refs.message} rows={4} maxLength={MAX.message} value={form.message} onChange={set('message')} onBlur={leave('message')} placeholder={t.msgPh}
                      className={`${inputCls(errorOf('message'))} h-auto py-3 resize-none leading-relaxed`} {...errProps('message')} />
                  </Field>

                  {sendError && (
                    <div role="alert" className="text-sm text-red-700 dark:text-red-300 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
                      <p>{sendError}</p>
                      {waFull && sendError !== t.errFast && sendError !== t.errInvalid && (
                        <a href={waFull} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-2 font-semibold text-green-700 dark:text-green-400 hover:underline">
                          <WaIcon size={15} aria-hidden="true" /> {t.sendWa}
                        </a>
                      )}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-blue-500 text-white font-bold shadow-[0_10px_30px_-8px_rgba(26,127,255,0.6)] hover:shadow-[0_14px_36px_-8px_rgba(26,127,255,0.75)] disabled:opacity-70 disabled:cursor-wait transition-shadow focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/30"
                  >
                    {submitting ? <><Loader2 size={18} className="animate-spin" aria-hidden="true" /> {t.sending}</> : <>{t.submit} <Arrow size={18} aria-hidden="true" /></>}
                  </button>
                  <p className="text-xs text-center text-gray-500 dark:text-slate-400">
                    {t.consentA}
                    <Link to="/privacy" className="underline underline-offset-2 hover:text-gray-900 dark:hover:text-white">{t.consentB}</Link>
                  </p>
                </motion.form>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default Contact;
