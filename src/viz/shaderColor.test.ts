import { expect, test } from 'vitest';
import { MOODS } from '../config/moods';
import { toShaderColor } from './shaderColor';

/**
 * three enables colour management by default, so `new Color('rgb(69,207,130)')`
 * stores the LINEAR-sRGB equivalent, (0.0595, 0.6240, 0.2232). A user-authored
 * ShaderMaterial gets none of three's output conversion — nothing injects
 * `colorspace_fragment` into our fragment shader — so that linear value is
 * written straight to an sRGB framebuffer and the ring paints
 * rgb(12,127,46) instead of rgb(69,207,130). Every mood, every frame.
 */
test('the shader colour carries the authored sRGB bytes, not their linear form', () => {
  const colour = toShaderColor('rgb(69,207,130)');

  expect(colour.r * 255).toBeCloseTo(69, 1);
  expect(colour.g * 255).toBeCloseTo(207, 1);
  expect(colour.b * 255).toBeCloseTo(130, 1);
});

test('every mood reaches the shader as the exact value the spec pins', () => {
  for (const [name, mood] of Object.entries(MOODS)) {
    const [r, g, b] = mood.color.match(/\d+/g)!.map(Number) as [number, number, number];
    const colour = toShaderColor(mood.color);

    expect(colour.r * 255, `${name} red`).toBeCloseTo(r, 1);
    expect(colour.g * 255, `${name} green`).toBeCloseTo(g, 1);
    expect(colour.b * 255, `${name} blue`).toBeCloseTo(b, 1);
  }
});

test('an unparseable colour falls back instead of throwing mid-frame', () => {
  expect(() => toShaderColor('not-a-colour')).not.toThrow();
});
