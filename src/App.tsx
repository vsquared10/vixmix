import { useEffect, useMemo, useState } from 'react';
import { createAudioGraph } from './audio/graph';
import { useAudioEngine } from './audio/useAudioEngine';
import { fetchPlaylistTracks } from './audius/client';
import type { Track } from './audius/types';
import { MOOD_ORDER, MOODS, openingMood, type MoodName } from './config/moods';
import { Footer } from './ui/Footer';
import { MoodWheel } from './ui/MoodWheel';
import { ProgressArc } from './ui/ProgressArc';
import { TrackMeta } from './ui/TrackMeta';
import { Transport } from './ui/Transport';
import { useWheelScale } from './ui/useWheelScale';
import { Ring } from './viz/Ring';
import { useYouTubePlayer } from './youtube/useYouTubePlayer';

/** The YouTube API replaces this element with its iframe, so React must never
 *  render children into it or re-key it. */
const PLAYER_ID = 'player';

type LoadState = 'loading' | 'ready' | 'empty' | 'uncurated' | 'error';

const MESSAGES: Record<Exclude<LoadState, 'ready' | 'loading'>, string> = {
  uncurated: 'This mood is not curated yet. Pick another.',
  empty: 'No tracks in this mood yet. Pick another.',
  error: 'Could not load this mood. Try again in a moment.',
};

/**
 * Composition (spec §7.1): the muted video wallpaper, then a transparent WebGL
 * overlay composited with it, then the DOM controls.
 *
 * Audio and video are deliberately decoupled (spec §7.5) — they shuffle
 * independently, and NEXT VIDEO re-rolls the wallpaper without touching
 * playback, exactly as in 2017.
 */
export function App() {
  // One graph for the page's lifetime. Every visual reads this one analyser.
  const graph = useMemo(() => createAudioGraph(), []);

  // Lazy initialiser: evaluated once, on the first render.
  const [mood, setMood] = useState<MoodName>(() => openingMood(MOODS, MOOD_ORDER));
  const [tracks, setTracks] = useState<Track[]>([]);
  const [state, setState] = useState<LoadState>('loading');

  // Keeps the wheel inside the viewport on a phone (spec §7.10).
  useWheelScale();

  const wallpaper = useYouTubePlayer(PLAYER_ID);
  const engine = useAudioEngine(graph, tracks);

  const { loadPlaylist } = wallpaper;
  const activeMood = MOODS[mood];

  // Which moods have no curated Audius playlist. Every mood ships this way
  // (spec §7.4), so the wheel says so rather than letting a visitor click into
  // silence.
  const uncurated = useMemo(() => MOOD_ORDER.filter((name) => !MOODS[name].audiusPlaylistId), []);

  useEffect(() => {
    let cancelled = false;
    const playlistId = activeMood.audiusPlaylistId;

    setTracks([]);

    if (!playlistId) {
      setState('uncurated');
      return;
    }

    setState('loading');
    void fetchPlaylistTracks(playlistId)
      .then((list) => {
        if (cancelled) return;
        setTracks(list);
        setState(list.length > 0 ? 'ready' : 'empty');
      })
      .catch(() => {
        // Review Focus 1, and the Task 2 metering watch item: a throttled or
        // rejected request must not read as "Victor has not curated this".
        if (!cancelled) setState('error');
      });

    return () => {
      cancelled = true;
    };
  }, [activeMood.audiusPlaylistId]);

  // The wallpaper follows the mood independently of the audio. Queued
  // internally when the player is not ready yet.
  useEffect(() => {
    loadPlaylist(activeMood.youtubePlaylistId);
  }, [activeMood.youtubePlaylistId, loadPlaylist]);

  const message = state === 'ready' || state === 'loading' ? engine.error : MESSAGES[state];

  return (
    <div className="holder">
      {/* Layer 0: the muted video wallpaper. */}
      <div id={PLAYER_ID} />

      {/* Layers 1 and 2: the audio-reactive overlay and the controls. The
          overlay lives inside .wheel_frame so it is concentric with the wheel
          and scales with it; pinned to the viewport it was centred on the
          page instead, which is not the same point. It composites with the
          video via mix-blend-mode and can never read its pixels (spec §5.2). */}
      <div className="ui_layer" data-testid="ui-layer">
        <div className="wheel_frame">
          <div className="visualizer_layer" data-testid="visualizer-layer">
            <Ring graph={graph} color={activeMood.color} />
          </div>
          <div className="track_controller">
            <div className="oval" id="outer_oval" />
            {/* After the wedges, as in the 2017 markup: rendered before them,
                120 degrees of opaque mood tab paints over the arc. */}
            <MoodWheel active={mood} onSelect={setMood} unavailable={uncurated} />
            <ProgressArc
              progress={engine.progress}
              duration={engine.duration}
              onSeek={(ratio) => engine.seek(ratio * engine.duration)}
            />
            <div className="oval" id="inner_oval" />
            <TrackMeta track={engine.track} />
            <Transport
              isPlaying={engine.isPlaying}
              onToggle={engine.toggle}
              onSkip={engine.skip}
              onBack={engine.back}
              onNextVideo={wallpaper.nextVideo}
            />
          </div>
        </div>

        {message ? (
          <div className="engine_error" data-testid="engine-message" role="status">
            {message}
          </div>
        ) : null}

        <Footer />
      </div>
    </div>
  );
}
