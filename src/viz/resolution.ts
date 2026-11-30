/** A canvas size in pixels. */
export type Resolution = { width: number; height: number };

/** The parts of an HTMLElement this needs — kept narrow so it is trivial to test. */
export type LayoutBox = { offsetWidth: number; offsetHeight: number } | null | undefined;

/**
 * The resolution the ring shader must work in: the layer's own LAYOUT size,
 * never its transform-scaled size.
 *
 * `ring.vert` bypasses the camera entirely (`gl_Position = vec4(position.xy, 0,
 * 1)`), so `vUv` spans the whole canvas and `uResolution` is the only thing
 * mapping shader units onto pixels. `.visualizer_layer` is 800x800 in layout
 * and is then shrunk by `transform: scale(var(--wheel-scale))`, which is the
 * same transform the wheel gets — so the shader has to stay in the
 * untransformed 800px space and let that one transform scale the result.
 *
 * `useThree().size` cannot be used for this. It comes from react-use-measure,
 * which reads `getBoundingClientRect()` and therefore reports the scaled size.
 * Feeding that in makes one shader unit equal one SCREEN pixel at every scale:
 * `uRadius = 198` then paints a 198px ring no matter how small the viewport
 * gets, while the wheel beside it shrinks to `200 * scale`. That is why the
 * ring came apart from the controls below 520px of viewport height and why the
 * bars stopped responding to the window.
 *
 * `offsetWidth`/`offsetHeight` are the right reading because they are layout
 * values and ignore CSS transforms. They round to whole pixels, which is
 * immaterial against a fixed 800.
 */
export function layoutResolution(element: LayoutBox, measured: Resolution): Resolution {
  const width = element?.offsetWidth ?? 0;
  const height = element?.offsetHeight ?? 0;

  // A detached, display:none, or jsdom-rendered canvas reports 0. A zero
  // resolution would put every fragment at the origin and discard the lot, so
  // the measured size is a better wrong answer than no answer.
  if (width > 0 && height > 0) return { width, height };
  return { width: measured.width, height: measured.height };
}
