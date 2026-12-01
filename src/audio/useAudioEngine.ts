import { useCallback, useEffect, useRef, useState } from 'react';
import type { Track } from '../audius/types';
import { reshuffleAvoiding, shuffleOrder } from '../lib/choice';
import type { AudioGraph } from './graph';
import { audiusSource, type AudioSource } from './source';

export type AudioEngine = {
  track: Track | null;
  isPlaying: boolean;
  /** Seconds elapsed. Never NaN. */
  progress: number;
  /** Seconds total, or 0 before metadata loads. Never NaN (Review Focus 5). */
  duration: number;
  error: string | null;
  toggle(): void;
  skip(): void;
  back(): void;
  /** Jump to a position in seconds. Clamped; a no-op before metadata loads. */
  seek(seconds: number): void;
};

/**
 * The current list, its shuffled order, and the position in that order.
 *
 * `order` is a permutation of `list` indices — the queue for this pass. The
 * engine walks it to the end and then reshuffles, which is what makes playback
 * a shuffle rather than a sampler: every track is heard once per pass.
 *
 * These are one value rather than separate pieces of state on purpose. Held
 * apart, swapping to a different list whose chosen index happened to equal the
 * current one made `setIndex` a no-op; every other reset in the same effect
 * was also a no-op, so React did not re-render, the load effect never re-ran,
 * and the hook went on serving the OLD list's track with no stream attached.
 * A fresh object on every transition makes that impossible to express.
 */
type Selection = { list: Track[]; order: number[]; position: number; generation: number };

/** How many consecutive dead tracks to skip past before giving up. */
const MAX_CONSECUTIVE_FAILURES = 3;

const finite = (n: number): number => (Number.isFinite(n) && n >= 0 ? n : 0);

