# Ethical Tech Game Summit

## Games in Ethical Tech: the cohort showcase

[Open the game shelf](https://ethical-tech-colab.github.io/ethical-tech-game-summit/games/) for the **Uncommon Room first look on Monday, 14 December 2026**. All five views include playable cards for [Silicon Summit](https://xz3355.github.io/silicon-summit/), [World Game — prototype](https://jmayes14.github.io/conquest-board-game/) and [Due Diligence Dash](https://isislcn.github.io/due-diligence-dash/?v=2). The shelf includes the lab companion, *The Meridian Assembly*. Each card credits the public project account, using its public display name when available, and offers a question for the table after a turn.

**Preview for the event:** `Start-Process '.\docs\games\index.html'`. The shelf, credits, illustrations, fonts and four audience pages work locally without a server or Wi-Fi. Games open in a new tab, leaving the shelf or decision brief in place; following those links requires connectivity. There is no classroom footage, audio or transcript on the showcase.

### One shelf, four ways in

Use the neutral [Open Table edition](https://ethical-tech-colab.github.io/ethical-tech-game-summit/games/) on the event slide. For social posts, use the directory URL for the audience. **Share a persona preview** on the showcase homepage offers these links and four downloadable 1200 × 630 PNGs.

| Audience | Standalone landing page | Share path |
| --- | --- | --- |
| Child curious about geopolitics | [Map Quest](./docs/games/map-quest/index.html) · An arcade world map, a first quest and a three-stop co-pilot log. | [games/map-quest/](https://ethical-tech-colab.github.io/ethical-tech-game-summit/games/map-quest/) |
| NGO or civil society | [Witness Desk](./docs/games/witness-desk/index.html) · A field dispatch, a shipment intake slip and questions about whose evidence is missing. | [games/witness-desk/](https://ethical-tech-colab.github.io/ethical-tech-game-summit/games/witness-desk/) |
| Academic or educator | [Model Lab](./docs/games/model-lab/index.html) · A seminar paper with an abstract and a protocol for comparing predictions, observations and case evidence. | [games/model-lab/](https://ethical-tech-colab.github.io/ethical-tech-game-summit/games/model-lab/) |
| Corporate trade practitioner | [Risk Exchange](./docs/games/risk-exchange/index.html) · A practitioner briefing, a decision memo and a compact exercise register. | [games/risk-exchange/](https://ethical-tech-colab.github.io/ethical-tech-game-summit/games/risk-exchange/) |

These are invitations, not age ratings or filters: every edition retains every creator and game. Existing `games/?persona=child`, `ngo`, `academic` and `trade` links still route visitors with JavaScript and keep other query parameters and card bookmarks. GitHub Pages serves the same initial HTML for every query on `games/`, so a crawler that does not run JavaScript sees the **Open Table** card there. The standalone directory URLs above have their own Open Graph and X/Twitter large-image metadata in the HTML itself, with no redirect or script required. The Summit root also has the neutral preview. From disk, use the linked HTML files above.

Longer-term `.games` candidates are `ethicaltech.games` (lab-led) and `decisionarcade.games` (event-led). These domains are **proposals**; availability has not been checked. Any future short name should redirect to the Summit rather than fork the catalog.

### Add a game and prepare a handoff

1. Append a record to [games.json](./docs/games/games.json). Give it a unique `id`, `title`, `creator.handle` (and verified `creator.name` if available), the exact `url` including any query, `kind` (`play` or `repository`), `format`, a concrete player `decision` and a debrief `question`. `motif` is optional; omit it for the default globe. Keep the public handle rather than guessing a student's name.
2. Run `npm run showcase:build` with Node 20+, then `node --test .\test\showcase.test.mjs`. The [builder](./tools/showcase.mjs) combines the [shared frame](./tools/showcase.html), [edition layouts](./tools/showcase/) and one inventory to generate all five pages. Keep the rebuilt pages with the inventory change; no npm dependencies or live API calls are needed.
3. GitHub Pages publishes **only [docs](./docs/)** from `main`. Review that directory as public material before pushing changes. The Summit root forwards to `games/`; the repository, recordings and Cutting Room deliveries are not part of the site.

When a landing-page hero, featured creator, or brand treatment changes, rebuild the [social images](./docs/games/social/) from the actual homepages. Pass the path to an installed Chrome executable (or `chrome` if on PATH):

```powershell
npm run showcase:previews -- 'C:\Program Files\Google\Chrome\Application\chrome.exe'
```

This also builds the HTML. The [capture stylesheet](./tools/showcase/social-preview.css) reframes the masthead and first game only in temporary local documents; it does not change the live landing pages. Review all five PNGs, then keep them with the updated pages. Normal HTML builds and serving the site do not require a browser.

The showcase follows the [CoLab design system](https://ethical-tech-colab.github.io/website/design-system.html): plum ground, lime emphasis, Bebas Neue display type and Space Mono labels. Its diagrams are original shelf artwork, not game screenshots. The small masthead [mark](./docs/games/etc-logo.png) is the existing [CoLab asset](./assets/etc-logo.png); the local font subsets and their [license notices](./docs/games/fonts/) come from the [pinned lab site](https://github.com/Ethical-Tech-CoLab/website/tree/a8ea592518cf24beb25ce9ca29d969ec764fb16d/public/fonts).

## Cutting Room

**[Download the approved full feature from the v0.4.0 GitHub Release](https://github.com/Ethical-Tech-CoLab/ethical-tech-game-summit/releases/tag/v0.4.0)** (repository access required). The 1:34:25 MP4 exceeds GitHub's 2 GiB limit per asset. Download both parts; the release notes give reassembly instructions and the SHA-256 of the original master. The parts are not two separate films.

The `delivery` links below are for a **local production checkout**. Raw recordings, transcripts, approval files, review desks and intermediate renders are not included in Git or the release.

There are **two different edits**, not two encodes of the same film:

- **[Final Game Summit feature — 1:34:25](./delivery/summit-feature/final/summit-feature.mp4)** · [Chapter player](./delivery/summit-feature/final/screening.html) · [Approved feature desk](./delivery/summit-feature/final/review.html). All 29 chapters from the 2:09:00 Zoom source were approved. The final preserves the reviewed picture and *Signal in the Fog* soundtrack without re-encoding.
- **[Sizzle reel — 1:58](./delivery/summit-v0.4/reel.mp4)** · [Reel screening](./delivery/summit-v0.4/screening.html). The previously approved 15 highlights, with *Lantern Circuit*. Its approvals and master have not been changed.

## Feature-length gameplay and score

The [feature edit](./edits/feature-session.json) keeps 29 source intervals: 141,625 frames at 25 fps, or 94 minutes 25 seconds. The recording is 129 minutes; the other 34:35 includes room views, screen-sharing handoffs, unrelated browser/desktop footage, and safety margins. The feature includes the original title, the Meridian pedestrians and longer game rounds, not repetitions or slowed-down highlights. Browser/meeting controls are cropped or matted and surviving small classroom tiles receive an opaque cover. The wider CHOKEPOINT framing preserves its wordmark.

**Signal in the Fog** is a new arrangement for the feature. The 140 BPM grid, half-time backbeat, soft regular low-E pulse and plucked synths carry forward the reel's musical direction. Orchestration changes across game movements: quieter passages give the viewer time to read, bass and percussion build during play, then drop back before the next return. The cue sheet records 146 changes, including the closing coda. No Zoom voices, transcript, or looped copy of the reel soundtrack is in the feature.

The [final decisions](./delivery/summit-feature/final/approved.review.json) are a byte-for-byte copy of the producer's feature sign-off, separate from the reel approvals. The [final receipt](./delivery/summit-feature/final/summit-feature.mp4.receipt.json) maps both clocks and records the source, approval, picture, audio and master hashes. The [music-only track](./delivery/summit-feature/signal-in-the-fog.m4a), [silent picture](./delivery/summit-feature/feature-picture.proof.mp4), [score cue sheet](./delivery/summit-feature/signal-in-the-fog.m4a.receipt.json) and [original proof](./delivery/summit-feature/summit-feature.proof.mp4) are preserved. Editorial sign-off is not publication permission.

To reproduce the feature in a fresh folder (the first two stages are independent, and `finish` verifies both receipts):

```powershell
$src = '.\GMT20261207-235510_Recording_2754x1596.mp4'
$ed = '.\edits\feature-session.json'
$out = '.\delivery\feature-rebuild'
npm run feature -- picture $src $ed $out
npm run feature -- score   $src $ed $out
npm run feature -- finish  $src $ed $out
# After human review: finalize only the exact screened edit.
npm run feature -- final   $src '.\delivery\summit-feature\final\approved.review.json' $out
```

`final` writes a new `final` subfolder inside a completed proof folder. It refuses pending or stale decisions, changed source bytes, a different included cut or treatment, a changed proof, or an existing final handoff. If the decisions change the picture, first rebuild `picture`, `score` and `finish` with those decisions in a new folder. The original and all review media stay local. The chapter player works without the source; the editing desk needs the original at its generated relative path.

## v0.4 final handoff

[Watch the scored reel](./delivery/summit-v0.4/reel.mp4) or open the [screening and listening page](./delivery/summit-v0.4/screening.html) in desktop Chrome or Edge. The package also contains the [silent picture lock](./delivery/summit-v0.4/picture-lock.mp4), [music-only WAV](./delivery/summit-v0.4/lantern-circuit.wav), [exact final decisions](./delivery/summit-v0.4/approved.review.json), [approved desk](./delivery/summit-v0.4/review.html) and [master receipt](./delivery/summit-v0.4/reel.mp4.receipt.json).

**Music direction: _Lantern Circuit_.** A 140 BPM grid with a 70 BPM half-time backbeat gives the walkers weight without slowing the picture. A centered low E (41.2 Hz) swells in regular eighth-note pulses (4.67 per second). Plucked notes answer the bass; a heavier passage arrives at 1:00, then a sparse break and brighter return. The seven sections are composed to the cut length, not tiled from an audio loop. All instruments are synthesized locally. No classroom speech, licensed sample pack or third-party music service is involved.

| Listen | Position in the film | What to listen for |
| --- | --- | --- |
| [Market footsteps](./delivery/summit-v0.4/sample-01-footsteps.wav) | 0:06.86–0:18.86 | The regular low pulse and offbeat plucks underneath the walk. |
| [Pressure gates](./delivery/summit-v0.4/sample-02-pressure.wav) | 1:00–1:12 | The half-time snare and syncopated wobble as CHOKEPOINT arrives. |
| [Signal lift](./delivery/summit-v0.4/sample-03-lift.wav) | 1:32.57–1:44.57 | The higher answering phrase and busier hats on the return. |

These are lossless excerpts of the delivered music, not three competing masters. The finished AAC track measured **−16.62 LUFS integrated / −1.21 dBTP**. Audition on normal speakers as well as headphones before deciding on the music for public use.

### Rebuild the full handoff

```powershell
# From the repository root; NEW_FOLDER must not already exist.
$src = '.\GMT20261207-235510_Recording_2754x1596.mp4'
npm run master -- $src '.\delivery\summit-v0.4\approved.review.json' '.\delivery\summit-rebuild'
```

`master` accepts the same saved decisions as `render`. It refuses pending/stale decisions, wrong source bytes, altered logos and an existing destination. It renders a silent lock, composes a stereo score of exactly **1,920 samples per output frame**, copies the video stream into the scored MP4, verifies every decoded picture and the AAC presentation length, meters the encoded mix, and extracts three WAV auditions. Only then is the new package installed. Shorter approved sequences get a shorter arrangement; cuts below four seconds can use the silent `render` command. The source desk needs the original; the screening page and samples do not.

**Planning documents:** [SPECIFICATION](SPECIFICATION.md) defines delivered behavior and future requirements; [PLAN](PLAN.md) lays out milestone demos and dependencies; [BACKLOG](BACKLOG.md) lists the next reviewable tasks. Future features have not been treated as approved scope.

## Picture history: Meridian opening and CHOKEPOINT framing

[Watch the walking-cut proof](./delivery/prototype-02-walkers.proof.mp4). The final decision file approves its timings and treatments. On the **Cuts** timeline:

- **0:00–0:05:** the actual *Meridian Assembly* title and animated living port, from **0:03–0:08** of the source.
- **0:05–0:28:** the framing moves closer to Via Meridiana. The same source continues from **0:08–0:31** at normal speed, with no skipped time, loop or freeze. Watch pedestrians approach between the stalls and cross the foreground before the island shot begins.
- **1:01–1:09:** CHOKEPOINT retains its full wordmark. The top crop starts at source row 154, below the browser and 19 pixels above the lettering. The small camera sliver at the top right is covered separately.

The [historical proposal](./delivery/prototype-02-walkers.review.json) preserves the review state *before* final sign-off. All 13 previously selected source intervals were unchanged. The [proof receipt](./delivery/prototype-02-walkers.proof.mp4.receipt.json) lists both clocks.

## Earlier prototype: approved timing, revised covers

The [first prototype](./delivery/prototype-01.mp4) reproduces the [supplied approvals](./delivery/prototype-01.approved.review.json) exactly. The [matched-cover proof](./delivery/prototype-01-matched.proof.mp4) keeps the same 13 intervals and changes only the seven visible camera covers. At **1:11** in both movies, compare the plate around the mark against the light Meridian interface. Matching is frame-by-frame and fully opaque. It samples a small area **outside** the classroom tile; it does not blur or sample the classroom. The black browser matte is independent.

The [archived first prototype desk](./delivery/prototype-01-review.html) still opens its [matched-cover proposal](./delivery/matched-covers.review.json): seven pending treatments, six unchanged approvals. The original, earlier proofs, and approval file are not overwritten.

## Using the Cutting Room

Open the [current review desk](./delivery/summit-review.html) in **desktop Edge or Chrome**, not a source-code viewer: `Start-Process '.\delivery\summit-review.html'`.

- **Choose a workspace:** **01 · Source & decisions** shows the cut list, **02 · Picture monitor** gives the picture more room, and **03 · Treatment & sign-off** opens the settings alongside the monitor. Switching between them keeps your shot, playhead and draft edits. Approve or reject a single cut directly under its picture. Previous/Next cut lets you review the list without leaving the monitor.
- **Trim visually:** pick a take and expand **Visual trim timeline**. Fit the selected cut, zoom in/out, pan, or see the whole recording. Drag IN or OUT while watching the picture; arrow keys move the focused edge by one frame, Shift+arrow by one second. Out is exclusive. Apply to keep the draft, or discard to return to the saved bounds.
- **Compare footage:** open **Compare footage** for synchronized original/treated monitors. **Source** plays the entire recording; the cut monitor is blank for omitted time. **Cuts** joins pending and approved intervals in source order, skipping gaps and rejected takes. Scrub, enter seconds or `h:mm:ss.ss`, jump to a take, or step one frame. Both clocks are shown. Apply or discard field edits before switching views.
- **Choose the cover:** in Cut settings use **Match nearby color** or pick a **Solid color** for busy backgrounds. Select the CoLab mark or add a local PNG, JPEG or WebP. The desk fits the image without stretching and embeds a static PNG (up to 512 px) in your saved decisions. The selection applies to this cut only; the same image is available for other takes. Set both camera dimensions to zero if no tile remains after cropping.
- **Look up a term:** the circled **i** buttons explain playhead, in/out, crop/matte, plate, proof/approval and the two time axes. Open them with a click, Enter or Space; Escape closes the explanation.
- **Review first, decide together:** **Approve all…** is available from the editor and comparison view. Inspect the list and confirm the exact number of **pending** cuts; previously rejected cuts stay rejected. Cancel or Escape changes nothing. Apply or discard any field edits first.
- **Save and produce:** **Save decisions (.json)** downloads your choices; approval alone does not save, render or publish. There is no automatic browser storage. Production requires every decision to be resolved, checks the original and selected image bytes, and never includes rejected shots. A proof may include pending takes.

The [approved receipt](./delivery/prototype-01.mp4.receipt.json) and [matched-proof receipt](./delivery/prototype-01-matched.proof.mp4.receipt.json) map the first prototype back to source seconds. The [editable shortlist](./edits/summit.json) reproduces the current proof picture with all decisions pending. Contributor credits and release permissions remain separate human decisions.

## Rebuild or use a different recording

Requirements: Node 20+, FFmpeg and ffprobe with `libx264`, and a browser that can decode the source. No npm dependencies. On Windows the tool also finds the standard Gyan.FFmpeg WinGet installation. Otherwise use `PATH`, or set `FFMPEG` and `FFPROBE` to their full executable paths. Use square-pixel video without a display-rotation tag. Keep the original in place relative to the generated HTML, or regenerate the desk.

```powershell
# From a fresh checkout with the original present. If an output already exists, choose a new name.
$src = '.\GMT20261207-235510_Recording_2754x1596.mp4'
npm run desk  -- $src '.\delivery\summit-review.html' '.\edits\summit.json'
npm run proof -- $src '.\edits\summit.json' '.\delivery\prototype-02-walkers.proof.mp4'
# Use the actual path of the JSON you saved in place of example.review.json.
npm run render -- $src '.\delivery\example.review.json' '.\delivery\approved.mp4'
# Optional: make a new matching-cover proposal from an existing decision file.
node .\tools\cut.mjs match $src '.\delivery\example.review.json' '.\delivery\new-covers.review.json'
```

Use your saved JSON with `proof` as well to watch a revised proposal before production. Old version 1 decisions still reproduce the original dark plate. The `match` command does not change times, resurrect rejected cuts, or approve any new treatment.

```powershell
# No cut list argument: start a blank desk for any other supported local video.
npm run desk -- 'D:\Video\another-demo.mp4' '.\delivery\another-desk.html'
Start-Process '.\delivery\another-desk.html'
```

Seek or enter source seconds, **Add cut at playhead**, set the bounds and label, then review. Unlisted time is omitted. Takes cannot overlap; out points are exclusive, on a 0.04 s editing grid. The export is 1920 x 1080 H.264/yuv420p at 25 fps (native to the summit capture). The separate M4A and VTT are not imported: no classroom speech or raw transcript follows the picture. `proof` and `render` remain silent; only `master` adds the original score. Run `npm test` for synthetic picture, approval, music and handoff checks.

## What was harvested

| Upstream | Used here |
| --- | --- |
| Portfolio [storytelling skill](https://github.com/yorkerhodes3/portfolio/blob/e17092f15cc5c9370d6cc9322525a87c23cd365f/.github/skills/portfolio-storytelling/SKILL.md) and [house style](https://github.com/yorkerhodes3/portfolio/blob/e17092f15cc5c9370d6cc9322525a87c23cd365f/docs/STYLE-GUIDE.md) | The [local skill](./.github/skills/portfolio-storytelling/SKILL.md) carries forward the evidence, rights and handoff practice. The desk uses Wayfinder's plum, lime and violet palette and type roles, with local font fallbacks. Field Notes belongs around the monitor; don't recolor the games or burn a title rail into reusable B-roll. |
| Portfolio [media-review desk](https://github.com/yorkerhodes3/portfolio/tree/e17092f15cc5c9370d6cc9322525a87c23cd365f/tools/media-review) and [reel kit](https://github.com/yorkerhodes3/portfolio/tree/e17092f15cc5c9370d6cc9322525a87c23cd365f/tools/reel) | Offline selection, review separate from application, named timecoded takes, frame-verified output and a handoff receipt. The upstream tools expect their own catalog, chapters and recorded demos; this adapter works on an arbitrary local video instead. No catalog, private session history, narration, or project-specific claims were copied. |
| CoLab [startup guide](https://github.com/Ethical-Tech-CoLab/project-startup-guide/tree/bebbb08d23ee22c6bf7099a165024c955cb7156b) | Start with the [concept and sign-off](./CONCEPT-IDEA.md). The working desk is a reviewable proof. No concept approval, production approval, or permission to publish has been inferred. |
| CoLab website [official ETC logo](https://github.com/Ethical-Tech-CoLab/website/blob/a8ea592518cf24beb25ce9ca29d969ec764fb16d/public/etc-logo.png) | The exact [128 px mark](./assets/etc-logo.png), used for the requested camera-tile cover, not redrawn or applied as a full-screen watermark. The mark remains its owner's; this use does not relicense it. |

Originals, review downloads and local deliveries are ignored by Git. The Cutting Room is not deployed.
