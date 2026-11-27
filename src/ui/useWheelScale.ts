import { useEffect } from 'react';

/** The wheel's native size. Every internal offset is tuned against it. */
export const WHEEL_SIZE = 400;
/** 16px of breathing room either side. */
export const WHEEL_GUTTER = 32;
/** Room left for the footer and any message below the wheel. */
export const VERTICAL_CHROME = 120;
/** Below this the wheel is unusable anyway; stops it collapsing to nothing. */
const MIN_SCALE = 0.3;

/**
 * Sets `--wheel-scale` as a unitless number.
 *
 * This exists because CSS cannot express it. The obvious rule,
 * `--wheel-scale: calc((100vw - 32px) / 400)`, produces a LENGTH: CSS has no
 * way to divide a length by a length to get a ratio. Passing a length to
 * `scale()` is invalid, so the browser drops the transform entirely and the
 * wheel renders at a full 400px, overflowing a phone — which is exactly what
 * it did before this hook, silently and with no error anywhere.
 *
 * Height is considered as well as width: a phone in landscape is wide and
 * short, and scaling on width alone runs the wheel off the top and bottom.
 */
export function useWheelScale(target?: HTMLElement): void {
  useEffect(() => {
    const element = target ?? document.documentElement;

    const apply = () => {
      const byWidth = (window.innerWidth - WHEEL_GUTTER) / WHEEL_SIZE;
      const byHeight = (window.innerHeight - VERTICAL_CHROME) / WHEEL_SIZE;
      const scale = Math.max(MIN_SCALE, Math.min(1, byWidth, byHeight));
      element.style.setProperty('--wheel-scale', String(scale));
    };

    apply();
    window.addEventListener('resize', apply);
    window.addEventListener('orientationchange', apply);
    return () => {
      window.removeEventListener('resize', apply);
      window.removeEventListener('orientationchange', apply);
    };
  }, [target]);
}
