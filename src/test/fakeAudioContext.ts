import { vi } from 'vitest';

/**
 * jsdom implements no Web Audio. This is the smallest fake the graph needs:
 * it records nothing and does nothing, because the tests that use it are about
 * composition, not about the audio graph's wiring — that is covered directly
 * in graph.test.ts against a recording fake.
 */
class FakeNode {
  connect(target: unknown) {
    return target;
  }
  disconnect() {}
}

class FakeAnalyser extends FakeNode {
  fftSize = 1024;
  smoothingTimeConstant = 0.8;
  get frequencyBinCount() {
    return this.fftSize / 2;
  }
  getByteFrequencyData() {}
}

export function stubAudioContext() {
  vi.stubGlobal(
    'AudioContext',
    class {
      state: AudioContextState = 'running';
      sampleRate = 48_000;
      destination = new FakeNode();
      createAnalyser() {
        return new FakeAnalyser();
      }
      createMediaElementSource() {
        return new FakeNode();
      }
      async resume() {}
      async close() {}
    },
  );
}
