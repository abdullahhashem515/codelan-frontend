import { useEffect, useState } from 'react';

// Small stand-ins for framer-motion's useReducedMotion and useInView, for the
// components on the first screen (navbar, hero and its background). Importing
// framer-motion there put its 44KB in the bundle every visit downloads before
// the first paint; the sections below the fold still use it, loaded with them.

const REDUCE = '(prefers-reduced-motion: reduce)';

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(REDUCE).matches;

// Follows the OS setting live, like framer-motion's hook.
export const useReducedMotion = () => {
  const [reduce, setReduce] = useState(prefersReducedMotion);
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia(REDUCE);
    const on = () => setReduce(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduce;
};

// True while the element is on screen (or, with once, from the first time it
// is). Without IntersectionObserver it reports true, so nothing stays hidden.
export const useInView = (ref, { once = false, rootMargin = '0px' } = {}) => {
  const [inView, setInView] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setInView(true);
        if (once) io.disconnect();
      } else if (!once) {
        setInView(false);
      }
    }, { rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, once, rootMargin]);
  return inView;
};

// Devices where a looping background animation costs more than it gives: few
// cores, little memory, or the visitor asked to save data. Read once.
export const isLowEndDevice = () => {
  if (typeof navigator === 'undefined') return false;
  const cores = navigator.hardwareConcurrency || 8;
  const memory = navigator.deviceMemory || 8;
  const saveData = !!navigator.connection?.saveData;
  return saveData || cores <= 4 || memory <= 2;
};
