// The works on the home page's first screen, in the owner's order (chosen
// 22 Dec 2026): Sabq, Ahmed Buhaza, Ashriat Al-Bihar, Shaab Hadramout — their
// ids in the admin panel. Kept apart from featuredWork.js (which bundles the
// thumbnails) so the build script can read it in Node, where images cannot be
// imported. Changing the selection means a new id here plus its thumbnail in
// src/assets/featured/ and featuredWork.js.
export const FEATURED_IDS = [32, 31, 6, 4];

// The fields the first screen needs, from a project as the API returns it.
export const featuredFields = (p) => ({
  id: p.id,
  title: p.title ?? '',
  title_en: p.title_en ?? '',
  category: p.category ?? '',
  category_en: p.category_en ?? '',
});

// The works section of the home page: six, one per sector and kind, none of
// them repeating the first screen's four — an education app, a point-of-sale
// system, a camera installation, an online store, a production company's site
// and a 3D motion ad. A government work (the police college lab) is left out
// until the owner confirms it may be shown. The rest are on /projects.
// Missing ids (unpublished later) are skipped, and the newest works fill in.
export const HOME_WORK_IDS = [10, 14, 27, 29, 30, 19];
export const HOME_WORK_COUNT = 6;
