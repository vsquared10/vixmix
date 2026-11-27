/**
 * The single source of truth for every binary asset the app ships.
 *
 * Why this file exists: in the 2017 build, fourteen `main.css` references
 * pointed into a gitignored directory with zero tracked files, so the UI
 * rendered only on the author's own machine (spec §5.5, §7.7). Routing every
 * asset through one typed map makes that failure a test failure instead of a
 * blank page.
 *
 * Static imports rather than `new URL(path, import.meta.url)`: Vite rewrites
 * the latter during transform, so the reference is not stable across the
 * browser build and the test environment. A static import is resolved by the
 * bundler, gets content hashing, and honours `base: './'`.
 */
import tabHappy from './ui/tab-happy.png';
import tabRage from './ui/tab-rage.png';
import tabEnergetic from './ui/tab-energetic.png';
import tabChill from './ui/tab-chill.png';
import tabSexy from './ui/tab-sexy.png';
import tabBummed from './ui/tab-bummed.png';
import play from './ui/play.png';
import pause from './ui/pause.png';
import next from './ui/next.png';
import previous from './ui/previous.png';
import like from './ui/like.png';
import liked from './ui/liked.png';
import albumPlaceholder from './ui/album-placeholder.jpg';

import bigShouldersDisplay from './fonts/big-shoulders-display.woff2';
import barlowCondensed from './fonts/barlow-condensed.woff2';

/**
 * The twelve images the 2017 stylesheet actually referenced. `#outer_oval` and
 * `#inner_oval` are not here on purpose: they are `background-color` plus
 * `border-radius` in CSS, never images, so the two oval PNGs in the source
 * tree were always dead weight.
 *
 * `albumPlaceholder` is the thirteenth: it stands in for missing album art and
 * replaces the 2017 `13_Album_Cover@3x.png` reference.
 */
export type UiAssetName =
  | 'tabHappy'
  | 'tabRage'
  | 'tabEnergetic'
  | 'tabChill'
  | 'tabSexy'
  | 'tabBummed'
  | 'play'
  | 'pause'
  | 'next'
  | 'previous'
  | 'like'
  | 'liked'
  | 'albumPlaceholder';

export const UI_ASSETS: Record<UiAssetName, string> = {
  tabHappy,
  tabRage,
  tabEnergetic,
  tabChill,
  tabSexy,
  tabBummed,
  play,
  pause,
  next,
  previous,
  like,
  liked,
  albumPlaceholder,
};

export type FontAssetName = 'bigShouldersDisplay' | 'barlowCondensed';

/**
 * Open replacements for the 2017 commercial faces, latin subset only.
 * Dharma Gothic C (Flat-It) -> Big Shoulders Display
 * Flama Condensed (Feliciano Type) -> Barlow Condensed
 * The originals are retail desktop faces whose licences do not cover web
 * embedding; the `.otf` files are never shipped (spec §7.3).
 */
export const FONT_ASSETS: Record<FontAssetName, string> = {
  bigShouldersDisplay,
  barlowCondensed,
};
