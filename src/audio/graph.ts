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

  /**
   * In the document, not detached. This is not housekeeping — Safari will not
   * route a detached media element through `createMediaElementSource`.
   *
   * The node is created without complaint, `play()` resolves, `currentTime`
   * advances and the transport reports playing, while the audio goes nowhere.
   * Nothing throws and nothing appears in the console, so the only symptom is
   * silence that looks exactly like working playback. Confirmed in Safari on
   * the deployed site: the identical graph is audible with the element in the
   * DOM and silent without it.
   *
   * Hidden, because the wheel is the transport; this element is never a
   * user-facing control.
   */
  element.hidden = true;
  document.body.append(element);
  // 'metadata', not 'auto': a stream is attached before playback so the
  // duration readout and progress arc are correct, and metadata is all that
  // needs. 'auto' fetches the entire file — megabytes, on page load and again
  // on every mood switch — for a visitor who may never press play.
  element.preload = 'metadata';

  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = fftSize;
  analyser.smoothingTimeConstant = 0.8;

  const mediaSource = context.createMediaElementSource(element);
  mediaSource.connect(analyser);
  analyser.connect(context.destination);

  const bins = new Uint8Array(analyser.frequencyBinCount);
  const previousBins = new Uint8Array(analyser.frequencyBinCount);
  let hasSampled = false;
  let flux = 0;

  /**
   * Meyda ships a `spectralFlux` extractor, but it needs a previous frame the
   * analyzer never supplies: it throws inside `onaudioprocess` on every
   * callback, which in a browser means thousands of uncaught TypeErrors a
   * minute. Flux is therefore computed here, from the same bins the ring
   * already reads — half-wave rectified spectral difference, normalised to
   * roughly 0..1.
   */
  function computeFlux(): number {
    let sum = 0;
    for (let i = 0; i < bins.length; i += 1) {
      const delta = (bins[i] ?? 0) - (previousBins[i] ?? 0);
      if (delta > 0) sum += delta;
    }
    return sum / (bins.length * 255);
  }

  let meydaFeatures: { centroid: number; loudness: number } | null = null;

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
      // Deliberately no 'spectralFlux': see computeFlux above.
      featureExtractors: ['spectralCentroid', 'loudness'],
      callback: (features: { spectralCentroid?: number; loudness?: { total?: number } }) => {
        meydaFeatures = {
          centroid: Number.isFinite(features.spectralCentroid)
            ? (features.spectralCentroid as number)
            : 0,
          loudness: Number.isFinite(features.loudness?.total)
            ? (features.loudness?.total as number)
            : 0,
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
      previousBins.set(bins);
      analyser.getByteFrequencyData(bins);
      flux = hasSampled ? computeFlux() : 0;
      hasSampled = true;
    },
    features() {
      // Null only before anything has been measured at all. Once sampling has
      // started, flux is always available even where Meyda is not, so the ring
      // still has something to respond to.
      if (!hasSampled && !meydaFeatures) return null;
      return {
        centroid: meydaFeatures?.centroid ?? 0,
        loudness: meydaFeatures?.loudness ?? 0,
        flux,
      };
    },
    async resume() {
      // Review Focus 3: Chrome's autoplay policy and iOS Safari both hand back
      // a suspended context. The 2017 build never resumed it, so the play
      // button did nothing on first press.
      //
      // Anything that is not already running, rather than 'suspended' alone.
      // Safari has a third state, 'interrupted', that no other engine
      // implements — entered when the tab is backgrounded, a call arrives, or
      // another app takes audio focus. Guarding on 'suspended' left it
      // interrupted forever, and the failure mode is the worst kind: because
      // createMediaElementSource has already captured the element's output,
      // play() still resolves and currentTime still advances, so the UI
      // reports playing while nothing reaches the speakers.
      if (context.state !== 'running') await context.resume();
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
      // Paired with the append above. Without this, every remount leaves a
      // hidden <audio> in the document still holding a stream.
      element.remove();
      mediaSource.disconnect();
      analyser.disconnect();
      if (context.state !== 'closed') await context.close();
    },
  };
}
