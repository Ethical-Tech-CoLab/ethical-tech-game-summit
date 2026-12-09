# Cutting Room backlog

**Baseline:** v0.4.0. Items below are proposed work, not promises or approval to publish. IDs refer to the requirements in the [specification](SPECIFICATION.md); milestones are defined in the [plan](PLAN.md). S = a focused change, M = a few related changes, L = split after the pilot.

## Now: define the next reviewable slice

| ID | Task | Acceptance / dependency |
| --- | --- | --- |
| N1 · S · R1/R2 | Select a long-form pilot and review roles | Producer names an intended longer cut, alternate trailer, permitted footage, target device and who may sign picture, sound and release. No private pilot media enters Git. |
| N2 · S · R1 | Design the revision envelope | Show a saved revision, changed trim, rejection and conflict as concrete JSON examples. Define what invalidates a decision. Reviewer approves the examples before a schema change. |
| N3 · M · R1 | Build migration and undo fixtures | After N2: open old decisions, round-trip them through the new format, compare decoded pictures; undo a change and demonstrate that stale sign-off is not fabricated. |
| N4 · M · R1 | Restore and compare local drafts | After N2–N3: interrupt a save; offer last saved vs recoverable draft with a diff. Opening a second writer cannot silently clobber either revision. |

## Next: longer cuts, not longer waiting

| ID | Task | Acceptance / dependency |
| --- | --- | --- |
| L1 · M · R2 | Measure long-source navigation | After N1: benchmark a synthetic two-hour timeline with 1,000 takes. Record cold/warm seek and navigation times on the reference device, then agree on a budget. |
| L2 · M · R2 | Add markers, search and safe proxy preview | After L1/N2: jump to first/last frames of a named take from a proxy; compare against original at joins. Refuse stale proxy/source pairs. |
| L3 · M · R3 | Add a multi-source registry and named sequences | After N3: make two independent cuts from shared take IDs across two sources; missing media identifies affected takes without changing either sequence. |
| L4 · M · R3 | Reorder, reuse and chapter the assembly | After L3: repeat one take in a trailer, reorder two in the long cut, and export an accurate source-to-sequence map. Require renewed assembly sign-off. |

## Later: separate sound, captions and release

| ID | Task | Acceptance / dependency |
| --- | --- | --- |
| A1 · M · R4 | Add cue/mix selection and A/B audition | On a locked sequence, audition silence or two local score mixes without changing picture. A chosen gain or cue change invalidates only sound approval. |
| A2 · M · R4 | Track music provenance and permissions | After A1: bind the sign-off to audio hash, license/permission record, credits and cue revision. Missing rights must block external release. |
| A3 · M · R5 | Map cleared captions through edits | After L4 and speech clearance: split or flag boundary cues; review text on the actual export; no original transcript or speech follows a silent edit automatically. |
| J1 · L · R6 | Resume a long job from verified segments | After L4: cancel a job and resume; changing a treatment forces only affected work to be redone. Compare decoded frames and final audio to a clean render. |
| J2 · M · R6 | Add local job controls and release preflight | After J1/A2: show progress/errors and receipts without a terminal; return an actionable block for a missing credit, stale mix or unsigned release. No automatic upload. |

## Blocked / decisions needed

- Real-world proxy clearance, variable-frame-rate coverage and a performance target depend on the pilot device and input formats (N1/L1).
- Speech/caption work is blocked on an explicitly cleared recording and a human transcript reviewer. The summit M4A/VTT are not the test fixture.
- Multi-user/cloud sync is **not scheduled**. Revisit only if local conflict handling does not meet the pilot's needs.

## Done in v0.4

- Local source-bound editor with visual trims, numbered views, before/after comparison, individual and confirmed batch approval.
- Opaque crop/matte/tile treatments, matched plates and portable selected logo images; stale decisions block production.
- Approved 1080p picture lock, original length-fitted stereo score, three WAV auditions, scored master, local screening page and rebuild receipts. See the [v0.4 handoff](README.md#v04-final-handoff).

At each milestone demo, move only verified items to Done. Record the reviewer's verdict, what did not work, and the next smallest task before reprioritizing.
