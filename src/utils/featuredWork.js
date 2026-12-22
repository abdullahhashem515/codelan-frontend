// Thumbnails for the first screen's works (ids and order: featuredIds.js).
// 640x400 WebP copies of each cover (13–26KB), bundled with the site: the
// covers themselves are full screenshots of 60–90KB each, too heavy for
// something every visitor's first screen downloads. Titles and categories come
// from the project data, so an edit in the admin panel shows here too.
import sabq from '../assets/featured/32.webp';
import buhaza from '../assets/featured/31.webp';
import ashriat from '../assets/featured/6.webp';
import shaab from '../assets/featured/4.webp';

export { FEATURED_IDS, featuredFields } from './featuredIds';

export const FEATURED_THUMBS = { 32: sabq, 31: buhaza, 6: ashriat, 4: shaab };
