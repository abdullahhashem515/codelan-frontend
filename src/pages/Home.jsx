import { useEffect, Suspense } from 'react';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import Navbar from '../components/Navbar';
import Hero from '../sections/Hero';
import { useSettings } from '../context/SettingsContext';
import { useLang } from '../context/LangContext';

// Below-fold sections — lazy loaded to reduce initial JS parse time
// Fetched ahead at idle — it mounts only on the first scroll (see below).
// Each one that animates loads with framer-motion and its MotionConfig, so
// every animation in it honours the visitor's reduced-motion setting
// (utils/withMotion). The methodology has no animation and loads alone.
import { withMotion } from '../utils/withMotion';
const loadServices  = withMotion(() => import('../sections/Services'));
const Services      = lazyWithRetry(loadServices);
const Portfolio     = lazyWithRetry(withMotion(() => import('../sections/Portfolio')));
const Methodology   = lazyWithRetry(() => import('../sections/Methodology'));
const Architecture  = lazyWithRetry(() => import('../sections/Architecture'));
const Testimonials  = lazyWithRetry(withMotion(() => import('../sections/Testimonials')));
const Contact       = lazyWithRetry(withMotion(() => import('../sections/Contact')));
const FieldGallery  = lazyWithRetry(withMotion(() => import('../sections/FieldGallery')));
const Footer        = lazyWithRetry(withMotion(() => import('../components/Footer')));

import DeferredSection from '../components/DeferredSection';
import { FIELD_IMAGES } from '../utils/fieldImages';
import { BOOT } from '../utils/boot';

// Keeps the section's reserved height while its code downloads. It used to be
// a 192px strip: the placeholder (900px and more) was swapped for it, the next
// section's placeholder slid up into the mount-on-approach zone, mounted, and
// collapsed in turn — so every section on the page loaded and rendered at
// startup in a chain, which was most of the main-thread work on a phone.
const SectionFallback = ({ minHeight = 0 }) => <div style={{ minHeight }} aria-hidden="true" />;

const SECTIONS = [
  { id: 'services',     minHeight: 900,  Component: Services,     untilScroll: true },
  { id: 'portfolio',    minHeight: 1000, Component: Portfolio    },
  { id: 'architecture', minHeight: 900,  Component: Architecture },
  { id: 'methodology',  minHeight: 520,  Component: Methodology  },
  // Only on the page once photos exist in src/assets/field/ — an empty
  // placeholder would otherwise reserve 900px of nothing.
  ...(FIELD_IMAGES.length ? [{ id: 'field', minHeight: 900, Component: FieldGallery }] : []),
  // Left out when the build found no published testimonials: the section
  // rendered nothing, but its placeholder still reserved 700px of empty page
  // until it mounted and collapsed — a blank band, then a jump. A testimonial
  // added later appears from the next build on.
  ...(BOOT.testimonialCount === 0 ? [] : [{ id: 'testimonials', minHeight: 700, Component: Testimonials }]),
  { id: 'contact',      minHeight: 900,  Component: Contact      },
];

const setMeta = (name, content) => {
  if (!content) return;
  let el = document.querySelector(`meta[name="${name}"]`);
  if (!el) { el = document.createElement('meta'); el.setAttribute('name', name); document.head.appendChild(el); }
  el.setAttribute('content', content);
};

const setOgMeta = (property, content) => {
  if (!content) return;
  let el = document.querySelector(`meta[property="${property}"]`);
  if (!el) { el = document.createElement('meta'); el.setAttribute('property', property); document.head.appendChild(el); }
  el.setAttribute('content', content);
};

const Home = () => {
  const settings = useSettings();

  // The first section's code, fetched while the browser is idle, so that
  // mounting it on the first scroll does not wait on the network.
  useEffect(() => {
    const fetchAhead = () => {
      loadServices().catch(() => {});
    };
    if (window.requestIdleCallback) {
      const h = window.requestIdleCallback(fetchAhead, { timeout: 4000 });
      return () => window.cancelIdleCallback(h);
    }
    const t = window.setTimeout(fetchAhead, 2500);
    return () => window.clearTimeout(t);
  }, []);
  const { lang } = useLang();
  const ar = lang === 'ar';

  useEffect(() => {
    const title = ar ? settings.metaTitleAr : settings.metaTitleEn;
    const desc  = ar ? settings.metaDescAr  : settings.metaDescEn;

    if (title) document.title = title;
    setMeta('description', desc);
    setMeta('keywords', settings.keywords.join(', '));
    setOgMeta('og:title', title);
    setOgMeta('og:description', desc);
    if (settings.ogImage) setOgMeta('og:image', settings.ogImage);

    if (settings.favicon) {
      let link = document.querySelector("link[rel~='icon']");
      if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link); }
      link.href = settings.favicon;
    }
  }, [settings, lang, ar]);

  return (
    <>
      <Navbar />
      <main>
        <Hero />
        {/* Sections follow one another as an ordinary page: no clip reveals,
            no lag, no sliding over each other. */}
        {SECTIONS.map(({ id, minHeight, Component, untilScroll }) => (
          <DeferredSection key={id} id={id} minHeight={minHeight} untilScroll={untilScroll}>
            <Suspense fallback={<SectionFallback minHeight={minHeight} />}><Component /></Suspense>
          </DeferredSection>
        ))}
      </main>
      <DeferredSection id="site-footer" minHeight={420}>
        <Suspense fallback={<SectionFallback minHeight={420} />}><Footer /></Suspense>
      </DeferredSection>
    </>
  );
};

export default Home;
