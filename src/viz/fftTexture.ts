import { DataTexture, NearestFilter, RedFormat, UnsignedByteType } from 'three';

/**
 * The FFT bins as a 1-D single-channel texture the shader samples by angle.
 *
 * This is what replaces 400 `canvas2d` stroke calls per frame: one texture
 * upload, one draw. Nearest filtering is required, not cosmetic — interpolating
 * between bins would smear 400 discrete bars into a gradient.
 */
export function createFftTexture(bins: Uint8Array): DataTexture {
  const texture = new DataTexture(
    new Uint8Array(bins.length),
    bins.length,
    1,
    RedFormat,
    UnsignedByteType,
  );
  texture.minFilter = NearestFilter;
  texture.magFilter = NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Copies bins into the texture's existing buffer. Called once per frame, so it
 * must not allocate; a mismatched length is ignored rather than partially
 * written, because a half-updated texture is worse than a stale one.
 */
export function updateFftTexture(texture: DataTexture, bins: Uint8Array): void {
  const target = texture.image.data as Uint8Array;
  if (target.length !== bins.length) return;
  target.set(bins);
  texture.needsUpdate = true;
}
