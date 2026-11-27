import type { ComponentType } from 'react';
import type { AudioGraph } from '../audio/graph';

export type VisualizerProps = {
  /** The one analyser the whole app shares (spec §7.2). */
  graph: AudioGraph;
  /** The active mood's colour, as an `rgb(...)` string. */
  color: string;
};

/**
 * The contract every renderer implements (spec §9).
 *
 * Only the ring ships today. The type exists so a second renderer is a sibling
 * rather than a rewrite — the Winamp-style visualizer switcher in the spec's
 * follow-on work becomes registering a component in a list, because the
 * analyser, the FFT texture and the spectral features are all owned above this
 * boundary. It costs nothing now and is the whole difference between a toggle
 * and a refactor.
 */
export type Visualizer = ComponentType<VisualizerProps>;
