# Implementation decisions — Audius rebuild

**Date:** 2026-11-26
**Branch:** `audius-rebuild` (0d6ae92..HEAD)
**Implements:** [../design/2026-11-25-audius-rebuild.md](../design/2026-11-25-audius-rebuild.md)
**Plan:** [../plans/2026-11-25-audius-rebuild.md](../plans/2026-11-25-audius-rebuild.md)

Every decision taken during implementation that the plan did not already
settle, in the order it was made, with what it costs if it turns out wrong.
Kept because the design doc asked for the *reasoning* to survive, not just
the code — and because several entries here supersede what the design says.

Two in particular contradict the approved design and should be read before
it: **PF5/Task 7** (one colour source of truth rather than the CSS hover
tints) and **Task 7 / Final §7.10** (the mobile scale cannot be computed in
CSS at all and is computed in JavaScript).

---

