import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import type { Track } from '../audius/types';
import type { AudioGraph } from './graph';
import type { AudioSource } from './source';
import { useAudioEngine } from './useAudioEngine';

function makeTrack(id: string): Track {
  return {
    id,
    title: `Title ${id}`,
    artist: `Artist ${id}`,
    artworkUrl: null,
    permalink: `https://audius.co/x/${id}`,
    durationSec: 100,
  };
}

const TRACKS = ['a', 'b', 'c', 'd'].map(makeTrack);

function makeGraph() {
  const element = new Audio();
  let state: AudioContextState = 'suspended';
  const resumes: number[] = [];
  const graph: AudioGraph = {
    element,
    context: {
      get state() {
        return state;
      },
    } as unknown as AudioContext,
    bins: new Uint8Array(8),
    sample: () => undefined,
    features: () => null,
    resume: async () => {
      resumes.push(1);
      state = 'running';
    },
    dispose: async () => undefined,
  };
  return { graph, element, resumes, contextState: () => state };
}

function fakeSource(): AudioSource & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    resolve: async (trackId: string) => {
      calls.push(trackId);
      return `https://stream.test/${trackId}`;
    },
  };
}

function setCurrentTime(element: HTMLAudioElement, value: number) {
  Object.defineProperty(element, 'currentTime', { configurable: true, value });
}
function setDuration(element: HTMLAudioElement, value: number) {
  Object.defineProperty(element, 'duration', { configurable: true, value });
}

test('selects a first track so the UI has something to show, without playing', async () => {
  const { graph } = makeGraph();
  const { result } = renderHook(() => useAudioEngine(graph, TRACKS, fakeSource()));

  await waitFor(() => expect(result.current.track).not.toBeNull());
  expect(result.current.isPlaying).toBe(false);
});

test('toggle() resumes a suspended context before playing', async () => {
  // Review Focus 3: the 2017 build never resumed the context, so the first
  // press of play did nothing on Chrome and iOS Safari.
  const { graph, element, resumes, contextState } = makeGraph();
  const play = vi.spyOn(element, 'play');
  const { result } = renderHook(() => useAudioEngine(graph, TRACKS, fakeSource()));
  await waitFor(() => expect(result.current.track).not.toBeNull());

  expect(contextState()).toBe('suspended');
  await act(async () => result.current.toggle());

  expect(resumes).toHaveLength(1);
  expect(play).toHaveBeenCalled();
  expect(result.current.isPlaying).toBe(true);
});

test('toggle() pauses when already playing', async () => {
  const { graph, element } = makeGraph();
  const pause = vi.spyOn(element, 'pause');
  const { result } = renderHook(() => useAudioEngine(graph, TRACKS, fakeSource()));
  await waitFor(() => expect(result.current.track).not.toBeNull());

  await act(async () => result.current.toggle());
  await act(async () => result.current.toggle());

  expect(pause).toHaveBeenCalled();
  expect(result.current.isPlaying).toBe(false);
});

test('the engine resolves stream URLs through the injected AudioSource', async () => {
  // Ruling PF3: if the engine called the Audius client directly, the §7.2 seam
  // would be decorative and a second source unreachable.
  const { graph, element } = makeGraph();
  const source = fakeSource();
  const { result } = renderHook(() => useAudioEngine(graph, TRACKS, source));

  await waitFor(() => expect(result.current.track).not.toBeNull());
  await act(async () => result.current.toggle());

  expect(source.calls.length).toBeGreaterThan(0);
  expect(element.src).toBe(`https://stream.test/${result.current.track!.id}`);
});

test('skip() advances to a different track', async () => {
  const { graph } = makeGraph();
  const { result } = renderHook(() => useAudioEngine(graph, TRACKS, fakeSource()));
  await waitFor(() => expect(result.current.track).not.toBeNull());
  const first = result.current.track!.id;

  await act(async () => result.current.skip());

  await waitFor(() => expect(result.current.track!.id).not.toBe(first));
});

