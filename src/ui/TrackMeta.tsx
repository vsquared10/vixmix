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
  const artwork = track?.artworkUrl ?? UI_ASSETS.albumPlaceholder;

  return (
    <>
      <div
        className="album_art"
        data-testid="album-art"
        aria-hidden="true"
        style={{ backgroundImage: `url(${artwork})` }}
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
