# Cutting Room specification

**Baseline:** v0.4.0, local production. **Next versions:** proposals for human review, not features shipped or authorized for release. See the [concept](CONCEPT-IDEA.md), [implementation plan](PLAN.md) and [backlog](BACKLOG.md).

## Who decides what

The **producer** decides whether a particular interval, with a particular treatment, belongs in the film. The **operator** reproduces that decision from the original bytes. A **release reviewer** decides whether faces, voices, game artwork, logos, music and credits may be distributed. These are responsibilities, not authenticated accounts in v0.4. A local JSON decision is an editorial record, not a digital signature or a license.

The goal is to turn long recordings into reusable, reviewable footage without losing the connection to what actually happened on screen. Cutting Room is not a general-purpose nonlinear editor, a face-recognition service or a publishing platform.

## v0.4: implemented contract

| Area | Observable behavior |
| --- | --- |
| Source | Work from a local square-pixel, unrotated video. Identify its hash, dimensions and duration. Keep the original video, detached audio and transcript unchanged. Never import room sound into the reel. |
| Decisions | Store included intervals `[in, out)` on a 25 fps grid. No overlaps. Apply a changed timing, crop, plate or image and the affected cut becomes pending. Bulk approval requires confirmation and leaves rejections intact. |
| Desk | Source list, picture monitor and treatment settings share one playhead. Trim at frame precision. Compare original and treated pictures on either the complete source clock or the joined cuts clock. Omitted time is visibly omitted. |
| Privacy | Omit full-room shots. Crop or opaquely cover browser chrome. Cover only a surviving classroom tile; the CoLab mark is the default, with a portable custom image option. Matching plates sample outside the private tile. Browser and renderer use the same source geometry. |
| Proof / production | A proof may include pending takes. A silent production render requires all decisions resolved and current, the exact source, and verified cover images; it includes only approved cuts. No overwrite of an existing output. |
| Optional music | `master` starts from the same production gate. It keeps the silent picture and exact supplied decision file, composes an original full-duration instrumental, and muxes only that score with the picture. The v0.4 score is for cuts of at least four seconds. The approvals' `audio: "silent"` describes the **picture lock**; no old decision is rewritten to approve a new soundtrack. |
| Handoff | Produce an offline screening page, scored MP4, silent MP4, full stereo WAV, three lossless excerpts, approved desk and receipts. Check decoded pictures, frame count, audio presentation duration, sample count, integrated loudness (-18 to -14 LUFS) and true peak (at most -1 dBTP). A failed build must not deliver a successful-looking master. |

**Summit acceptance example.** The 15 approved takes are 2,950 frames, or 1:58. The first 28 seconds follow the Meridian title and walkers; CHOKEPOINT retains its wordmark. The score contains 5,664,000 samples per channel at 48 kHz. The [screening copy](delivery/summit-v0.4/screening.html) is for listening and picture review. Nothing in that package authorizes posting it.

## Beyond v0.4: proposed requirements

| ID / user story | Acceptance criterion |
| --- | --- |
| **R1 — Recover a review.** As a reviewer, I can return tomorrow, undo a trim, and see what changed since my last sign-off. | Restore the last explicitly saved revision; offer, do not silently apply, a newer local draft. Undo/redo must restore times and treatments. Two open desks editing the same base must surface a conflict instead of overwriting one another. |
| **R2 — Inspect a long source.** As an editor, I can navigate a two-hour recording using chapter markers, a searchable shot list and lower-resolution proxies. | Jump from a marker or search hit to the correct original frame. Proxies must be bound to the source hash and an explicit time/geometry map. A stale proxy blocks proxy review; a missing original blocks production. |
| **R3 — Build a longer cut and a trailer.** As a producer, I can arrange the same approved takes from more than one recording into named sequences without making duplicate source files. | A sequence may reorder or reuse a take. The receipt maps each output interval to its original asset and interval. Changing order resets sequence sign-off, not unrelated source treatments. Changing a take invalidates every sequence revision that uses it. |
| **R4 — Approve what is heard.** As a producer, I can compare a silent lock and candidate mixes, choose cue/level changes and sign off the exact mix. | Bind music approval to picture revision, audio bytes, cue offsets, fades, levels and credits. Substitution or a changed mix returns sound to pending. A silent-only delivery must still be possible. No library track is presumed licensed. |
| **R5 — Caption cleared speech.** As an accessibility reviewer, I can prepare captions when permissioned audio actually contains words. | Do not automatically publish the original VTT. Map approved cues across trims/reorders, omit rejected ranges, flag boundary-spanning words for review and verify the exported text/times. An instrumental-only film must not acquire invented speech captions. |
| **R6 — Finish safely at long-form scale.** As an operator, I can stop and resume a job; as release reviewer I can hand off only cleared artifacts. | Reuse a completed render segment only when source, treatment, renderer settings and bytes match. Interrupted jobs have no final receipt. A release manifest names the exact approved picture, mix, captions and permissions; missing clearance blocks a *release package*, not private proofing. No automatic upload. |

## Interface, data and failure states

- **Desk:** extend the current source, picture, treatment and comparison views; do not make a reviewer learn two different meanings for source time. An assembly view would add a *sequence* clock. Provide keyboard equivalents to drag, visible focus, status text and a no-motion option for thumbnails.
- **Proposed data model:** immutable `SourceAsset` (hash, streams, rational timebase); `TakeRevision` (source, interval, geometry, treatment); `SequenceRevision` (ordered take references); `MixRevision` and `CaptionRevision` (explicit dependencies); `ReviewEvent` and `ReleaseReceipt` (decision and referenced revisions). A path or friendly title is never the asset identity.
- **Compatibility:** version the future schema rather than adding execution-critical fields old renderers would ignore. Migration must preserve existing decoded pictures and review validity or clearly require re-review. Silence stays the default.
- **Error states:** distinguish missing media from changed media, an empty sequence from all-rejected takes, a draft from a conflict, and an unavailable codec from a failed render. Leave originals alone. Never translate an error into a blank-but-approved frame or a successful job.
- **Environment:** local workstation, no credentials or media upload. Use a disposable synthetic fixture for tests. An approved master may travel without the private source; the editing desk still needs that source to play.

## Definition of done and human gate

For each milestone, demonstrate the happy path **and one blocked path** with a reviewer. Check decoded boundary frames, seek behavior, audio timing and any caption edges in exported files, not just generated commands. Keep source/credit records and a reproducible handoff. Release clearance is independent of task completion.

**Open decisions:** which long-form project is the pilot; who can approve sound and release; what review history may be retained; whether variable-rate originals are normalized or mapped. Start with one local editor unless the producer explicitly prioritizes collaboration.

**Specification reviewer / date / verdict:** pending.
