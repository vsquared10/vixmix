import { seekRatioFromPoint } from '../lib/seek';
import { formatClock, formatRemaining } from '../lib/time';

export type ProgressArcProps = {
  progress: number;
  duration: number;
  /** Called with 0..1 when the arc is tapped. Required, so a parent cannot
   *  render a visibly interactive arc that silently does nothing. */
  onSeek(ratio: number): void;
};

/**
 * The circular progress arc and the two time readouts.
 *
 * Rebuilt rather than ported: the 2017 version animated a CSS-clipped
 * half-circle, which stops working once the ring behind it is a shader. The
 * sweep is kept identical — ratio * 180 degrees across a half-clipped
 * circle — so the motion reads the same.
 *
 * Every number entering a transform or a readout is clamped first. An
 * `<audio>` element reports NaN duration until metadata loads, and
 * `rotate(NaNdeg)` is an invalid transform that silently drops the whole
 * declaration (Review Focus 5).
 */
export function ProgressArc({ progress, duration, onSeek }: ProgressArcProps) {
  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const safeProgress = Number.isFinite(progress) && progress > 0 ? progress : 0;
  const ratio = safeDuration > 0 ? Math.min(1, safeProgress / safeDuration) : 0;
  const degrees = ratio * 180;
  const remaining = safeDuration > 0 ? Math.max(0, safeDuration - safeProgress) : 0;

  return (
    <>
      <div className="progress" id="progress_bar">
        <div
          className="pie"
          data-testid="progress-pie"
          style={{ transform: `rotate(${degrees}deg)` }}
        />
      </div>
      <div className="time" id="progressed" data-testid="progressed">
        {formatClock(safeProgress)}
      </div>
      <div className="time" id="remaining" data-testid="remaining">
        {formatRemaining(remaining)}
      </div>
      {/* The tap target. A full 400px square on purpose: the geometry needs the
          wheel's whole footprint to find its centre, and `clip-path` narrows
          what actually receives the tap to the arc's own band without changing
          the measured box. `pointerdown` rather than `click` so a drag off the
          arc still registers where it started, which is how a scrub feels. */}
      <div
        className="seek_zone"
        data-testid="seek-zone"
        aria-hidden="true"
        onPointerDown={(event) => {
          const ratio = seekRatioFromPoint(
            { x: event.clientX, y: event.clientY },
            event.currentTarget.getBoundingClientRect(),
          );
          if (ratio !== null) onSeek(ratio);
        }}
      />
    </>
  );
}
