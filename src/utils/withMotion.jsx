import { createElement } from 'react';

// framer-motion is not on the first screen any more (see Hero, Navbar): it
// loads with the parts that animate with it — the sections below the fold, the
// inner pages, the admin panel. MotionConfig reducedMotion="user" used to wrap
// the whole app from App.jsx, which put the library in the initial bundle; it
// now wraps each of those parts as it loads, with the same effect: every
// framer-motion animation inside honours the visitor's reduced-motion setting.
//
//   const Page = lazyWithRetry(withMotion(() => import('./pages/Page')));
export const withMotion = (load) => () =>
  Promise.all([load(), import('framer-motion')]).then(([mod, { MotionConfig }]) => {
    const Inner = mod.default;
    const Wrapped = (props) => createElement(MotionConfig, { reducedMotion: 'user' }, createElement(Inner, props));
    Wrapped.displayName = `withMotion(${Inner.displayName || Inner.name || 'Component'})`;
    return { default: Wrapped };
  });
