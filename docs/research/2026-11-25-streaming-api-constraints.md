# Streaming API constraints — verification record

**Date of all checks:** 2026-11-25
**Why this exists:** the rebuild design
([../design/2026-11-25-audius-rebuild.md](../design/2026-11-25-audius-rebuild.md))
rules out three music platforms and commits to a fourth. Those are the kind of
conclusions that get re-litigated a year later when nobody remembers whether
they were tested or assumed. This file is the evidence, with dates, so the
question can be re-opened on facts rather than memory.

Everything here was checked live, not recalled. Platform terms change; treat
anything over a few months old as needing a re-check before relying on it.

---

## The question being answered

vixmix's radial equalizer is driven by real FFT data. That requires raw,
analysable PCM reaching the browser's Web Audio graph — specifically a
`MediaElementAudioSourceNode` or `MediaStreamAudioSourceNode` feeding an
`AnalyserNode`. Any audio source that cannot deliver that cannot drive the
product, regardless of how good its catalogue is.

So the test for every platform is narrow: **can a page get analysable audio
bytes from it, without a server and without the visitor paying?**

---

## 1. The original failure

The 2017 app's SoundCloud `client_id` was tested against three endpoints on
`api.soundcloud.com`:

```
/users/{id}                    → 401
/users/{id}/playlists          → 401
/resolve?url=…                 → 401
```

The key is dead, not the API. Notably `connect.soundcloud.com/sdk/sdk-3.3.0.js`
still returns `200` and still serves the SDK bundle, so the app fails at
authentication rather than at load — which is why the symptom looks like a
silent nothing rather than a script error.

---

## 2. Spotify — rejected, structural

Three independent blockers, any one of which is fatal:

1. **No audio-graph access.** The Web Playback SDK decodes inside an Encrypted
   Media Extensions iframe. There is no media element to attach a source node
   to. Spotify's own issue tracker carries a long-standing request to expose an
   analyser node; it remains unimplemented, and the explanation given is content
   protection.
2. **Premium required on the listener's side.** Every visitor would need a paid
   Spotify account and an active login to hear anything. This alone fails the
   design's Goal 1.
3. **Both workarounds are closed for a newly registered app.** The 2024-11-27
   deprecation removed, for new apps: `audio-features`, `audio-analysis`,
   recommendations, related artists, and the 30-second `preview_url` (returns
   null). So neither the "analyse a preview clip" path nor the "fake the
   visualizer from Spotify's own analysis data" path (the approach
   `kaleidosync` used) is available today.

Worth being precise about what this does *not* say: existing apps with
grandfathered extended quota may still reach some of these endpoints. A new
registration cannot.

## 3. YouTube — rejected, structural

The video wallpaper works and is untouched. But YouTube cannot contribute audio
or pixels:

- Audio decodes inside a cross-origin iframe on `youtube.com`. A
  `MediaElementSource` pointed at cross-origin media without permissive CORS
  emits zeros by design, and the fix (`crossOrigin = 'anonymous'`) requires
  control of the *media server's* response headers, which we do not have.
- The IFrame API is `postMessage` control only. No documented method returns
  audio samples or frame data.

**Verified present** in the IFrame API reference (relevant because dropping the
Data API depends on them):

| Method | Status |
|---|---|
| `loadPlaylist({list, listType, index, startSeconds})` | documented verbatim |
| `cuePlaylist(…)` | documented verbatim |
| `playVideoAt(index)` | documented verbatim |
| `setShuffle(bool)` | documented verbatim |
| `getPlaylist()` | documented, not confirmed verbatim — verify on first run |
| `getPlaylistIndex()` | documented, not confirmed verbatim |

Two documented caveats that matter:

- Shuffle "will not persist if you load or cue a different playlist." This is
  the root cause of the 2017 `setTimeout`-based `shuffleVideos()` race.
- `getPlaylist()` returns nothing until the playlist has loaded, so substituting
  it for the Data API's `totalResults` requires an event gate, not a direct
  swap.

**Conclusion on the Data API:** it was never required to load the curated
playlists — `playerVars.list` and `loadPlaylist` do that by ID. Its only use in
the 2017 code was reading `pageInfo.totalResults` for a random start index. It
can be removed entirely.

## 4. SoundCloud — viable but rejected on cost and architecture

Registration **reopened** in May 2026 after being closed for years. Current
state per SoundCloud's own developer docs:

- Self-serve Client ID and Secret, gated behind an **Artist Pro** subscription
  (listed at ~$99/yr; SoundCloud's docs do not state the price, third-party
  pricing trackers do).
- Base URL unchanged at `api.soundcloud.com`. OAuth 2.1 with PKCE; "All clients
  are currently treated as confidential," i.e. a secret is required — which a
  static site cannot hold.
- `GET /tracks/{id}/stream` returns **available transcodings**, not raw bytes.
  Playback is AAC/HLS and the request carries an `Authorization: OAuth` header,
  which an `<audio>` element cannot send.
