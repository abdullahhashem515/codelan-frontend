// Everything the two ways in — WhatsApp and the form — share, so a visitor who
// arrives from a service or a work finds the conversation already started
// with what they were looking at, whichever way they choose.
//
// Plain data and strings only: this module sits in the shared core chunk, and
// pages in other chunks import it.

// ── The phone number: one source, the settings ────────────────────────────────

export const digits = (s) => String(s ?? '').replace(/\D/g, '');

// One printed format everywhere ("+967 730 866 638"), however it was typed in
// the dashboard.
export const formatPhone = (s) => {
  const d = digits(s);
  if (d.length === 12 && d.startsWith('967')) return `+967 ${d.slice(3, 6)} ${d.slice(6, 9)} ${d.slice(9)}`;
  return String(s ?? '').trim();
};

export const telHref = (s) => (digits(s) ? `tel:+${digits(s)}` : null);

export const waLink = (number, text) => {
  const d = digits(number);
  return d ? `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ''}` : null;
};

// ── What the project is about ─────────────────────────────────────────────────
// Four choices, one of them "not sure": a visitor who cannot name their
// project should never be stuck on this question. The keys of the first three
// are the service tracks (content/services.js).

export const TOPICS = [
  { key: 'software', ar: 'موقع أو تطبيق أو نظام', en: 'Website, app or system' },
  { key: 'networks', ar: 'شبكات أو كاميرات أو أمن', en: 'Networks, cameras or security' },
  { key: 'creative', ar: 'تصميم أو محتوى', en: 'Design or content' },
  { key: 'unsure', ar: 'لست متأكدًا', en: 'Not sure yet' },
];

const WORK_KIND_TOPIC = { web: 'software', mobile: 'software', infra: 'networks', design: 'creative', motion: 'creative', social: 'creative' };
export const topicForWorkKind = (kind) => WORK_KIND_TOPIC[kind] ?? null;

export const topicLabel = (key, ar) => {
  const t = TOPICS.find(x => x.key === key);
  return t ? (ar ? t.ar : t.en) : '';
};

// ── The opening lines ─────────────────────────────────────────────────────────

export const generalText = (ar) => (ar
  ? 'مرحبًا كودلانكو، أريد الاستفسار عن مشروع.'
  : 'Hello Codelanco, I would like to ask about a project.');

export const serviceText = (title, ar) => (ar
  ? `مرحبًا كودلانكو، أريد الاستفسار عن خدمة «${title}».`
  : `Hello Codelanco, I would like to ask about your "${title}" service.`);

export const similarProjectText = (title, ar) => (ar
  ? `مرحبًا، أريد مشروعًا مشابهًا لـ «${title}».`
  : `Hello, I would like a project similar to "${title}".`);

export const topicText = (key, ar) => {
  if (!key || key === 'unsure') return generalText(ar);
  return ar
    ? `مرحبًا كودلانكو، أريد الاستفسار عن مشروع: ${topicLabel(key, ar)}.`
    : `Hello Codelanco, I would like to ask about a project: ${topicLabel(key, ar)}.`;
};

// ── The page the visitor is on ────────────────────────────────────────────────
// A service or work page names itself here while it is open, so the floating
// WhatsApp button opens with that page's line rather than a generic one. Kept
// as a function of the language, so switching language changes the line too.

let pageLine = null;
export const setPageLine = (fn) => { pageLine = fn; };
export const pageText = (ar) => (pageLine ? pageLine(ar) : generalText(ar));

// ── Handing a draft to the form ───────────────────────────────────────────────
// "I want a similar project" / "Request this service" opens the form with the
// message started and the project type chosen, so the visitor only adds what
// is theirs. The form may not exist yet when the button is pressed — it is on
// the home page, and its section mounts on approach — so the draft is kept for
// it to read when it mounts, and announced to it if it already has.

export const CONTACT_DRAFT_EVENT = 'codelanco:contact-draft';

let pending = null;

export const requestContactDraft = (text, topic = null) => {
  pending = { text, topic };
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(CONTACT_DRAFT_EVENT, { detail: pending }));
};

// Read without using it up: a render React throws away (one that suspended
// while lazy code loaded) must not lose the draft. The form takes it for good
// once it has mounted.
export const peekContactDraft = () => pending;

export const takeContactDraft = () => {
  const draft = pending;
  pending = null;
  return draft;
};
