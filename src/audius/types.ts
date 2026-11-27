/** The only shape the rest of the app knows about. */
export type Track = {
  id: string;
  title: string;
  artist: string;
  /** Largest available artwork, or null when the track has none. */
  artworkUrl: string | null;
  /** Absolute audius.co URL for attribution links. */
  permalink: string;
  durationSec: number;
};

/** Thrown when Audius answers, but with a status the app cannot use. */
export class AudiusError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'AudiusError';
  }
}
