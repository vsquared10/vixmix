import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createAudioGraph } from './graph';
import { audiusSource } from './source';
import type { AudioSource } from './source';

/**
 * jsdom implements no Web Audio at all, so the graph is exercised against a
 * fake that records the wiring. The assertions are about the shape of the
 * graph the production code builds — which node connects to which — because
 * that wiring is exactly what goes wrong silently: a MediaElementSource that
 * never reaches the analyser produces no error, just a dead visualizer.
 */
class FakeNode {
  connected: FakeNode[] = [];
  disconnectCalls = 0;
  connect(target: FakeNode) {
    this.connected.push(target);
    return target;
  }
  disconnect() {
    this.disconnectCalls += 1;
  }
}

class FakeAnalyser extends FakeNode {
  fftSize = 2048;
  smoothingTimeConstant = 0.8;
  /** Lets a test produce a different spectrum on the next sample. */
  level = 1;
  get frequencyBinCount() {
    return this.fftSize / 2;
  }
  getByteFrequencyData(target: Uint8Array) {
    for (let i = 0; i < target.length; i += 1) target[i] = Math.min(255, (i % 256) * this.level);
  }
}

class FakeAudioContext {
  state: AudioContextState = 'suspended';
  destination = new FakeNode();
  analyser = new FakeAnalyser();
  mediaSource = new FakeNode();
  resumeCalls = 0;
  closeCalls = 0;
  sampleRate = 48_000;
  createAnalyser() {
    return this.analyser;
  }
  createMediaElementSource() {
    return this.mediaSource;
  }
  async resume() {
    this.resumeCalls += 1;
    this.state = 'running';
  }
  async close() {
    this.closeCalls += 1;
    this.state = 'closed';
  }
}

let created: FakeAudioContext[] = [];