test('back() returns to the previously played track', async () => {
  const { graph } = makeGraph();
  const { result } = renderHook(() => useAudioEngine(graph, TRACKS, fakeSource()));
  await waitFor(() => expect(result.current.track).not.toBeNull());
  const first = result.current.track!.id;

  await act(async () => result.current.skip());
  await waitFor(() => expect(result.current.track!.id).not.toBe(first));
  await act(async () => result.current.back());

  await waitFor(() => expect(result.current.track!.id).toBe(first));
});

test('the track ending advances automatically', async () => {
  const { graph, element } = makeGraph();
  const { result } = renderHook(() => useAudioEngine(graph, TRACKS, fakeSource()));
  await waitFor(() => expect(result.current.track).not.toBeNull());
  const first = result.current.track!.id;

  await act(async () => {
    element.dispatchEvent(new Event('ended'));
  });

  await waitFor(() => expect(result.current.track!.id).not.toBe(first));
});

test('timeupdate reports progress and a NaN duration never escapes', async () => {
  // Review Focus 5
  const { graph, element } = makeGraph();
  const { result } = renderHook(() => useAudioEngine(graph, TRACKS, fakeSource()));
  await waitFor(() => expect(result.current.track).not.toBeNull());

  setCurrentTime(element, 12.6);
  setDuration(element, Number.NaN);
  await act(async () => {
    element.dispatchEvent(new Event('timeupdate'));
  });

  expect(result.current.progress).toBeCloseTo(12.6);
  expect(Number.isNaN(result.current.duration)).toBe(false);
});

test('a failing track advances rather than locking the transport', async () => {
  // Review Focus 4 states the expectation as "transport stays responsive and
  // ADVANCES rather than locking". The earlier implementation only surfaced a
  // message and stopped, which left Play re-attempting the same dead URL.
  const { graph, element } = makeGraph();
  const { result } = renderHook(() => useAudioEngine(graph, TRACKS, fakeSource()));
  await waitFor(() => expect(result.current.track).not.toBeNull());
  const broken = result.current.track!.id;

  await act(async () => {
    element.dispatchEvent(new Event('error'));
  });

  await waitFor(() => expect(result.current.track!.id).not.toBe(broken));
  expect(result.current.isPlaying).toBe(false);
});

test('a failing track reports what happened', async () => {
  const { graph, element } = makeGraph();
  const { result } = renderHook(() => useAudioEngine(graph, TRACKS, fakeSource()));
  await waitFor(() => expect(result.current.track).not.toBeNull());

  await act(async () => {
    element.dispatchEvent(new Event('error'));
  });

  await waitFor(() => expect(result.current.error).toMatch(/would not load/i));
});

test('repeated failures stop rather than racing through the whole playlist', async () => {
  // An Audius outage would otherwise burn through every track at network
  // speed, which is worse than stopping.
  const { graph, element } = makeGraph();
  const { result } = renderHook(() => useAudioEngine(graph, TRACKS, fakeSource()));
  await waitFor(() => expect(result.current.track).not.toBeNull());

  for (let i = 0; i < 3; i += 1) {
    await act(async () => {
      element.dispatchEvent(new Event('error'));
    });
  }

  await waitFor(() => expect(result.current.error).toMatch(/several tracks in a row/i));
  const settled = result.current.track!.id;

  await act(async () => {
    element.dispatchEvent(new Event('error'));
  });
  expect(result.current.track!.id).toBe(settled);
});

test('the failure message clears once a track actually starts playing', async () => {
  const { graph, element } = makeGraph();
  const { result } = renderHook(() => useAudioEngine(graph, TRACKS, fakeSource()));
  await waitFor(() => expect(result.current.track).not.toBeNull());

  await act(async () => {
    element.dispatchEvent(new Event('error'));
  });
  await waitFor(() => expect(result.current.error).toBeTruthy());

  await act(async () => {
    element.dispatchEvent(new Event('playing'));
  });

  expect(result.current.error).toBeNull();
});

