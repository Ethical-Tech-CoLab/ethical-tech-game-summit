---
name: portfolio-storytelling
description: Use for game-footage selection, before/after review, and a reproducible CoLab reel handoff based on the portfolio house style.
---

# Portfolio storytelling for the cutting room

This is the summit adaptation of the portfolio's [storytelling skill](https://github.com/yorkerhodes3/portfolio/blob/e17092f15cc5c9370d6cc9322525a87c23cd365f/.github/skills/portfolio-storytelling/SKILL.md), not a copy of the portfolio's catalog or editorial claims.

1. Identify the audience, decision and deliverable. A useful take shows what someone can do in a game; a demo is not evidence that the game changed real-world outcomes. Describe the observed action and leave unknown authorship or clearance open.
2. Scout the **whole** original at intervals, then inspect candidate boundaries and internal transitions. A fullscreen classroom is a cut. A camera tile **inside** a game is a source-coordinate cover: use the real CoLab logo by default, or the reviewer's selected image, on an opaque plate. Match color from outside the tile, never from the private pixels. Keep older approved treatments reproducible rather than silently updating them.
3. Start with one proof on the viewing surface. Use the Wayfinder palette in the desk; leave the game's pixels, speed and aspect ratio alone except for approved framing. Prefer a viewport crop; use an opaque top matte if it saves the framing. For example, the Cascade take uses a matte and corner mark without shrinking its dependency map to hide a tab bar.
4. Keep each time range and its treatment together. Compare raw and treated, watch the full take, then seek through the join. Never auto-approve a proposal, use a transcript as a substitute for picture review, or fill silent B-roll with unapproved voices.
5. Recheck the rendered file: duration and decoded frames, no unexpected tracks, no classroom/tab flashes and no readable private overlay. Hand off the editable cut list and receipt with the proof. Explicitly distinguish editorial approval from release clearance.

See the [local runbook and pinned upstream tooling](../../../README.md#what-was-harvested) before adapting these steps to another recording.

For matched plates, compare a pixel on the **browser's displayed plate** with the corresponding decoded movie frame, not just with the chosen swatch coordinates. Scaling video directly to a single canvas pixel can pick the center texel instead of averaging the patch. A light interface with a thin dark detail makes a useful check.

For a commissioned score, preserve the signed-off silent picture and exact decisions first. Audition excerpts of the delivered music, including the quietest and busiest kinds of passage. Check decoded picture equality after muxing and measure the **encoded** audio, not just the WAV. Picture approval is not mix approval or publication clearance.
