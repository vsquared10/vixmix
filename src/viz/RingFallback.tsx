import type { Visualizer } from './types';

/**
 * A static ring, drawn in CSS.
 *
 * Shown when WebGL is unavailable or the visitor has asked for reduced motion
 * (spec §8). It is deliberately a ring rather than nothing: the 2017 design's
 * resting state was a plain circle, so this reads as the product at rest rather
 * than as a missing feature. It starts no animation loop.
 *
 * Decorative to assistive technology — it conveys nothing the transport and
 * the track metadata do not already say.
 */
export const RingFallback: Visualizer = ({ color }) => (
  <div
    data-testid="ring-fallback"
    data-color={color}
    aria-hidden="true"
    className="ring-fallback"
    style={{ borderColor: color }}
  />
);