export function useAudioEngine(
  graph: AudioGraph,
  tracks: Track[],
  source: AudioSource = audiusSource,
): AudioEngine {
  const { element } = graph;

  const [selection, setSelection] = useState<Selection | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const sourceRef = useRef(source);
  sourceRef.current = source;

  const loadTokenRef = useRef(0);
  const wantsPlaybackRef = useRef(false);
  const generationRef = useRef(0);
  const consecutiveFailuresRef = useRef(0);

  const currentIndex = selection?.order[selection.position];
  const track =
    selection && currentIndex !== undefined ? (selection.list[currentIndex] ?? null) : null;

  /**
   * Identity of the list's CONTENT, not of the array object.
   *
   * Keyed on the array itself, a caller that rebuilds it every render — easy
   * to write, and exactly what `useAudioEngine(graph, [makeTrack('solo')],
   * ...)` does — re-runs the reset effect on every render. Each run calls
   * setSelection, which causes the next render, which rebuilds the array: an
   * infinite loop that presents as a hung test or a frozen tab with no error
   * anywhere pointing at the cause.
   *
   * Keying on the ids is also the more honest definition of "a new list":
   * the same tracks in the same order are the same mood and should keep
   * playing, whatever array object they arrive in.
   */
  const trackKey = tracks.map((candidate) => candidate.id).join('\u0000');

  // A new track list means a new mood. Reset rather than carry a position
  // that pointed into the old list.
  useEffect(() => {
    loadTokenRef.current += 1;
    wantsPlaybackRef.current = false;
    consecutiveFailuresRef.current = 0;
    setIsPlaying(false);
    setProgress(0);
    setDuration(0);
    setError(null);
    element.pause();
    element.removeAttribute('src');

    const order = shuffleOrder(tracks.length);
    generationRef.current += 1;
    setSelection(
      order.length > 0
        ? { list: tracks, order, position: 0, generation: generationRef.current }
        : null,
    );
    // `tracks` is intentionally absent: trackKey pins its content, and
    // depending on the array identity is the loop described above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackKey, element]);

  // Resolve and attach the stream for whatever track is current. Attaching
  // without playing is deliberate: metadata loads, so the duration readout and
  // the progress arc are right before the first press of play.
  useEffect(() => {
    if (!selection) return;
    const index = selection.order[selection.position];
    if (index === undefined) return;
    const current = selection.list[index];
    if (!current) return;

    const token = (loadTokenRef.current += 1);
    let cancelled = false;

    void (async () => {
      try {
        const url = await sourceRef.current.resolve(current.id);
        // A slow resolve for a track the user has already skipped past must
        // not overwrite the current one.
        if (cancelled || token !== loadTokenRef.current) return;
        element.src = url;
        if (wantsPlaybackRef.current) {
          try {
            await element.play();
            setIsPlaying(true);
          } catch {
            setIsPlaying(false);
          }
        }
      } catch {
        if (cancelled || token !== loadTokenRef.current) return;
        setError('Could not load this track.');
        setIsPlaying(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selection, element]);

  const advance = useCallback(() => {
    setSelection((previous) => {
      if (!previous || previous.list.length === 0) return previous;
      generationRef.current += 1;

      if (previous.position + 1 < previous.order.length) {
        return { ...previous, position: previous.position + 1, generation: generationRef.current };
      }

      // End of the pass: reshuffle and start the new one.
      //
      // The fresh shuffle declines to OPEN on the track that just played, so
      // the seam between passes is not an audible repeat. It is resolved here,
      // before any state is committed, rather than by selecting the repeat and
      // then advancing past it — which would briefly make the old track
      // current and flash its artwork and title back onto the wheel.
      return {
        list: previous.list,
        order: reshuffleAvoiding(previous.list.length, previous.order[previous.position] ?? null),
        position: 0,
        generation: generationRef.current,
      };
    });
  }, []);

  const skip = useCallback(() => {
    consecutiveFailuresRef.current = 0;
    setError(null);
    setProgress(0);
    advance();
  }, [advance]);

  /**
   * One step back through the current pass. `position` IS the history, so no
   * separate stack is needed — and it cannot go stale against a reshuffle the
   * way a stack of raw list indices did.
   *
   * At the start of a pass there is nothing before it, so this is a no-op
   * rather than a wrap to the end: wrapping would replay the track the
   * listener just heard, which is the repeat the seam logic exists to avoid.
   */
  const back = useCallback(() => {
    if (!selection || selection.position === 0) return;
    consecutiveFailuresRef.current = 0;
    setError(null);
    setProgress(0);
    generationRef.current += 1;
    setSelection({
      ...selection,
      position: selection.position - 1,
      generation: generationRef.current,
    });
  }, [selection]);

  /**
   * `currentTime` is not settable until metadata has loaded — an `<audio>`
   * element reports NaN duration until then, and assigning through that
   * window either throws or is silently discarded. Guarding on a known
   * duration covers both, and is the same guard the arc itself uses.
   *
   * Progress is set here rather than left to the next `timeupdate` so the arc
   * does not snap back under the tap before the element catches up.
   */
  const seek = useCallback(
    (seconds: number) => {
      if (!Number.isFinite(seconds)) return;
      const total = finite(element.duration);
      if (total <= 0) return;

      const target = Math.min(total, Math.max(0, seconds));
      try {
        element.currentTime = target;
      } catch {
        // A browser that refuses the assignment keeps its own position; the
        // next timeupdate will overwrite the optimistic value below.
        return;
      }
      setProgress(target);
    },
    [element],
  );

  useEffect(() => {
    const onTimeUpdate = () => {
      setProgress(finite(element.currentTime));
      setDuration(finite(element.duration));
    };
    const onLoadedMetadata = () => setDuration(finite(element.duration));
    const onPlaying = () => {
      // A track that actually started is the only proof the last one's failure
      // was isolated — and the only honest moment to clear the message. The
      // load effect must NOT clear it on a successful src attach, or the
      // failure notice is erased by the very advance it triggered and the
      // user never sees why the track changed.
      consecutiveFailuresRef.current = 0;
      setError(null);
    };
    const onEnded = () => skip();

    /**
     * Review Focus 4: one dead track must not lock the transport. It advances
     * rather than stopping, which is what the plan asks for — but only up to
     * MAX_CONSECUTIVE_FAILURES, so an Audius outage cannot rip through the
     * whole playlist at network speed.
     */
    const onError = () => {
      if (!element.getAttribute('src')) return;
      consecutiveFailuresRef.current += 1;
      setIsPlaying(false);

      if (consecutiveFailuresRef.current < MAX_CONSECUTIVE_FAILURES) {
        setError('That track would not load. Skipping to the next one.');
        advance();
        return;
      }

      wantsPlaybackRef.current = false;
      setError('Several tracks in a row would not load. Try another mood.');
    };

    element.addEventListener('timeupdate', onTimeUpdate);
    element.addEventListener('loadedmetadata', onLoadedMetadata);
    element.addEventListener('playing', onPlaying);
    element.addEventListener('ended', onEnded);
    element.addEventListener('error', onError);
    return () => {
      element.removeEventListener('timeupdate', onTimeUpdate);
      element.removeEventListener('loadedmetadata', onLoadedMetadata);
      element.removeEventListener('playing', onPlaying);
      element.removeEventListener('ended', onEnded);
      element.removeEventListener('error', onError);
    };
  }, [element, skip, advance]);

  const toggle = useCallback(() => {
    if (!track) return;

    if (isPlaying) {
      wantsPlaybackRef.current = false;
      element.pause();
      setIsPlaying(false);
      return;
    }

    wantsPlaybackRef.current = true;
    void (async () => {
      // Review Focus 3: resume before play, or the first press does nothing
      // on Chrome and iOS Safari.
      await graph.resume();
      if (!element.getAttribute('src')) {
        try {
          element.src = await sourceRef.current.resolve(track.id);
          setError(null);
        } catch {
          setError('Could not load this track.');
          return;
        }
      }
      try {
        await element.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    })();
  }, [track, isPlaying, element, graph]);

  return { track, isPlaying, progress, duration, error, toggle, skip, back, seek };
}