- Rate limits are per `client_id`: ~100 req/min general, and **1,500
  playback/stream requests per 24 hours**.
- Terms require crediting the uploader and SoundCloud, with visible backlinks,
  and forbid using API content to train AI.

HLS *is* analysable — MediaSource is not DRM-protected, so hls.js into a
`MediaElementSource` would work. The rejection is not technical: it is the
subscription, the required server, and the daily playback ceiling on a public
page.

## 5. Audius — chosen

No API key. No account needed to read. Official SDK `@audius/sdk` v17,
Apache-2.0.

**The critical check — CORS across the full redirect chain.** A stream request
redirects twice: discovery node → creator node → R2 object storage. If the
header were present only on early hops, `crossorigin="anonymous"` plus
`createMediaElementSource` would silently yield an analyser full of zeros. Run
with an explicit `Origin` header and a Range request (signed URLs elided):

```
GET /v1/tracks/{id}/stream
  HTTP/2 302   → creatornode.audius.co…        access-control-allow-origin: *
  HTTP/2 307   → …r2.cloudflarestorage.com…    access-control-allow-origin: *
  HTTP/1.1 206   Content-Type: audio/mpeg      Access-Control-Allow-Origin: *
                 Content-Range: bytes 0-1023/6959221
```

All three hops carry it; the final audio response supports Range, so seeking
works. Content length confirms **full-length tracks**, not 30-second previews.

### Re-verified 2026-11-26, with two changes

**Discovery is now a single host.** `GET https://api.audius.co` previously
returned a list of discovery nodes to choose among. It now returns exactly one
entry: `https://api.audius.co` itself, Cloudflare-fronted. Audius has
consolidated behind one gateway. This removes the main argument for the official
SDK on a read-only integration — there is no node pool to select from, health
check, or fail over between. Keep the host-list call anyway: it is the documented
discovery mechanism and may expand again, and it costs one request at startup.