test('a track that plays successfully clears the failure count', async () => {
  const { graph, element } = makeGraph();
  const { result } = renderHook(() => useAudioEngine(graph, TRACKS, fakeSource()));
  await waitFor(() => expect(result.current.track).not.toBeNull());

  await act(async () => {
    element.dispatchEvent(new Event('error'));
    element.dispatchEvent(new Event('error'));
  });
  await act(async () => {
    element.dispatchEvent(new Event('playing'));
  });
  // Two more failures must not trip the guard, because the counter reset.
  await act(async () => {
    element.dispatchEvent(new Event('error'));
    element.dispatchEvent(new Event('error'));
  });

  expect(result.current.error ?? '').not.toMatch(/several tracks in a row/i);
});

test('tracks=[] leaves track null and toggle() a no-op', async () => {
  // Review Focus 1: the spec ships placeholder playlist IDs, so an empty mood
  // is the guaranteed first run.
  const { graph, element } = makeGraph();
  const play = vi.spyOn(element, 'play');
  const source = fakeSource();
  const { result } = renderHook(() => useAudioEngine(graph, [], source));

  await act(async () => result.current.toggle());

  expect(result.current.track).toBeNull();
  expect(result.current.isPlaying).toBe(false);
  expect(play).not.toHaveBeenCalled();
  expect(source.calls).toHaveLength(0);
});

test('swapping between two single-track lists still switches track', async () => {
  // Deterministic reproduction of the index-collision bug. `pickNext` always
  // returns 0 for a one-item list, so the new index equals the old one,
  // `setIndex` is a no-op, and every other reset in the same effect is also a
  // no-op (isPlaying already false, progress 0, duration 0, error null).
  // React then does not re-render, the load effect never re-runs, and the
  // hook keeps serving the OLD list's track with no stream attached.
  const { graph } = makeGraph();
  const { result, rerender } = renderHook(
    ({ tracks }) => useAudioEngine(graph, tracks, fakeSource()),
    {
      initialProps: { tracks: [makeTrack('first')] },
    },
  );
  await waitFor(() => expect(result.current.track?.id).toBe('first'));

  rerender({ tracks: [makeTrack('second')] });

  await waitFor(() => expect(result.current.track?.id).toBe('second'));
});

test('a track list swap always attaches a stream for the new track', async () => {
  const { graph, element } = makeGraph();
  const source = fakeSource();
  const { rerender } = renderHook(({ tracks }) => useAudioEngine(graph, tracks, source), {
    initialProps: { tracks: [makeTrack('first')] },
  });
  await waitFor(() => expect(element.src).toContain('first'));

  rerender({ tracks: [makeTrack('second')] });

  await waitFor(() => expect(element.src).toContain('second'));
  expect(source.calls).toContain('second');
});

test('swapping the track list resets to the new list', async () => {
  const { graph } = makeGraph();
  const { result, rerender } = renderHook(
    ({ tracks }) => useAudioEngine(graph, tracks, fakeSource()),
    {
      initialProps: { tracks: TRACKS },
    },
  );
  await waitFor(() => expect(result.current.track).not.toBeNull());

  const replacement = [makeTrack('z')];
  rerender({ tracks: replacement });

  await waitFor(() => expect(result.current.track!.id).toBe('z'));
});

test('seek() moves playback to the requested second', () => {
  const { graph, element } = makeGraph();
  setDuration(element, 200);
  const { result } = renderHook(() => useAudioEngine(graph, TRACKS, fakeSource()));

  act(() => result.current.seek(75));

  expect(element.currentTime).toBeCloseTo(75);
  // Reported immediately rather than waiting for the next timeupdate, so the
  // arc does not snap back under the tap.
  expect(result.current.progress).toBeCloseTo(75);
});

test('seek() clamps to the track rather than passing a bad currentTime on', () => {
  const { graph, element } = makeGraph();
  setDuration(element, 200);
  const { result } = renderHook(() => useAudioEngine(graph, TRACKS, fakeSource()));

  act(() => result.current.seek(-30));
  expect(result.current.progress).toBeCloseTo(0);

  act(() => result.current.seek(5000));
  expect(result.current.progress).toBeCloseTo(200);
});

