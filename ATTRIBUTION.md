# Attribution

Where every bundled asset came from, and under what terms.

The 2017 build is why this file exists: it carried a DeviantArt illustration,
a SoundCloud logo and an mp3 with no record of where any of them came from,
and all three had to be purged from git history before this could ship. The
rule now is that nothing enters the repository without a line here.

`LICENSE` states which of these the MIT licence covers. Most of them it
does not.

## Fonts — SIL Open Font License 1.1

| File | Family | Copyright |
|---|---|---|
| `src/assets/fonts/big-shoulders-display.woff2` | Big Shoulders Display 700 | 2019 The Big Shoulders Project Authors |
| `src/assets/fonts/barlow-condensed.woff2` | Barlow Condensed 500 | 2017 The Barlow Project Authors |

Full licence: [`src/assets/fonts/OFL.txt`](src/assets/fonts/OFL.txt). The OFL
requires that notice to accompany the font files wherever they are
redistributed, and these are subset to latin and converted to woff2, which
strips the licence records the originals carried internally. The file is the
only thing stating their terms, so it has to stay with them.

These replace the 2017 faces — Dharma Gothic C (Flat-It) and Flama Condensed
(Feliciano Type) — which are commercial desktop licences covering neither web
embedding nor redistribution. The originals remain on disk under the
gitignored `public/static/03/Fonts/` and are never tracked; `*.otf` and
`*.ttf` are in `.gitignore`. The visible cost of the substitution is the lost
true italic.

## Photography — Unsplash Licence

**`src/assets/ui/album-placeholder.jpg`** — shown when a track has no artwork,
or when its artwork URL fails to load.

- Erik Mclean, via Unsplash
- https://unsplash.com/photos/purple-vinyl-record-on-black-and-white-table-QzpgqElvSiA
- Free for commercial use, no permission or attribution required. Credited
  here anyway, because provenance is the point of the file.
- Modified: square-cropped to the magenta record and resized to 480×480. The
  crop is slightly tighter than the record so the circular CSS mask shows only
  its face.

## Design assets — original, all rights reserved

The six mood wordmarks (`tab-*.png`) and the transport icons (`play`, `pause`,
`next`, `previous`, `like`, `liked`) are Victor Vuleau's own 2017 artwork,
exported from the original design comps.

Each wordmark has a rotation baked into it, curved to the arc of the wedge it
was drawn for — which is why moving a mood around the wheel means re-deriving
`labelRotation` in `src/config/moods.ts` rather than just reordering.

These are reserved rather than MIT-licensed; see `LICENSE`.

## Runtime services

Neither is bundled, and neither needs a key or an account.

- **Audius** (`api.audius.co`) — playlist contents and audio streams. Track
  titles, artwork and audio belong to their respective artists and are served
  by Audius, not redistributed here. Both the title and the artist link back
  to the track's Audius page, which is the attribution the platform expects.
- **YouTube IFrame API** — the muted video wallpaper.
