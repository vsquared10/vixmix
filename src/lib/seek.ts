import { WHEEL_SIZE } from '../ui/useWheelScale';

/** The arc is painted between the inner oval's edge and the outer oval's. */
export const ARC_INNER_RADIUS = 170;
export const ARC_OUTER_RADIUS = 200;

/**
 * Widens the band either side of the painted arc. The arc itself is only 30
 * wheel-units thick, which `--wheel-scale` can shrink to ~20 CSS px on a
 * phone — below a usable touch target. The slop is in wheel units so it
 * shrinks with everything else rather than swamping the arc at small sizes.
 */
const RADIUS_SLOP = 20;

export type Point = { x: number; y: number };
/** The shape of the part of a DOMRect this needs. */
export type Box = { left: number; top: number; width: number; height: number };

/**
 * Where in the track a tap at `point` lands, as 0..1, or `null` if the tap is
 * not on the arc.
 *
 * The sweep runs from 6 o'clock, up the LEFT side, to 12 o'clock. That is not
 * a choice made here — it is what `#progress_bar`'s `rotate(180deg)` does to
 * `.pie`'s `rotate(ratio * 180deg)`, and the 2017 design agrees with it by
 * pinning the elapsed readout to the bottom and the remaining readout to the
 * top. The right half is left alone because the six mood wedges live there.
 */
export function seekRatioFromPoint(point: Point, box: Box): number | null {
  if (box.width <= 0 || box.height <= 0) return null;

  const dx = point.x - (box.left + box.width / 2);
  const dy = point.y - (box.top + box.height / 2);

  // The wheel is scaled, never reflowed, so every internal measurement is
  // tuned against its native 400px. Converting the tap into those units keeps
  // the radius band as one pair of numbers at every viewport size.
  const radius = (Math.hypot(dx, dy) * WHEEL_SIZE) / box.width;
  if (radius < ARC_INNER_RADIUS - RADIUS_SLOP) return null;
  if (radius > ARC_OUTER_RADIUS + RADIUS_SLOP) return null;
  if (dx > 0) return null;

  // Clockwise from 12 o'clock. Mapped onto (0, 2PI] rather than [0, 2PI):
  // atan2 returns 0 at exactly 12 o'clock, which as a ratio would read as the
  // START of the track and send a tap on the finish line back to the
  // beginning. The arc occupies PI..2PI, so 2PI is the correct end.
  const clockwise = Math.atan2(dx, -dy);
  const sweep = clockwise <= 0 ? clockwise + 2 * Math.PI : clockwise;

  return Math.min(1, Math.max(0, sweep / Math.PI - 1));
}
