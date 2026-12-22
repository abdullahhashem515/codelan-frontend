// "I want a similar project" on a work's page opens the contact form with the
// message already started ("…similar to Sabq Import & Export"), so the visitor
// only adds what is theirs. The form may not exist yet when the button is
// pressed — it is on the home page, and its section mounts on approach — so the
// draft is kept for it to read when it mounts, and announced to it if it has.
export const CONTACT_DRAFT_EVENT = 'codelanco:contact-draft';

let pending = null;

export const requestContactDraft = (text) => {
  pending = text;
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(CONTACT_DRAFT_EVENT, { detail: text }));
};

export const takeContactDraft = () => {
  const text = pending;
  pending = null;
  return text;
};

// The opening line for a project like another, in either language.
export const similarProjectText = (title, ar) => (ar
  ? `مرحبًا، أريد مشروعًا مشابهًا لـ «${title}».`
  : `Hello, I would like a project similar to "${title}".`);

export const waLink = (digits, text) => (digits ? `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}` : null);