beforeEach(() => {
  created = [];
  vi.stubGlobal(
    'AudioContext',
    class {
      constructor() {
        const ctx = new FakeAudioContext();
        created.push(ctx);
        return ctx as unknown as AudioContext;
      }
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const lastContext = () => created[created.length - 1]!;

test('the audio element has crossorigin="anonymous"', () => {
  // Global Constraint: without this, createMediaElementSource yields an
  // analyser of zeros and the visualizer is silently dead.
  const graph = createAudioGraph();
  expect(graph.element.getAttribute('crossorigin')).toBe('anonymous');
});

test('the element loads metadata, not the whole track, before anyone presses play', () => {
  // A stream is attached on load so the duration readout and progress arc are
  // right before the first press of play. With preload="auto" the browser
  // fetches the ENTIRE file to achieve that — the evidence record's own
  // sample track is 6.9 MB — and again on every mood switch. On the
  // mobile-first target that is megabytes of cellular data before any
  // interaction, for the sake of a few KB of metadata.
  const graph = createAudioGraph();
  expect(graph.element.preload).toBe('metadata');
});

test('connects element source -> analyser -> destination', () => {
  const graph = createAudioGraph();
  const ctx = lastContext();

  expect(ctx.mediaSource.connected).toContain(ctx.analyser);
  expect(ctx.analyser.connected).toContain(ctx.destination);
  expect(graph.context).toBe(ctx as unknown as AudioContext);
});

test('sample() fills bins to analyser.frequencyBinCount', () => {
  const graph = createAudioGraph(1024);

  expect(lastContext().analyser.fftSize).toBe(1024);
  expect(graph.bins).toHaveLength(512);
  expect(graph.bins.every((b) => b === 0)).toBe(true);

  graph.sample();

  expect(graph.bins.some((b) => b !== 0)).toBe(true);
});

test('sample() reuses the same buffer rather than allocating per frame', () => {
  const graph = createAudioGraph();
  const before = graph.bins;
  graph.sample();
  expect(graph.bins).toBe(before);
});

test('the audio element is attached to the document', async () => {
  // Safari will not route a DETACHED media element through
  // createMediaElementSource. The node is created, play() resolves,
  // currentTime advances and the transport reports playing — and the audio
  // goes nowhere. Confirmed in Safari on the deployed site: the identical
  // graph is audible with the element in the DOM and silent without it.
  //
  // It is hidden, so this costs nothing visually, and the <audio> element
  // this app uses is never a user-facing control — the wheel is.
  const graph = createAudioGraph();
  expect(document.body.contains(graph.element)).toBe(true);
  expect(graph.element.hidden).toBe(true);
});

test('dispose() removes the audio element from the document', async () => {
  // Otherwise every mood switch or remount leaks a hidden <audio> that still
  // holds a stream.
  const graph = createAudioGraph();
  expect(document.body.contains(graph.element)).toBe(true);

  await graph.dispose();

  expect(document.body.contains(graph.element)).toBe(false);
});

test('resume() resumes a suspended context', async () => {
  // Review Focus 3: iOS Safari and Chrome's autoplay policy start the context
  // suspended; the 2017 code never resumed it, so play looked dead.
  const graph = createAudioGraph();
  const ctx = lastContext();
  expect(ctx.state).toBe('suspended');

  await graph.resume();

  expect(ctx.resumeCalls).toBe(1);
  expect(ctx.state).toBe('running');
});

test("resume() also resumes Safari's 'interrupted' state", async () => {
  // Safari implements a third state no other engine has. A context enters it
  // when the tab is backgrounded, a call arrives, or another app takes audio
  // focus. Guarding on 'suspended' alone leaves it interrupted forever, and
  // the failure is silent in the worst way: element.play() still resolves,
  // currentTime still advances and the UI reports playing, but the element's
  // output has been captured by a context that is not running, so nothing
  // reaches the speakers.
  const graph = createAudioGraph();
  const ctx = lastContext();
  ctx.state = 'interrupted' as AudioContextState;

  await graph.resume();

  expect(ctx.resumeCalls).toBe(1);
  expect(ctx.state).toBe('running');
});

test('resume() is a no-op on an already running context', async () => {
  const graph = createAudioGraph();
  const ctx = lastContext();
  await graph.resume();
  await graph.resume();
  expect(ctx.resumeCalls).toBe(1);
});

test('features() returns null before anything has been sampled', () => {
  const graph = createAudioGraph();
  expect(graph.features()).toBeNull();
});

test('features() reports spectral flux computed from successive samples', () => {
  // Meyda's own spectralFlux extractor needs a previous frame the analyzer
  // never supplies, and throws inside onaudioprocess on every single callback
  // — thousands of uncaught TypeErrors per minute in a real browser. Flux is
  // computed here instead, from the same bins the ring already reads.
  const graph = createAudioGraph(1024);

  graph.sample();
  const first = graph.features();
  expect(first).not.toBeNull();
  // The fake analyser writes the same ramp every call, so a second identical
  // frame means no spectral change at all.
  graph.sample();
  expect(graph.features()!.flux).toBe(0);
});

test('flux rises when the spectrum changes between frames', () => {
  const graph = createAudioGraph(1024);
  graph.sample();
  graph.sample();
  expect(graph.features()!.flux).toBe(0);

  // A louder frame than the last one is exactly what flux measures.
  lastContext().analyser.level = 3;
  graph.sample();

  expect(graph.features()!.flux).toBeGreaterThan(0);
});

test('dispose() closes the context and disconnects the nodes', async () => {
  const graph = createAudioGraph();
  const ctx = lastContext();

  await graph.dispose();

  expect(ctx.closeCalls).toBe(1);
  expect(ctx.mediaSource.disconnectCalls).toBeGreaterThan(0);
  expect(ctx.analyser.disconnectCalls).toBeGreaterThan(0);
});

test('dispose() is idempotent', async () => {
  const graph = createAudioGraph();
  await graph.dispose();
  await graph.dispose();
  expect(lastContext().closeCalls).toBe(1);
});

// ---- the seam, spec §7.2 ----

test('audiusSource.resolve delegates to the Audius client', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve(
        new Response(JSON.stringify({ data: ['https://api.audius.co'] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      ),
    ),
  );

  await expect(audiusSource.resolve('J5NMd')).resolves.toBe(
    'https://api.audius.co/v1/tracks/J5NMd/stream?app_name=vixmix',
  );
});

test('AudioSource is satisfiable without Audius, so a second source is an addition', () => {
  // The seam is only real if something that is not Audius can implement it and
  // be used identically. Spec §7.2 names this as what makes a future
  // SoundCloud shelf a non-event rather than a rewrite.
  const fileSource: AudioSource = {
    resolve: (trackId) => Promise.resolve(`blob:local/${trackId}`),
  };

  expect(fileSource.resolve).toBeTypeOf('function');
  return expect(fileSource.resolve('abc')).resolves.toBe('blob:local/abc');
});
