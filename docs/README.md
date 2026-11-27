# vixmix — docs

Project history and decisions, kept deliberately. vixmix started in 2017 as a
SoundCloud + YouTube mood player with a radial audio visualizer; it broke when
its SoundCloud API access died, and is being rebuilt on Audius.

These files exist so the *reasoning* survives, not just the code. The 2017
version left behind a working app and no record of why anything was built the
way it was — this is the correction.

## Contents

### [design/2026-11-25-audius-rebuild.md](design/2026-11-25-audius-rebuild.md)

The rebuild design. Intent, goals, non-goals and anti-goals; the three
approaches considered and why Audius won; the architecture, audio pipeline,
visual layer, curation model and delivery strategy. Approved 2026-11-25.

Start here. §6 is the short version if you only want the decision.

### [research/2026-11-25-streaming-api-constraints.md](research/2026-11-25-streaming-api-constraints.md)

The evidence behind the design's constraints, with dates and sources. Why
Spotify is structurally impossible rather than merely inconvenient, why YouTube
can supply video but not audio, what SoundCloud costs now that it has reopened,
and the live verification that Audius passes CORS on every redirect hop — the
one check the whole architecture depends on.

Read this if you want to challenge a conclusion in the design. It was written
to make that possible.

### [plans/2026-11-25-audius-rebuild.md](plans/2026-11-25-audius-rebuild.md)

The implementation plan the design produced: nine tasks, each ending in a
tested, committed deliverable. Carries the global constraints, a Review Focus
list of the failure modes most likely to bite a real visitor, and one flagged
deviation from the design for approval.

### [decisions/2026-11-26-implementation-decisions.md](decisions/2026-11-26-implementation-decisions.md)

Every call made during implementation that the plan did not already settle,
with the reasoning and what each costs if wrong — including the ones that
supersede the design, and the findings from the whole-branch review.

Read this before the design doc if you are wondering why the code differs
from it.

## Conventions

- Dated filenames. These are point-in-time records, not living documents; when a
  decision is revisited, a new dated file supersedes rather than edits.
- Platform behaviour changes. Anything in the research file more than a few
  months old should be re-verified before being relied on.
