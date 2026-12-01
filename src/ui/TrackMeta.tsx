import { useState } from 'react';
import { UI_ASSETS } from '../assets/manifest';
import type { Track } from '../audius/types';

export type TrackMetaProps = {
  track: Track | null;
};

/**
 * Album art, scrolling title, and artist — the centre of the wheel.
 *
 * The resting state is the 2017 one: "PRESS PLAY" over the placeholder art.
 * Both the title and the artist link to the track's Audius page, which is the
 * attribution the platform's terms expect and the quickest route for a
 * visitor who wants to follow the artist.
 */
export function TrackMeta({ track }: TrackMetaProps) {
  /**
   * The artwork url that failed, not a boolean.
   *
   * Audius serves artwork from creator nodes, which 404 or time out while the
   * track itself still streams fine. A `background-image` could not see that
   * at all — CSS backgrounds have no error event — so a dead url rendered as a
   * black hole in the middle of the wheel. An <img> can report it.
   *
   * Remembering the url rather than a flag means the next track's artwork is
   * tried on its own merits: a flag would latch, and one bad image would put
   * every later track on the placeholder for the rest of the session. It also
   * means a url already known to be dead is not offered again, which would
   * flicker the placeholder out and back on every re-render.
   */
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const requested = track?.artworkUrl ?? null;
  const artwork = requested && requested !== failedUrl ? requested : UI_ASSETS.albumPlaceholder;

  return (
    <>
      <img
        className="album_art"
        data-testid="album-art"
        aria-hidden="true"
        alt=""
        src={artwork}
        onError={() => {
          if (requested) setFailedUrl(requested);
        }}
      />
      <p className="marquee" id="track">
        <span className="meta">
          {track ? (
            <>
              <a id="track_link" href={track.permalink} target="_blank" rel="noopener noreferrer">
                {track.title}
              </a>
              <br />
              <a id="artist_link" href={track.permalink} target="_blank" rel="noopener noreferrer">
                {track.artist}
              </a>
            </>
          ) : (
            <>
              <span id="track_link">PRESS PLAY</span>
              <br />
              <span id="artist_link">~~~</span>
            </>
          )}
        </span>
      </p>
    </>
  );
}
