# Cutting Room delivery plan

**v0.4 baseline delivered; later milestones proposed.** Review the [specification](SPECIFICATION.md) before scheduling the [backlog](BACKLOG.md). The plan targets longer productions and alternate cuts without weakening today's picture-approval gate.

## Starting architecture

```text
local original + saved decisions
  -> validate exact source, image bytes, timing and review keys
  -> render included pictures -> silent picture lock + receipt
                                -> original score fitted to picture length
                                -> stream-copy video + music-only AAC
                                -> decode/check -> screening kit + WAV auditions
```

The browser and renderer share [decision/geometry logic](editor/decisions.js). [cut.mjs](tools/cut.mjs) owns source inspection and picture export; [score.mjs](tools/score.mjs) is the original instrument/arrangement recipe; [master.mjs](tools/master.mjs) stages, measures and packages the result. Keep the desk offline. Add an adapter around these contracts if a desktop launcher is needed; do not grant an HTML page general filesystem or shell access.

## Milestones and exit demos

| Milestone | Work and dependencies | Demo required to exit |
| --- | --- | --- |
| **0.4 — Approved reel + score** (delivered) | Single-source desk, exact approvals, silent fallback and one-command scored handoff. | Open the [summit screening](delivery/summit-v0.4/screening.html), compare the silent lock, audition three sections, inspect both receipts. Rejected/pending/stale decisions are covered by tests. |
| **0.5 — Persistent local review** (R1) | First agree on revision identity, storage location and retention. Add atomic saves, undo/redo and migration fixtures. | Reopen a review after an interrupted save. Resolve competing edits from two windows without losing either. Rebuild a v0.4 fixture unchanged. |
| **0.6 — Long-form assembly** (R2, R3) | Use revision identity from 0.5. Implement source registry, exact proxy mapping, named sequences and source/sequence clocks. | Use two sources to assemble a trailer and a longer chaptered cut. Seek joins in both clocks; replace one source and watch only dependent approvals become stale. |
| **0.7 — Sound and accessibility review** (R4, R5) | Prototype sound comparison on the current silent lock immediately. Persist cue, mix and caption decisions only after the sequence model is stable. Requires a genuinely cleared speech fixture for the caption pilot. | Compare two mixes on identical picture. Change a gain or audio file and block sound release. Export and read frame-aligned captions across a reordered join. |
| **0.8 / release candidate — Resumable production** (R6) | Depends on stable asset/sequence/mix identities. Add cache verification, cancel/resume, a local progress UI and an explicit release checklist. | Interrupt a long render, alter one take, resume and compare the result to a clean build. Export a private proof while refusing a release package with missing rights. |

## Build order and quality bar

1. Keep the current files as compatibility fixtures using **synthetic** media, not classroom footage. Establish a proposed 2-hour / 1,000-take benchmark on a named reference workstation before promising a latency target.
2. Introduce revision IDs and source-time fixtures before adding edits that depend on them. Test first/last frames, adjacent cuts, repeats, rejected intervals, changed image bytes and crash recovery.
3. Implement read-only preview/proxy mapping before enabling approval on a proxy. Demonstrate picture parity at a join at native resolution. If a format cannot be mapped reliably, reject it with a specific normalization instruction.
4. Add mix and caption producers behind independent gates. Measure encoded audio and verify exported text, not just the project model. Preserve a local silent master throughout.
5. Add job recovery and packaging last. A cache miss is a rebuild; it is not permission to use a nearby result. Compare decoded media after a resumed and a clean run.

Each milestone is review-sized, not a delivery date. The **producer** selects the pilot, scope and editorial reviewers; the **implementer** owns migrations and failure tests; the **release reviewer** signs the exact deliverables. These roles are proposed, not assigned to a named person.

## Risks and cut line

| Risk | Mitigation or fallback |
| --- | --- |
| Proxy drift, VFR or rotation exposes private pixels | Require an explicit map and native-resolution proof. Keep square-pixel, unrotated input as the supported baseline until that proof passes. |
| More versions make approval ambiguous | Show changed fields and dependencies. Keep old decisions replayable and never upgrade them silently. |
| Long exports exhaust disk or leave partial files | Estimate space, stage locally, verify before promotion; cancel/resume uses content-checked segments. |
| Sound, captions or credits imply rights the project does not have | Separate approval of picture, mix and release. Keep missing permissions visible and omit uncleared content. |

If capacity is limited, ship revision history and tested long-form seeking first. Defer collaboration, advanced transitions, music libraries and publishing integrations. The v0.4 silent/scored CLI remains the fallback.

**Plan reviewer / date / verdict:** pending.