test('seek() is a no-op before the duration is known', () => {
  // `currentTime` is not settable until metadata has loaded; an <audio>
  // element reports NaN duration until then (Review Focus 5).
  const { graph, element } = makeGraph();
  setDuration(element, Number.NaN);
  const { result } = renderHook(() => useAudioEngine(graph, TRACKS, fakeSource()));

  act(() => result.current.seek(40));

  expect(result.current.progress).toBeCloseTo(0);
  expect(element.currentTime).toBeCloseTo(0);
});

test('seek() ignores a value that is not a number', () => {
  const { graph, element } = makeGraph();
  setDuration(element, 200);
  const { result } = renderHook(() => useAudioEngine(graph, TRACKS, fakeSource()));

  act(() => result.current.seek(Number.NaN));

  expect(Number.isNaN(result.current.progress)).toBe(false);
  expect(Number.isNaN(element.currentTime)).toBe(false);
});

// ---- shuffled playback order ----

/** Advances until `wanted` distinct tracks have been seen, collecting the
 *  order they played in. Returns the sequence, including repeats. */
async function playSequence(
  result: { current: { track: { id: string } | null; skip(): void } },
  steps: number,
): Promise<string[]> {
  const seen: string[] = [result.current.track!.id];
  for (let i = 0; i < steps; i += 1) {
    const before = result.current.track!.id;
    await act(async () => result.current.skip());
    await waitFor(() => expect(result.current.track!.id).not.toBe(before));
    seen.push(result.current.track!.id);
  }
  return seen;
}

test('every track plays once before any track plays twice', async () => {
  // This is what makes it a shuffle rather than a sampler. The old pickNext
  // only guaranteed the NEXT track differed, so 'a','c','a','c','b' was a
  // legal sequence and a track could go unheard for a long stretch.
  const { graph } = makeGraph();
  const { result } = renderHook(() => useAudioEngine(graph, TRACKS, fakeSource()));
  await waitFor(() => expect(result.current.track).not.toBeNull());

  const firstPass = (await playSequence(result, TRACKS.length - 1)).slice(0, TRACKS.length);

  expect(new Set(firstPass).size).toBe(TRACKS.length);
});

test('reaching the end of the list starts a fresh pass rather than stopping', async () => {
  const { graph } = makeGraph();
  const { result } = renderHook(() => useAudioEngine(graph, TRACKS, fakeSource()));
  await waitFor(() => expect(result.current.track).not.toBeNull());

  // One full pass, then one more advance crosses the seam.
  const sequence = await playSequence(result, TRACKS.length);

  expect(sequence).toHaveLength(TRACKS.length + 1);
  expect(result.current.track).not.toBeNull();
});

test('crossing the seam never replays the track that just finished', async () => {
  // The one repeat a listener actually notices. Two tracks, so a naive
  // reshuffle collides about half the time; several passes make the swap path
  // overwhelmingly likely to be exercised, and the assertion holds for every
  // possible shuffle either way.
  const { graph } = makeGraph();
  const pair = [makeTrack('x'), makeTrack('y')];
  const { result } = renderHook(() => useAudioEngine(graph, pair, fakeSource()));
  await waitFor(() => expect(result.current.track).not.toBeNull());

  for (let i = 0; i < 12; i += 1) {
    const before = result.current.track!.id;
    await act(async () => result.current.skip());
    await waitFor(() => expect(result.current.track!.id).not.toBe(before));
  }
});

test('a one-track list restarts that track instead of stalling', async () => {
  // No alternative exists, so the repeat is unavoidable. What must not happen
  // is a hang or a null track.
  const { graph } = makeGraph();
  const { result } = renderHook(() => useAudioEngine(graph, [makeTrack('solo')], fakeSource()));
  await waitFor(() => expect(result.current.track?.id).toBe('solo'));

  await act(async () => result.current.skip());

  expect(result.current.track?.id).toBe('solo');
});

test('the track ending advances through the shuffled queue', async () => {
  const { graph, element } = makeGraph();
  const { result } = renderHook(() => useAudioEngine(graph, TRACKS, fakeSource()));
  await waitFor(() => expect(result.current.track).not.toBeNull());
  const first = result.current.track!.id;

  await act(async () => {
    element.dispatchEvent(new Event('ended'));
  });

  await waitFor(() => expect(result.current.track!.id).not.toBe(first));
});
