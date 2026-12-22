import { useState } from 'react';
// Links in the current language (/en/… on the English site).
import Link from './LocalLink';
import { Play } from 'lucide-react';
import TiltCard from './TiltCard';
import { fadeUp } from '../utils/motion';
import { WORK_KINDS, kindOf } from '../utils/workKinds';
import { cardThumb } from '../utils/video';

// A work as a card, for the home page's selection and the /projects page.
// What it carries: a real image, the full name (never cut), the sector, one
// sentence on what it is, and one link — the whole card, to its page. The
// technology tags it used to show were the noisiest thing on it, and are on
// the work's own page.

// The frame takes the screenshot's own proportions once it loads. Phones differ
// (9:16, 9:19.5, 9:20…), and a fixed shape cropped the bottom of shorter
// screens — often exactly where an app keeps its controls.
const PhoneFrame = ({ src, alt = '', className = '', eager = false }) => {
  const [ratio, setRatio] = useState(9 / 19.5);
  return (
    <div
      className={`relative mx-auto shrink-0 rounded-[2rem] border-[6px] border-gray-800 bg-gray-900 overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.55)] ${className}`}
      style={{ aspectRatio: ratio }}
    >
      <img
        src={src}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        onLoad={(e) => { const { naturalWidth: w, naturalHeight: h } = e.currentTarget; if (w && h) setRatio(w / h); }}
        className="w-full h-full object-cover object-top"
      />
    </div>
  );
};

// The generated artwork, still used when a project has no screenshot yet.
const PlaceholderArt = ({ color }) => (
  <svg viewBox="0 0 120 80" aria-hidden="true" className="w-32 opacity-50 self-center">
    <rect x="10" y="10" width="100" height="60" rx="8" fill="none" stroke={color} strokeWidth="2" opacity="0.6" />
    <circle cx="60" cy="40" r="15" fill="none" stroke={color} strokeWidth="1.5" opacity="0.8" />
    <line x1="10" y1="40" x2="45" y2="40" stroke={color} strokeWidth="1" opacity="0.5" />
    <line x1="75" y1="40" x2="110" y2="40" stroke={color} strokeWidth="1" opacity="0.5" />
  </svg>
);

const PlayMark = () => (
  <span aria-hidden="true" className="relative flex items-center justify-center w-14 h-14 rounded-full bg-white/95 text-[#0158B0] shadow-[0_10px_40px_rgba(0,0,0,0.45)] transition-transform duration-300 group-hover:scale-110">
    <Play size={22} className="ml-1" fill="currentColor" />
  </span>
);

// A managed account is shown the way its audience sees it: a grid of posts.
const PostGrid = ({ images, cells }) => (
  <div className={`grid grid-cols-3 gap-0.5 w-full h-full ${cells === 6 ? 'grid-rows-2' : 'grid-rows-1'}`}>
    {images.slice(0, cells).map(src => (
      <img key={src} src={src} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
    ))}
  </div>
);

// The sector: the admin's category ("online store", "sports club website"),
// or the kind of work when none is set.
const sectorOf = (project, ar) => {
  const k = WORK_KINDS[kindOf(project.type)];
  return (ar ? project.category : (project.categoryEn || project.category)) || (ar ? k.ar : k.en);
};

const KindBadge = ({ type, label }) => {
  const { Icon } = WORK_KINDS[kindOf(type)];
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-300 bg-white/[0.07] border border-white/10 px-2.5 py-1 rounded">
      <Icon size={12} aria-hidden="true" />
      {label}
    </span>
  );
};

const CardMedia = ({ project }) => {
  const kind = kindOf(project.type);
  const { image, images } = project;

  if (kind === 'social' && images.length >= 3) return <PostGrid images={images} cells={images.length >= 6 ? 6 : 3} />;

  if (kind === 'motion') {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#0a1628] via-[#0158B0]/40 to-[#050810]">
        {image && <img src={cardThumb(image)} alt="" loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 motion-reduce:transform-none" />}
        <span className="relative z-20"><PlayMark /></span>
      </div>
    );
  }

  if (!image) return <PlaceholderArt color={project.strokeColor} />;

  if (kind === 'mobile') {
    return <PhoneFrame src={image} className="h-[400px] rounded-[1.75rem] group-hover:-translate-y-1 transition-transform duration-500 motion-reduce:transform-none" />;
  }

  // Screenshots are read from the top; posters and photos from the middle.
  return (
    <img src={image} alt="" loading="lazy" decoding="async"
      className={`w-full h-full object-cover ${kind === 'web' ? 'object-top' : 'object-center'} group-hover:scale-105 transition-transform duration-700 motion-reduce:transform-none`} />
  );
};

// App cards are tall: a phone screen is portrait, and squeezing it into the
// band the other cards use left it unreadable.
const WorkCard = ({ project, ar, viewLabel }) => {
  const kind = kindOf(project.type);
  const isApp = kind === 'mobile';
  const title = ar ? project.title : (project.titleEn || project.title);
  const desc = ar ? project.desc : (project.descEn || project.desc);
  const darkBg = project.image && !isApp;
  return (
    <TiltCard
      variants={fadeUp}
      className={`relative grow ${isApp ? 'basis-[280px] max-w-[360px]' : 'basis-[320px] max-w-[440px]'} rounded-2xl border border-white/10 bg-white/[0.03] hover:border-white/20 overflow-hidden group transition-[transform,border-color] duration-300 hover:-translate-y-2 motion-reduce:transform-none`}
    >
      <Link to={`/projects/${project.id}`} className="flex flex-col h-full no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a7fff] rounded-2xl">
        <span
          aria-hidden="true"
          className="absolute top-0 inset-x-0 h-1 z-20 opacity-60 group-hover:opacity-100 transition-opacity duration-300"
          style={{ background: project.strokeColor }}
        />
        <div className={`${isApp ? 'h-[440px] items-center' : 'h-52 items-end'} w-full relative overflow-hidden flex justify-center ${darkBg ? 'bg-[#0d1428]' : `bg-gradient-to-br ${project.thumbGradient}`}`}>
          <CardMedia project={project} />
          {!isApp && <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#0a0f1e]/70 z-10 pointer-events-none" />}
        </div>

        <div className="p-6 flex flex-col flex-1">
          <div className="mb-3">
            <KindBadge type={project.type} label={sectorOf(project, ar)} />
          </div>
          {/* The full name, never cut: "Waseet Media — wedding & event
              photography" said what the business does only in its second half. */}
          <h3 className="text-xl font-bold text-white mb-3 leading-snug">{title}</h3>
          {desc && <p className="text-slate-400 text-sm leading-relaxed mb-5 line-clamp-2">{desc}</p>}
          <span className="mt-auto pt-4 border-t border-white/5 text-sm font-semibold text-white/90 group-hover:underline">
            {viewLabel} {ar ? '←' : '→'}
          </span>
        </div>
      </Link>
    </TiltCard>
  );
};

export default WorkCard;
