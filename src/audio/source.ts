import { trackStreamUrl } from '../audius/client';

/**
 * The seam (spec §7.2). Every audio backend reduces to one question — given a
 * track id, what URL does the `<audio>` element load? — so a second backend is
 * an addition rather than a rewrite. One implementation ships today; the
 * contract is what keeps a future SoundCloud shelf cheap.
 *
 * Whatever a source returns must be CORS-permissive, or
 * `createMediaElementSource` hands the analyser silence and the visualizer
 * dies without an error.
 */
export type AudioSource = {
  resolve(trackId: string): Promise<string>;
};

export const audiusSource: AudioSource = {
  resolve: (trackId) => trackStreamUrl(trackId),
};
