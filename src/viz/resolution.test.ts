import { expect, test } from 'vitest';
import { layoutResolution } from './resolution';

/**
 * These pin the fix for the viewport-height bug.
 *
 * `.visualizer_layer` is 800x800 in LAYOUT and is then shrunk by
 * `transform: scale(var(--wheel-scale))`. `useThree().size` comes from
 * react-use-measure, which reports `getBoundingClientRect()` — the
 * TRANSFORMED size. Feeding that to `uResolution` cancels the transform out
 * inside the shader: one shader unit becomes exactly one SCREEN pixel at every
 * scale, so `uRadius = 198` paints a 198px ring whatever the viewport does,
 * while the wheel next to it shrinks to 200 * scale. Below 520px of viewport
 * height the two therefore come apart, and the bars stop responding to the
 * window at all.
 */

const LAYER = { offsetWidth: 800, offsetHeight: 800 };

test('reports the layout size, not the transform-scaled size', () => {
  expect(layoutResolution(LAYER, { width: 640, height: 640 })).toEqual({
    width: 800,
    height: 800,
  });
});

test('one shader unit is one layout pixel at every wheel scale', () => {
  // The invariant the bug broke. The shader must work in the layer's own
  // untransformed pixel space, so that the single CSS transform scales the
  // ring and the wheel by the same factor.
  for (const scale of [1, 0.9925, 0.8, 0.5, 0.3]) {
    const measured = { width: 800 * scale, height: 800 * scale };
    const resolution = layoutResolution(LAYER, measured);
    expect(resolution.width).toBe(LAYER.offsetWidth);
    expect(resolution.height).toBe(LAYER.offsetHeight);
  }
});

test('falls back to the measured size when there is no layout box', () => {
  // jsdom reports 0 for offsetWidth, and so does a detached or display:none
  // canvas. A zero resolution would make every fragment discard.
  expect(
    layoutResolution({ offsetWidth: 0, offsetHeight: 0 }, { width: 300, height: 200 }),
  ).toEqual({ width: 300, height: 200 });
});

test('a missing element falls back rather than throwing', () => {
  expect(layoutResolution(null, { width: 120, height: 90 })).toEqual({ width: 120, height: 90 });
});
