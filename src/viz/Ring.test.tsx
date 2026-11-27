import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { AudioGraph } from '../audio/graph';
import { createFftTexture, updateFftTexture } from './fftTexture';
import { Ring } from './Ring';
import { RingFallback } from './RingFallback';
import type { Visualizer } from './types';

function makeGraph(fill: (i: number) => number = (i) => i % 256, length = 512): AudioGraph {
  const bins = new Uint8Array(length);
  return {
    element: new Audio(),
    context: { state: 'running' } as AudioContext,
    bins,
    sample: () => {
      for (let i = 0; i < bins.length; i += 1) bins[i] = fill(i);
    },
    features: () => null,
    resume: async () => undefined,
    dispose: async () => undefined,
  };
}

function stubMatchMedia(reducedMotion: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('prefers-reduced-motion') ? reducedMotion : false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }));
}

beforeEach(() => stubMatchMedia(false));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// ---- fftTexture ----

test('createFftTexture dimensions match bins.length', () => {
  const tex = createFftTexture(new Uint8Array(512));
  expect(tex.image.width).toBe(512);
  expect(tex.image.height).toBe(1);
});

test('createFftTexture uses nearest filtering so bars stay hard-edged', () => {
  const tex = createFftTexture(new Uint8Array(8));
  expect(tex.minFilter).toBe(tex.magFilter);
  // Interpolating between bins would smear 400 discrete bars into a blur.
  expect(tex.magFilter).toBe(1003 /* NearestFilter */);
});

test('updateFftTexture copies bin values and flags the texture for upload', () => {
  const tex = createFftTexture(new Uint8Array(4));
  // `needsUpdate` is write-only in three.js: the setter bumps `version`, which
  // is what the renderer actually reads to decide to re-upload. Asserting on
  // the property itself would assert on undefined.
  const versionBefore = tex.version;

  updateFftTexture(tex, new Uint8Array([9, 8, 7, 6]));

  expect(Array.from(tex.image.data as Uint8Array)).toEqual([9, 8, 7, 6]);
  expect(tex.version).toBeGreaterThan(versionBefore);
});

test('updateFftTexture reuses the existing buffer rather than reallocating', () => {
  const tex = createFftTexture(new Uint8Array(4));
  const buffer = tex.image.data;
  updateFftTexture(tex, new Uint8Array([1, 2, 3, 4]));
  expect(tex.image.data).toBe(buffer);
});

test('updateFftTexture ignores a mismatched bin count rather than corrupting the texture', () => {
  const tex = createFftTexture(new Uint8Array(4));
  const versionBefore = tex.version;

  updateFftTexture(tex, new Uint8Array([1, 2]));

  expect((tex.image.data as Uint8Array).length).toBe(4);
  // A half-written texture is worse than a stale one, so nothing is uploaded.
  expect(tex.version).toBe(versionBefore);
});

// ---- the Visualizer contract, spec §9 ----

test('Ring and RingFallback are interchangeable as Visualizer', () => {
  // The contract is only real if a second renderer can be dropped in where
  // the first was. Asserting the array's length would prove nothing — it is a
  // two-element literal — so each is actually rendered through the same type.
  const renderers: Visualizer[] = [Ring, RingFallback];

  for (const Renderer of renderers) {
    const { container, unmount } = render(
      <Renderer graph={makeGraph()} color="rgb(69,207,130)" />,
    );
    expect(container.firstChild).not.toBeNull();
    unmount();
  }
});

// ---- rendering and the fallbacks, spec §8 ----

test('an absent WebGL context renders the fallback ring, not an empty area', () => {
  // jsdom provides no WebGL, which is exactly the condition being tested.
  render(<Ring graph={makeGraph()} color="rgb(69,207,130)" />);
  expect(screen.getByTestId('ring-fallback')).toBeInTheDocument();
});

test('prefers-reduced-motion renders a static ring and starts no animation loop', () => {
  stubMatchMedia(true);
  const raf = vi.spyOn(window, 'requestAnimationFrame');

  render(<Ring graph={makeGraph()} color="rgb(112,181,204)" />);

  expect(screen.getByTestId('ring-fallback')).toBeInTheDocument();
  expect(raf).not.toHaveBeenCalled();
});

test('the fallback ring carries the active mood colour', () => {
  render(<Ring graph={makeGraph()} color="rgb(255,157,157)" />);
  expect(screen.getByTestId('ring-fallback')).toHaveAttribute('data-color', 'rgb(255,157,157)');
});

test('a silent analyser renders without throwing', () => {
  // Silence and paused audio both present as all zeros.
  //
  // Scope, honestly: with no WebGL in jsdom this exercises the FALLBACK path,
  // not the shader. Nothing in this suite can execute GLSL — which is how the
  // colour-space defect reached HEAD. The shader's own output is covered by
  // shaderColor.test.ts for the uniform, and by looking at it in a browser
  // for the geometry.
  expect(() => render(<Ring graph={makeGraph(() => 0)} color="rgb(67,102,122)" />)).not.toThrow();
});

test('the fallback is decorative to assistive technology', () => {
  // It conveys no information the transport and track metadata do not.
  render(<RingFallback graph={makeGraph()} color="rgb(159,143,207)" />);
  expect(screen.getByTestId('ring-fallback')).toHaveAttribute('aria-hidden', 'true');
});
