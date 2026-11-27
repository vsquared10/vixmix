import { useCallback, useEffect, useRef, useState } from 'react';
import type { Track } from '../audius/types';
import { pickNext } from '../lib/choice';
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
};

const finite = (n: number): number => (Number.isFinite(n) && n >= 0 ? n : 0);

/**
 * The playback state machine. Owns which track is current, whether it is
 * playing, and how the transport responds when a track fails.
 *
 * `source` is an `AudioSource` rather than the Audius client directly, so the
 * §7.2 seam is on the real code path instead of being decorative. It is held
 * in a ref, not a dependency, so a caller passing an inline object does not
 * retrigger loading on every render.
 */
export function useAudioEngine(
  graph: AudioGraph,
  tracks: Track[],
  source: AudioSource = audiusSource,
): AudioEngine {
  const { element } = graph;

  const [index, setIndex] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const sourceRef = useRef(source);
  sourceRef.current = source;

  const tracksRef = useRef(tracks);
  const historyRef = useRef<number[]>([]);
  const loadTokenRef = useRef(0);
  const wantsPlaybackRef = useRef(false);

  // A new track list means a new mood. Reset everything rather than carrying
  // an index that pointed into the old list.
  useEffect(() => {
    tracksRef.current = tracks;
    historyRef.current = [];
    loadTokenRef.current += 1;
    wantsPlaybackRef.current = false;
    setIsPlaying(false);
    setProgress(0);
    setDuration(0);
    setError(null);
    element.pause();
    element.removeAttribute('src');
    const first = pickNext(tracks, null);
    setIndex(first >= 0 ? first : null);
  }, [tracks, element]);

  // Resolve and attach the stream for whatever track is current. Setting src
  // without playing is deliberate: it loads metadata so the duration readout
  // and progress arc are correct before the first press of play.
  useEffect(() => {
    if (index === null) return;
    const track = tracksRef.current[index];
    if (!track) return;

    const token = (loadTokenRef.current += 1);
    let cancelled = false;

    void (async () => {
      try {
        const url = await sourceRef.current.resolve(track.id);
        // A slow resolve for a track the user has already skipped past must
        // not overwrite the current one.
        if (cancelled || token !== loadTokenRef.current) return;
        element.src = url;
        setError(null);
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
  }, [index, element]);

  const skip = useCallback(() => {
    if (tracksRef.current.length === 0) return;
    setError(null);
    setProgress(0);
    setIndex((prev) => {
      if (prev !== null) historyRef.current.push(prev);
      return pickNext(tracksRef.current, prev);
    });
  }, []);

  const back = useCallback(() => {
    const previous = historyRef.current.pop();
    if (previous === undefined) return;
    setError(null);
    setProgress(0);
    setIndex(previous);
  }, []);

  // Review Focus 4: one bad track must not lock the transport. The error is
  // surfaced, playback stops, and skip/back stay live.
  useEffect(() => {
    const onTimeUpdate = () => {
      setProgress(finite(element.currentTime));
      setDuration(finite(element.duration));
    };
    const onLoadedMetadata = () => setDuration(finite(element.duration));
    const onEnded = () => skip();
    const onError = () => {
      if (!element.getAttribute('src')) return;
      setError('That track would not load. Skipping is still available.');
      setIsPlaying(false);
      wantsPlaybackRef.current = false;
    };

    element.addEventListener('timeupdate', onTimeUpdate);
    element.addEventListener('loadedmetadata', onLoadedMetadata);
    element.addEventListener('ended', onEnded);
    element.addEventListener('error', onError);
    return () => {
      element.removeEventListener('timeupdate', onTimeUpdate);
      element.removeEventListener('loadedmetadata', onLoadedMetadata);
      element.removeEventListener('ended', onEnded);
      element.removeEventListener('error', onError);
    };
  }, [element, skip]);

  const toggle = useCallback(() => {
    const track = index !== null ? tracksRef.current[index] : undefined;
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
  }, [index, isPlaying, element, graph]);

  return {
    track: index !== null ? (tracksRef.current[index] ?? null) : null,
    isPlaying,
    progress,
    duration,
    error,
    toggle,
    skip,
    back,
  };
}
