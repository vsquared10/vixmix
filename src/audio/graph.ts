import Meyda from 'meyda';

export type SpectralFeatures = {
  /** Brightness: where the spectral energy sits. Drives palette. */
  centroid: number;
  /** Rate of spectral change. Drives motion. */
  flux: number;
  /** Perceptual loudness total. */
  loudness: number;
};

export type AudioGraph = {
  element: HTMLAudioElement;
  context: AudioContext;
  /** Reused buffer; `sample()` refills it in place, never reallocates. */
  bins: Uint8Array;
  sample(): void;
  features(): SpectralFeatures | null;
  resume(): Promise<void>;
  dispose(): Promise<void>;
};

const DEFAULT_FFT_SIZE = 1024;
const MEYDA_BUFFER_SIZE = 512;

/**
 * One context, one element, one analyser — the spine of the whole app
 * (spec §7.2). Every visual reads this analyser; nothing else creates one.
 *
 * `crossorigin="anonymous"` is not optional. Without it the browser gives
 * `createMediaElementSource` a muted, tainted stream and the analyser reports
 * all zeros: no exception, no warning, just a flat ring. That silent failure
 * is why the attribute is set here rather than in markup where it could be
 * dropped.
 */
export function createAudioGraph(fftSize: number = DEFAULT_FFT_SIZE): AudioGraph {
  const element = new Audio();
  element.setAttribute('crossorigin', 'anonymous');
  element.preload = 'auto';

  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = fftSize;
  analyser.smoothingTimeConstant = 0.8;

  const mediaSource = context.createMediaElementSource(element);
  mediaSource.connect(analyser);
  analyser.connect(context.destination);

  const bins = new Uint8Array(analyser.frequencyBinCount);

  let latest: SpectralFeatures | null = null;

  /**
   * Meyda needs a real Web Audio implementation. It is absent under jsdom and
   * can fail on older Safari, and it is strictly an enhancement — it drives
   * the character of the visuals, never whether audio plays. So its absence
   * leaves `features()` returning null and the ring falls back to raw FFT.
   */
  let meyda: { start(): void; stop(): void } | null = null;
  try {
    meyda = Meyda.createMeydaAnalyzer({
      audioContext: context,
      source: mediaSource,
      bufferSize: MEYDA_BUFFER_SIZE,
      featureExtractors: ['spectralCentroid', 'spectralFlux', 'loudness'],
      callback: (features: {
        spectralCentroid?: number;
        spectralFlux?: number;
        loudness?: { total?: number };
      }) => {
        latest = {
          centroid: Number.isFinite(features.spectralCentroid) ? (features.spectralCentroid as number) : 0,
          flux: Number.isFinite(features.spectralFlux) ? (features.spectralFlux as number) : 0,
          loudness: Number.isFinite(features.loudness?.total) ? (features.loudness?.total as number) : 0,
        };
      },
    }) as unknown as { start(): void; stop(): void };
    meyda.start();
  } catch {
    meyda = null;
  }

  let disposed = false;

  return {
    element,
    context,
    bins,
    sample() {
      analyser.getByteFrequencyData(bins);
    },
    features() {
      return latest;
    },
    async resume() {
      // Review Focus 3: Chrome's autoplay policy and iOS Safari both hand back
      // a suspended context. The 2017 build never resumed it, so the play
      // button did nothing on first press.
      if (context.state === 'suspended') await context.resume();
    },
    async dispose() {
      if (disposed) return;
      disposed = true;
      try {
        meyda?.stop();
      } catch {
        /* a stopped analyzer is the desired state either way */
      }
      element.pause();
      element.removeAttribute('src');
      mediaSource.disconnect();
      analyser.disconnect();
      if (context.state !== 'closed') await context.close();
    },
  };
}
