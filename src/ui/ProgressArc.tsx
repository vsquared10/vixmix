import { formatClock, formatRemaining } from '../lib/time';

export type ProgressArcProps = {
  progress: number;
  duration: number;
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
export function ProgressArc({ progress, duration }: ProgressArcProps) {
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
    </>
  );
}
