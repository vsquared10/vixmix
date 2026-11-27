import { useEffect, useState } from 'react';
import { UI_ASSETS } from '../assets/manifest';

export type TransportProps = {
  isPlaying: boolean;
  onToggle(): void;
  onSkip(): void;
  onBack(): void;
  onNextVideo(): void;
};

/** Enter and space already activate a focused button; handling them again at
 *  the document level would fire every action twice. */
function isInteractive(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest('button, a, input, textarea, select'));
}

/**
 * Play/pause, skip, rewind, the heart, and NEXT VIDEO.
 *
 * The heart is deliberately decorative. It was purely visual in 2017 — a class
 * toggle and nothing else — and spec §3 forbids persistence, so it stays
 * ornament by decision rather than by oversight.
 *
 * NEXT VIDEO touches only the wallpaper (spec §7.5): audio and video advance
 * independently, as they did in 2017.
 */
export function Transport({ isPlaying, onToggle, onSkip, onBack, onNextVideo }: TransportProps) {
  const [hearted, setHearted] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isInteractive(event.target)) return;

      switch (event.key) {
        case ' ':
        case 'Enter':
          event.preventDefault();
          onToggle();
          break;
        case 'ArrowRight':
          event.preventDefault();
          onSkip();
          break;
        case 'ArrowLeft':
          event.preventDefault();
          onBack();
          break;
        default:
          break;
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onToggle, onSkip, onBack]);

  return (
    <>
      <button
        type="button"
        id="rewind"
        className="control"
        aria-label="Previous track"
        style={{ backgroundImage: `url(${UI_ASSETS.previous})` }}
        onClick={onBack}
      />
      <button
        type="button"
        className={`control ${isPlaying ? 'pause' : 'play'}`}
        aria-label={isPlaying ? 'Pause' : 'Play'}
        style={{ backgroundImage: `url(${isPlaying ? UI_ASSETS.pause : UI_ASSETS.play})` }}
        onClick={onToggle}
      />
      <button
        type="button"
        id="skip"
        className="control"
        aria-label="Next track"
        style={{ backgroundImage: `url(${UI_ASSETS.next})` }}
        onClick={onSkip}
      />
      <button
        type="button"
        className={`heart ${hearted ? 'hearted' : ''}`}
        aria-label="Like this track"
        aria-pressed={hearted}
        style={{ backgroundImage: `url(${hearted ? UI_ASSETS.liked : UI_ASSETS.like})` }}
        onClick={() => setHearted((previous) => !previous)}
      />
      <button type="button" className="new_video" onClick={onNextVideo}>
        NEXT VIDEO
      </button>
    </>
  );
}
