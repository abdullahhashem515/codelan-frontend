// A service as the site shows it: the admin's record (title, description,
// technologies) joined with its page content (src/content/services.js).
// Shared by the services section, the service page and the build's crawler
// pages, so all three agree on which service is which.
import { artKindFor, WORK_TABS_FOR_KIND } from '../components/illustrations/serviceKinds.js';
import { SERVICE_CONTENT, TRACKS } from '../content/services.js';
import { WORK_KINDS, kindOf } from './workKinds.js';

const parseTags = (tags) => {
  if (Array.isArray(tags)) return tags;
  if (typeof tags === 'string' && tags) return tags.split(',').map(t => t.trim()).filter(Boolean);
  return [];
};

export const isActiveService = (s) => s.is_active !== false && s.is_active !== 0;

export const fromApiService = (s) => {
  const base = {
    id:      s.id,
    icon:    s.icon           ?? '⚡',
    title:   s.title          ?? '',
    titleEn: s.title_en       ?? '',
    desc:    s.description    ?? '',
    descEn:  s.description_en ?? '',
    tags:    parseTags(s.tags),
    category: s.category ?? '',
  };
  const kind = artKindFor(base);
  return { ...base, kind, content: SERVICE_CONTENT[kind] ?? null };
};

// The services in their three tracks, in TRACKS order; within a track, in the
// admin's order. A service whose kind has no content yet (a new one, not
// matched by title) is kept, in a last group without a heading, rather than
// dropped.
export const groupByTrack = (services) => {
  const groups = TRACKS
    .map(track => ({ track, items: services.filter(s => s.content?.track === track.key) }))
    .filter(g => g.items.length > 0);
  const other = services.filter(s => !s.content);
  if (other.length) groups.push({ track: null, items: other });
  return groups;
};

// The tabs of published work a project falls in.
export const workTabsOf = (projects) => new Set((projects ?? [])
  .filter(p => !p.status || p.status === 'active')
  .map(p => WORK_KINDS[kindOf(p.project_type ?? p.type)].tab));

// The portfolio tab that holds a service's examples, if any is published.
export const workTabFor = (service, tabs) => (WORK_TABS_FOR_KIND[service.kind] ?? []).find(t => tabs.has(t)) ?? null;

// Published works that show a service, best-matching tab first.
export const worksFor = (service, projects) => {
  const tabs = WORK_TABS_FOR_KIND[service.kind] ?? [];
  const active = (projects ?? []).filter(p => !p.status || p.status === 'active');
  return tabs.flatMap(tab => active.filter(p => WORK_KINDS[kindOf(p.project_type ?? p.type)].tab === tab));
};