**The docs now advertise an API key and paid plans; the open reads do not use
them.** Audius SDK documentation describes an `apiKey` ("safe to include in
client-side code") and plans — free at 10 requests/second and 500,000 per month.
Checked against the live REST endpoints with no key and no auth header:

```
GET https://api.audius.co                                  → 200  (1 host)
GET /v1/tracks/trending?app_name=vixmix&limit=2            → 200  (data)
GET /v1/playlists/search?query=chill&app_name=vixmix       → 200  (data)
GET /v1/playlists/{id}/tracks?app_name=vixmix              → 200  (9 tracks)
GET /v1/tracks/{id}/stream?app_name=vixmix                 → 302 → 200 audio/mpeg
```

No `x-ratelimit-*`, `ratelimit-*` or `retry-after` headers on any response. CORS
`access-control-allow-origin: *` on every hop of the stream chain, with an
explicit `Origin` header. Mood values came back populated (`Peaceful`,
`Tender`), confirming the taxonomy below.

So the key and the quota attach to the SDK/gateway path, not to the open reads
this build uses. **Recorded as a watch item rather than a settled fact:** an
advertised free tier alongside newly unmetered public endpoints is the usual
shape of a tier that later closes. If it does, it lands on `trackStreamUrl` and
the `AudioSource` seam, not on the rest of the app.

Note: the stream check above was a `HEAD`-style redirect trace and did not
re-confirm `206`/`Content-Range`. Range support was verified with a `GET` on
2026-11-25 (above) and is unchanged as far as this check can tell.

**Why not the official SDK, concretely.** `@audius/sdk@17.0.0` is Apache-2.0 and
declares **34 runtime dependencies**, 42 MB unpacked. The dependency list is a
blockchain wallet stack, because that is what the SDK is actually for:
`@audius/hedgehog` (key management), `viem` (Ethereum), `@solana/spl-token`,
`@wormhole-foundation/sdk` (cross-chain bridge), `@noble/secp256k1` (signing),
`borsh` (Solana serialization), `tus-js-client` (resumable upload). Writes on
Audius are signed on-chain operations; hand-rolling them would be unreasonable,
and that is the SDK's real justification. None of it applies to reading two
public endpoints.

It also pins `axios@0.19.2` (January 2020). `npm audit` against that version
alone reports **2 high-severity** advisory paths, via axios and
`follow-redirects`: SSRF, ReDoS, and credential leakage across redirects. Most
are Node HTTP-adapter issues and less reachable from a browser bundle, and
tree-shaking would drop much of the weight — but it is a permanently
audit-flagged tree added to a static page that makes three `GET` requests.

The one SDK-only capability that would matter if scope changed: signature
handling for gated/premium tracks. Not applicable to freely streamable curated
playlists.

**Native mood taxonomy.** Tracks carry `mood` alongside `genre`. Values observed
in live search results: Aggressive, Brooding, Cool, Easygoing, Empowering,
Energizing, Excited, Fiery, Gritty, Melancholy, Other, Peaceful, Romantic,
Rowdy, Sensual, Sentimental, Serious, Stirring, Tender, Upbeat, Yearning. This
maps cleanly onto vixmix's six moods — see the design's §7.3 table.

Playlists are a first-class resource and are searchable. Track metadata includes
`genre`, `mood`, `duration`, `permalink`, `play_count`, `favorite_count`, and
artwork at 150/480/1000px.

---

## 6. Incidental findings

**The 2017 YouTube playlists are all alive** (approximate video counts from
initial page load):

| Mood | Videos |
|---|---|
| happy | ~4 |
| rage | ~2 |
| energetic | ~3 |
| chill | ~14 |
| sexy | ~3 |
| bummed | ~3 |
| default | ~2 |

Nothing deleted or private. Thin, but a filling-in job.

**Fonts are not Google Fonts.** Both 2017 families return HTTP 400 from the
Google Fonts CSS API — they are commercial retail faces (Dharma Gothic C by
Flat-It; Flama Condensed by Feliciano Type). Verified available as open
replacements: Big Shoulders Display, Barlow Condensed, Archivo Narrow, Oswald,
Saira Condensed, Fjalla One.

**The deleted `responsive` branch is still recoverable.** Its single commit,
`7249b5c05751cc72d8c7da3e1b854c0a3dc1c932` ("responsive attempt", 2019-02-08),
survives as an unreachable object and can be read with
`git show 7249b5c` or restored with `git branch responsive 7249b5c` until git
garbage-collects it (default ~30 days for unreachable objects, counted from the
deletion). Contents: `index.html` +21/-? and `static/styles/main.css` +83/-8.

What it tried, and why it matters for §7.10 of the design: percentage-based
sizing. `.track_controller` went from a fixed `631px` square to `height: 50%;
width: 50%` inside a new `.ui_container`, and `.oval` from
`background-size: contain` to `60%`. The mood tabs then had to be re-tuned by
hand — and the commit carries each tab's *old* geometry commented out directly
above its new one (`#happy`, `#rage`, `#energetic`, `#chill`, `#sexy`,
`#bummed`), which is what an abandoned manual re-tune looks like. `#outer_oval`
was left at `height: 123%; left: 70%`. This is direct evidence that reflowing
the radial assembly does not converge, and the reason the rebuild scales it
instead.

**The radial visualizer uses no library at all.** `animationLooper()` is raw
Canvas 2D: `ctx.beginPath()` / `moveTo` / `lineTo` / `stroke()`, 400 bars per
frame, polar coordinates computed by hand at `radius = 198`. jQuery appears 36
times in `main.js` and never touches the canvas — every call site is DOM,
events, `.css()`, `toggleClass`, or `fadeIn`/`fadeOut`. Dropping jQuery
therefore cannot affect the visualizer.

**Library versions checked** (all current as of this date): three 0.187.0 ·
@react-three/fiber 9.8.2 · meyda 5.6.3 · butterchurn 2.6.7 · p5 2.4.0 ·
ogl 1.0.11 · regl 2.1.1 · hls.js 1.7.4 · @audius/sdk 17.0.0.

**`getDisplayMedia` tab-audio capture** was evaluated for a rejected approach
and is Chromium-desktop only: Firefox has had the implementation bug open for
six years; no source found confirming Safari support. Recorded because it is the
only route by which a browser page can visualize Spotify playback at all, should
that ever become interesting.

**Working-tree ACL.** The repo refused all writes. Cause was a Time Machine
`group:everyone deny add_file,delete,add_subdirectory,delete_child,writeattr,
writeextattr,chown` ACL, carried over when the repo was copied from an external
backup drive. ACLs override POSIX mode, so `chmod` had no effect; cleared with
`chmod -R -N`. A control test confirmed such a directory is indistinguishable
from a clean one in `ls -l` output on this system — only `ls -le` reveals it.
Use `rsync -a --no-A --no-X` or `ditto --noacl --noextattr` when copying off
that drive in future.

---

## Sources

- [Spotify Web Playback SDK](https://developer.spotify.com/documentation/web-playback-sdk)
- [Request to expose a Web Audio analyser node](https://github.com/spotify/web-playback-sdk/issues/25)
- [kaleidosync — analysis-data-driven visualizer](https://github.com/zachwinter/kaleidosync)
- [Spotify API changes overview](https://developers.brizm.dev/blog/spotify-api-changes-2026/)
- [audio-features deprecation](https://freqblog.com/blog/spotify-audio-features-replacement-2026/)
- [YouTube IFrame Player API reference](https://developers.google.com/youtube/iframe_api_reference)
- [SoundCloud — self-serve API keys announcement](https://developers.soundcloud.com/blog/vibe-coding-ai-agent-docs-self-serve-api-keys/)
- [SoundCloud API guide](https://developers.soundcloud.com/docs/api/guide)
- [WebGPU in major browsers](https://web.dev/blog/webgpu-supported-major-browsers)
- [getDisplayMedia audio capture support](https://caniuse.com/mdn-api_mediadevices_getdisplaymedia_audio_capture_support)
- Audius discovery API (`api.audius.co`) — queried directly
