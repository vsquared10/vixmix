import { expect, test } from 'vitest';
import { ARC_INNER_RADIUS, ARC_OUTER_RADIUS, seekRatioFromPoint } from './seek';

/**
 * The arc's own geometry, which the click target has to agree with exactly.
 *
 * `#progress_bar` is clipped to one half and then rotated 180deg, and `.pie`
 * inside it rotates `ratio * 180`. The net sweep in SCREEN space runs from 6
 * o'clock, up the left side, to 12 o'clock. The 2017 design confirms the
 * direction independently: the elapsed readout is pinned to `bottom: 2.2%` and
 * the remaining readout to `top: 2.4%`.
 */

/** The wheel's on-screen footprint at scale 1, placed at a non-zero origin so
 *  a forgotten `left`/`top` subtraction cannot pass. */
const BOX = { left: 40, top: 100, width: 400, height: 400 };
const CX = BOX.left + 200;
const CY = BOX.top + 200;

/** A point on the arc at a given clock position, `radius` out from centre. */
function at(clockHour: number, radius = (ARC_INNER_RADIUS + ARC_OUTER_RADIUS) / 2) {
  const fromTop = (clockHour / 12) * 2 * Math.PI;
  return { x: CX + Math.sin(fromTop) * radius, y: CY - Math.cos(fromTop) * radius };
}

test('six o-clock is the start of the track', () => {
  expect(seekRatioFromPoint(at(6), BOX)).toBeCloseTo(0);
});

test('nine o-clock is the midpoint', () => {
  expect(seekRatioFromPoint(at(9), BOX)).toBeCloseTo(0.5);
});

test('twelve o-clock is the end of the track', () => {
  // The degenerate case: atan2 gives 0 here, which would read as the START of
  // the track and seek a tap at the finish line back to the beginning.
  expect(seekRatioFromPoint(at(12), BOX)).toBeCloseTo(1);
});

test('the quarter marks fall where the sweep puts them', () => {
  expect(seekRatioFromPoint(at(7.5), BOX)).toBeCloseTo(0.25);
  expect(seekRatioFromPoint(at(10.5), BOX)).toBeCloseTo(0.75);
});

test('the right half belongs to the mood wedges, not the arc', () => {
  for (const hour of [1, 3, 4.5]) {
    expect(seekRatioFromPoint(at(hour), BOX)).toBeNull();
  }
});

test('a tap near the centre is ignored rather than guessed at', () => {
  // The album art and the rewind button live here, and the angle is noise this
  // close in.
  expect(seekRatioFromPoint(at(9, 40), BOX)).toBeNull();
});

test('a tap outside the wheel is ignored', () => {
  // The element is a square, so its corners reach radius 283.
  expect(seekRatioFromPoint(at(9, 260), BOX)).toBeNull();
});

test('the radius band is read in wheel units, so it survives --wheel-scale', () => {
  // The element is scaled, not reflowed: at scale 0.5 the arc sits 85-100
  // screen px out, and a band expressed in screen pixels would reject all of
  // it. Half-size box, and the same clock positions must still map the same.
  const scaled = { left: 0, top: 0, width: 200, height: 200 };
  const cx = 100;
  const cy = 100;
  const midRadius = (((ARC_INNER_RADIUS + ARC_OUTER_RADIUS) / 2) * 200) / 400;

  expect(seekRatioFromPoint({ x: cx, y: cy + midRadius }, scaled)).toBeCloseTo(0);
  expect(seekRatioFromPoint({ x: cx - midRadius, y: cy }, scaled)).toBeCloseTo(0.5);
  expect(seekRatioFromPoint({ x: cx, y: cy - midRadius }, scaled)).toBeCloseTo(1);
});

test('a zero-sized box is ignored rather than dividing by zero', () => {
  expect(seekRatioFromPoint({ x: 0, y: 0 }, { left: 0, top: 0, width: 0, height: 0 })).toBeNull();
});
