import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from 'vitest';

/**
 * These assert on the stylesheet's TEXT, not on rendered layout.
 *
 * jsdom applies no CSS from an imported stylesheet, so computed-style
 * assertions here would pass against an empty rule and prove nothing. What
 * these can honestly guarantee is that the declarations spec §7.5 and §7.10
 * require are present and have not been dropped by a later edit. Whether the
 * resulting layout actually looks right is verified in a real browser, not
 * here.
 */
const css = readFileSync(resolve(process.cwd(), 'src/styles.css'), 'utf8');

test('the wheel scales rather than reflowing on narrow viewports', () => {
  // spec §7.10: reflowing a radial layout means redesigning it.
  expect(css).toMatch(/--wheel-scale/);
  expect(css).toMatch(/\.track_controller\s*\{[^}]*transform:\s*scale\(var\(--wheel-scale\)\)/s);
});

test('the stylesheet does not try to compute the scale itself', () => {
  // `calc((100vw - 32px) / 400)` is a length, not a ratio; scale() rejects it
  // and the transform is dropped with no error. useWheelScale owns the value.
  expect(css).not.toMatch(/--wheel-scale:\s*calc\([^)]*100vw/);
});

test('the scaled wheel occupies its real footprint, not 400px', () => {
  // Otherwise a shrunken wheel leaves a 400px hole in the layout below it.
  expect(css).toMatch(
    /\.wheel_frame\s*\{[^}]*calc\(var\(--wheel-size\) \* var\(--wheel-scale\)\)/s,
  );
});

