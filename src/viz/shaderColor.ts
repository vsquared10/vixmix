import { Color, LinearSRGBColorSpace } from 'three';

/**
 * Builds the colour uniform for a hand-written shader.
 *
 * three enables colour management by default, so `new Color('rgb(69,207,130)')`
 * converts the input to linear-sRGB and stores (0.0595, 0.6240, 0.2232).
 * three's built-in materials undo that at the end of their fragment shaders
 * via the `colorspace_fragment` chunk — but a user-authored `ShaderMaterial`
 * includes no such chunk, so the linear value would be written straight to an
 * sRGB framebuffer and every mood would paint far too dark: happy would come
 * out rgb(12,127,46) instead of rgb(69,207,130).
 *
 * Declaring the input as already-linear skips the conversion, so the bytes the
 * spec pins are the bytes the shader emits.
 */
export function toShaderColor(css: string): Color {
  const colour = new Color();
  try {
    colour.setStyle(css, LinearSRGBColorSpace);
  } catch {
    colour.setRGB(1, 1, 1, LinearSRGBColorSpace);
  }
  return colour;
}

/** In-place variant for the per-frame path, which must not allocate. */
export function setShaderColor(target: Color, css: string): void {
  try {
    target.setStyle(css, LinearSRGBColorSpace);
  } catch {
    target.setRGB(1, 1, 1, LinearSRGBColorSpace);
  }
}
