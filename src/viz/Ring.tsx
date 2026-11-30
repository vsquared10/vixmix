import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Vector2 } from 'three';
import { createFftTexture, updateFftTexture } from './fftTexture';
import { layoutResolution } from './resolution';
import { setShaderColor, toShaderColor } from './shaderColor';
import fragmentShader from './ring.frag?raw';
import vertexShader from './ring.vert?raw';
import { RingFallback } from './RingFallback';
import type { Visualizer, VisualizerProps } from './types';

/** The 2017 geometry, kept exactly (spec §3 forbids redesign). */
const RING = { radius: 198, bars: 400, barWidth: 2, barScale: 0.7, alpha: 0.8 } as const;

/** Meyda reports the centroid as a bin index; this is the half-spectrum it spans. */
const CENTROID_BINS = 256;
const FLUX_CEILING = 2;
/** Low-pass on the feature values so the palette drifts instead of flickering. */
const SMOOTHING = 0.9;

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  } catch {
    return false;
  }
}

const clamp01 = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

function RingMesh({ graph, color }: VisualizerProps) {
  const { size, gl } = useThree();
  const texture = useMemo(() => createFftTexture(graph.bins), [graph.bins]);
  const smoothed = useRef({ brightness: 0, motion: 0 });

  // The shader works in the layer's UNTRANSFORMED pixel space, so that the one
  // `scale(var(--wheel-scale))` on `.visualizer_layer` shrinks the ring by the
  // same factor it shrinks the wheel. See resolution.ts for why `size` alone is
  // the wrong reading. Recomputed only when R3F re-measures, which a window
  // resize always triggers, so this costs one layout read per resize.
  const resolution = useMemo(
    () => layoutResolution(gl.domElement.parentElement ?? gl.domElement, size),
    [gl, size],
  );

  const uniforms = useMemo(
    () => ({
      uResolution: { value: new Vector2(resolution.width, resolution.height) },
      uFft: { value: texture },
      uColor: { value: toShaderColor(color) },
      uRadius: { value: RING.radius },
      uBars: { value: RING.bars },
      uBinCount: { value: graph.bins.length },
      uBarWidth: { value: RING.barWidth },
      uBarScale: { value: RING.barScale },
      uAlpha: { value: RING.alpha },
      uBrightness: { value: 0 },
      uMotion: { value: 0 },
    }),
    // Rebuilt only when the texture identity changes; everything else is
    // written per frame below.
    [texture], // eslint-disable-line react-hooks/exhaustive-deps
  );

  useFrame(() => {
    graph.sample();
    updateFftTexture(texture, graph.bins);

    uniforms.uResolution.value.set(resolution.width, resolution.height);
    setShaderColor(uniforms.uColor.value, color);
    uniforms.uBinCount.value = graph.bins.length;

    // Meyda is an enhancement: when it is unavailable features() is null and
    // these terms stay at zero, which leaves exactly the 2017 geometry.
    const features = graph.features();
    const targetBrightness = features ? clamp01(features.centroid / CENTROID_BINS) : 0;
    const targetMotion = features ? clamp01(features.flux / FLUX_CEILING) : 0;

    smoothed.current.brightness =
      smoothed.current.brightness * SMOOTHING + targetBrightness * (1 - SMOOTHING);
    smoothed.current.motion = smoothed.current.motion * SMOOTHING + targetMotion * (1 - SMOOTHING);

    uniforms.uBrightness.value = smoothed.current.brightness;
    uniforms.uMotion.value = smoothed.current.motion;
  });

  return (
    <mesh frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        transparent
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  );
}

/**
 * The radial equalizer, as a GLSL shader fed by an FFT data texture.
 *
 * This replaces 400 per-frame `canvas2d` stroke calls with one texture upload
 * and one draw, and it is the first implementation of the `Visualizer`
 * contract rather than the only possible renderer (spec §9).
 *
 * It degrades to a static ring in two cases (spec §8): no WebGL, and a visitor
 * who has asked for reduced motion. Both are decided once at mount — a ring
 * that stopped animating halfway through a track would be stranger than one
 * that never started.
 */
export const Ring: Visualizer = ({ graph, color }) => {
  const canRender = useRef<boolean | null>(null);
  canRender.current ??= hasWebGL() && !prefersReducedMotion();

  if (!canRender.current) return <RingFallback graph={graph} color={color} />;

  return (
    <Canvas
      className="ring-canvas"
      aria-hidden="true"
      gl={{ alpha: true, antialias: true, premultipliedAlpha: false }}
      dpr={[1, 2]}
      // react-use-measure defaults to getBoundingClientRect, which reports this
      // layer's TRANSFORM-SCALED size. three.js then writes that size to the
      // canvas's CSS width/height, so below 520px of viewport height the canvas
      // shrank to a fraction of its 800px box while staying anchored to the
      // box's top-left — putting the ring's centre up and left of the wheel's.
      // `offsetSize` measures the layout box instead, which the transform does
      // not touch, so the canvas keeps filling the layer and stays concentric.
      resize={{ offsetSize: true }}
      orthographic
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
    >
      <RingMesh graph={graph} color={color} />
    </Canvas>
  );
};