test('the page cannot scroll sideways at any width', () => {
  expect(css).toMatch(/html,\s*\n?body,\s*\n?#root\s*\{[^}]*overflow:\s*hidden/s);
});

test('the React root is given a height', () => {
  // Found in the browser: .holder is height:100%, which resolves against
  // #root's auto height and collapses the whole layout into the top of the
  // page. Nothing in jsdom or the build catches this.
  expect(css).toMatch(/#root\s*\{[^}]*height:\s*100%/s);
});

test('transport controls keep a 44px hit area independent of painted size', () => {
  // A 4%-wide control on a wheel scaled to 320px paints at about 13px.
  // Dividing by the wheel scale cancels the parent transform, so the hit area
  // is 44 DEVICE pixels rather than 44 scaled ones.
  expect(css).toMatch(/width:\s*calc\(44px \/ var\(--wheel-scale\)\)/);
  expect(css).toMatch(/height:\s*calc\(44px \/ var\(--wheel-scale\)\)/);
});

test('the hover reveal is gated on a hover-capable pointer', () => {
  // spec §7.5: on touch, mouseleave can hide the controls permanently.
  expect(css).toMatch(/@media \(hover: hover\)/);
  const gated = css.slice(css.indexOf('@media (hover: hover)'));
  expect(gated).toMatch(/opacity:\s*0;/);
});

test('the controls are not hidden outside that media query', () => {
  // The fade must not leak into the ungated rules, or touch users lose the
  // transport entirely.
  const beforeHoverQuery = css.slice(0, css.indexOf('@media (hover: hover)'));
  expect(beforeHoverQuery).not.toMatch(/\.control[^{]*\{[^}]*opacity:\s*0;/s);
});

test('keyboard focus reveals the controls even without hover', () => {
  expect(css).toMatch(/:focus-visible/);
});

test('reduced motion stops the marquee as well as the ring', () => {
  expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
  expect(reduced).toMatch(/animation:\s*none/);
});

test('the wheel centres its absolutely-positioned children', () => {
  // #inner_oval and .marquee are position:absolute with no `left`, so they
  // depend on the STATIC position. In a flex container that is governed by
  // justify-content; in a plain block it collapses to the left edge, which
  // put both 30px off-centre, sharing the outer oval's left tangent.
  expect(css).toMatch(/\.track_controller\s*\{[^}]*display:\s*flex/s);
  expect(css).toMatch(/\.track_controller\s*\{[^}]*justify-content:\s*center/s);
});

test('the mood wheel wrapper is out of flow', () => {
  // The six tabs are absolute with no offsets, so they take their static
  // position from this wrapper. If it participates in the flex layout it
  // becomes a zero-width item at the centre and every wedge lands 200px
  // right of where it belongs.
  expect(css).toMatch(/\.mood_wheel\s*\{[^}]*position:\s*absolute/s);
  expect(css).toMatch(/\.mood_wheel\s*\{[^}]*inset:\s*0/s);
});

test('the display type sizes are tunable from one place', () => {
  // Victor is still choosing these by eye, so they are knobs rather than
  // values buried in rules. Measured context: Dharma Gothic C renders at
  // 0.46x the width of Big Shoulders Display at the same size, so the 2017
  // point sizes could not be carried across directly.
  expect(css).toMatch(/--title-size:/);
  expect(css).toMatch(/--artist-size:/);
  expect(css).toMatch(/#track_link\s*\{[^}]*font-size:\s*var\(--title-size\)/s);
  expect(css).toMatch(/#artist_link\s*\{[^}]*font-size:\s*var\(--artist-size\)/s);
  // pt sizes would mean the 2017 values survived the font substitution.
  expect(css).not.toMatch(/font-size:\s*\d+pt/);
});

test('NEXT VIDEO is derived from the title size, never set independently', () => {
  // It must stay subordinate to the track metadata. Tying it to --title-size
  // means tuning the title cannot silently leave NEXT VIDEO as the loudest
  // text in the wheel, which is what happened when they were independent.
  expect(css).toMatch(/--next-video-size:\s*calc\(var\(--title-size\)/);
  expect(css).toMatch(/\.new_video\s*\{[^}]*font-size:\s*var\(--next-video-size\)/s);
  // A hard-coded override would defeat the point.
  expect(css).not.toMatch(/\.new_video\s*\{[^}]*font-size:\s*\d+px/s);
});

test('track metadata is anchored to the wheel centre, not to the top edge', () => {
  // Originally the text simply flowed from the top of the 340px marquee box,
  // so its distance from the album art changed whenever the font size did.
  // Centring it and lifting it by a fixed offset makes the position
  // independent of the type size.
  expect(css).toMatch(/--meta-rise:/);
  expect(css).toMatch(/\.marquee\s*\{[^}]*align-items:\s*center/s);
  expect(css).toMatch(/\.marquee\s*\{[^}]*padding-bottom:\s*calc\(var\(--meta-rise\)/s);
});

test('the progress arc is visible and carries its 2017 base rotation', () => {
  // Three declarations were dropped in the port. Without them the arc's pie
  // falls through to `.pie { background-color: #141414 }` — byte-identical to
  // the oval behind it — so the control is invisible, and with no 180deg base
  // rotation it would sweep the wrong half even once it could be seen.
  expect(css).toMatch(/#progress_bar\s*\{[^}]*transform:\s*rotate\(180deg\)/s);
  expect(css).toMatch(/#progress_bar\s*\{[^}]*background:\s*gray/s);
  expect(css).toMatch(/#progress_bar\s*\{[^}]*opacity\(0?\.25\)/s);
  expect(css).toMatch(/#progress_bar\s+\.pie\s*\{[^}]*background-color:\s*#494949/s);
});

test('the mood hover tint cannot reach the progress arc', () => {
  // `.pie:hover { background-color: var(--mood-color) }` also matches
  // `#progress_bar .pie`, where --mood-color is never set. An invalid var()
  // makes the declaration invalid at computed-value time, so the arc would
  // turn transparent on hover.
  expect(css).not.toMatch(/(?<![\w.#-])\.pie:hover/);
  expect(css).toMatch(/button\.pie:hover/);
});

test('the visualizer layer is concentric with the wheel and scales with it', () => {
  // The canvas used to be inset:0 on the viewport, so its centre was the
  // page centre, not the wheel's — the footer and status message pushed the
  // wheel up and the bars emerged from inside the oval at the top. It also
  // stayed 396px wide while the wheel scaled down, overflowing a phone.
  expect(css).toMatch(/\.visualizer_layer\s*\{[^}]*transform:[^;]*scale\(var\(--wheel-scale\)\)/s);
  expect(css).toMatch(/\.visualizer_layer\s*\{[^}]*top:\s*50%/s);
  expect(css).toMatch(/\.visualizer_layer\s*\{[^}]*left:\s*50%/s);
  expect(css).not.toMatch(/\.visualizer_layer\s*\{[^}]*inset:\s*0/s);
});

test('the WebGL overlay composites with the video rather than covering it', () => {
  expect(css).toMatch(/\.ring-canvas\s*\{[^}]*mix-blend-mode/s);
  expect(css).toMatch(/\.ring-canvas\s*\{[^}]*pointer-events:\s*none/s);
});

test('no stylesheet asset reference is absolute', () => {
  // Global Constraint: the build must work under any path prefix.
  const urls = [...css.matchAll(/url\((['"]?)([^'")]+)\1\)/g)].map((m) => m[2]!);
  expect(urls.length).toBeGreaterThan(0);
  for (const url of urls) expect(url.startsWith('/')).toBe(false);
});

test('the commercial 2017 faces are not referenced', () => {
  expect(css).not.toMatch(/DharmaGothicC/i);
  expect(css).not.toMatch(/FlamaCondensed/i);
  expect(css).not.toMatch(/\.otf/i);
});
