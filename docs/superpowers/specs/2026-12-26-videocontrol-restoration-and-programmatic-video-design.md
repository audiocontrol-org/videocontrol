---
title: Videocontrol — Restoration and Agent-Directed Programmatic Video
date: 2026-12-26
status: proposed
repository: https://github.com/audiocontrol-org/videocontrol
scope: repository restoration, deterministic 2D animation, music-video authoring
---

# Videocontrol — Restoration and Agent-Directed Programmatic Video

## 1. Executive summary

Revive `audiocontrol-org/videocontrol` as a standalone, open-source, code-first video production toolkit. Restore the original video packages, consolidate the useful generic infrastructure developed in `audiocontrol`, and adapt the creative animation work from `oletizi/canvas-video`.

The primary product is a toolset with which a person and a coding agent can collaboratively **author actual videos** from executable 2D scene code, a declarative timeline, music, artwork, typography, and procedural visual effects. The agent writes and edits source, previews the result, examines rendered frames and clips, and iterates with the creative director. The renderer executes ordinary programs; it does not ask a generative video model to create frames. Authors should express animation behavior, choreography and transitions at a high level instead of manually posing or tweening every keyframe.

The secondary use case is automated production of product-demo videos from scripted browser interactions. Preserve that existing capability, but keep its real-time capture workflow distinct from deterministic authored video rendering.

**Recommendation:** deliver repository restoration and a tested baseline first. Introduce deterministic frame-addressable rendering next, then use one real music-video production to validate the creative toolkit. Evaluate existing open-source animation engines before building a large new animation engine.

## 2. Goals, non-goals and product principles

### 2.1 Goals

- **G1 — Reuse existing investments.** Recover the original Videocontrol packages and useful unmerged work, plus the generic demo-video and creative animation capabilities, without losing history or importing the entire Audiocontrol monorepo.
- **G2 — General-purpose 2D animation.** Support authored vector and raster artwork, characters and environments, animated text, procedural motion, pixel art, audio-reactive animation and video/image composition. Not just a collection of music visualizer presets.
- **G3 — Music-first authoring.** Drive animation from musical cues, timed lyrics, per-track or per-stem analysis, rhythm, onsets and musical sections. Support precise editing independent of audio analysis accuracy.
- **G4 — Reproducible output.** Render authored projects by explicit frame/time, not a browser's wall clock or audio playback. Support still frames, bounded clips, full exports, consistent preview and repeatable results in a pinned render environment.
- **G5 — Agent-friendly workflow.** Provide a CLI, documented typed interfaces, inspectable project source, structured diagnostics, machine-readable render metadata and easily reviewable visual outputs. The development agent should be able to do creative implementation, not just invoke preset configurations.
- **G6 — Open-source core.** All required components of the normal authoring and offline rendering path must be available under recognized open-source licenses. Optional adapters with different terms must be isolated and clearly identified.
- **G7 — Preserve demo production.** Product teams can continue scripting browser interactions, regenerating captures, adding captions and producing distributable video.

### 2.2 Non-goals for the initial release

- Generative video or image-to-video synthesis as an animation engine; training any models.
- A complete interactive nonlinear video editor, manual keyframe editor, compositing suite or replacement for a professional DAW.
- Full 3D animation, motion capture, automatic rigging, automatic lip sync, or an exhaustive effect library.
- Automated creative direction without a person reviewing output; an integrated agent service, hosted inference API, MCP server or proprietary orchestration platform.
- Music composition, stem separation, or guaranteed accurate automatic transcription/beat detection. Import existing assets and accept editable musical markers; additional analysis is extensible.
- Distributed render farms, cloud publishing, shared multi-user editing, or a hosted gallery in the initial release.
- Porting all application UI and unrelated dependencies from the source repositories.

### 2.3 Principles

1. Source is the authoring artifact. JSON/YAML configuration, scene code and version-controlled assets or asset references are the source of truth; rendered media is derived.
2. A coding agent is a client of the same public tooling used by a human developer. No special agent-only runtime or vendor dependency.
3. Specify behavior, not every frame. Provide reusable composition and motion abstractions (easing, paths, keyframes where useful, loops, stagger, procedural systems and cues). Do not require a rigid visual template language for original scenes.
4. Music is a timeline input, not the render clock. Live preview may synchronize to audio playback; offline output never depends on playback progress.
5. Prefer real examples and visual tests over theoretical extensibility. Avoid excessive package decomposition or a new DSL until evidence supports it.
6. Separate user-authored trusted code from declarative data; treat project inputs, local file access and execution as security boundaries.

## 3. Source inventory and provenance

The following revisions are the read-only archaeological baseline (not an assertion that the referenced branch heads will remain unchanged). Verify fetched commits and clean builds before modifying code. Use the exact reviewed source revisions or document a deliberate change to the baseline.

| Source | Reviewed revision / link | Disposition |
| --- | --- | --- |
| Videocontrol main | [`41e68d4c013ca6dd633e73d251be262edd5cb070`](https://github.com/audiocontrol-org/videocontrol/tree/41e68d4c013ca6dd633e73d251be262edd5cb070) | Canonical history and starting repository. Archived; last main change deprecated the project. |
| Videocontrol text overlay | [`923d1910546d528ef858a64001b84909adebca27`](https://github.com/audiocontrol-org/videocontrol/tree/923d1910546d528ef858a64001b84909adebca27) | Recover the unmerged YAML editor, split pane, live preview, validation markers and supporting UI selectively. |
| Videocontrol phosphor scope | [`148bbfabe39ef64bd4e727e27ea850a729a2865e`](https://github.com/audiocontrol-org/videocontrol/tree/148bbfabe39ef64bd4e727e27ea850a729a2865e) | Recover oscilloscope artwork, effect and recording improvements selectively; resolve overlaps in original audio engine. |
| Audiocontrol port commit | [`8fd7287a2c916c4df541391ab48461f213b9c13c`](https://github.com/audiocontrol-org/audiocontrol/commit/8fd7287a2c916c4df541391ab48461f213b9c13c) | Compare original packages with migrated versions; record package namespace and type changes. Commit reports 43 video-core tests passing; verify independently. |
| Audiocontrol demo-video branch | [`6ab0d696e15d20181e9dfc47f3927a784e8c3a67`](https://github.com/audiocontrol-org/audiocontrol/tree/6ab0d696e15d20181e9dfc47f3927a784e8c3a67) | Extract reusable modules under `modules/video-control`, including runner, FFmpeg wrappers, captions, gallery, tests and documentation. Leave product-specific scenarios/hardware fixtures in Audiocontrol. |
| canvas-video main | [`4ed499e1e258323b211f8b2a040c6e1b1b51aa2b`](https://github.com/oletizi/canvas-video/tree/4ed499e1e258323b211f8b2a040c6e1b1b51aa2b) | Adapt Fabric.js animation experiments, e.g. waves, pixels, face, wandering/pulsing shapes and lyric/timing ideas. |
| canvas-video Astro branch | [`90827f0427f8c1c7ab65e45a68e99387d77028ba`](https://github.com/oletizi/canvas-video/tree/90827f0427f8c1c7ab65e45a68e99387d77028ba) | Selectively recover configurable pixel art, editor, animation themes, video presets and asset/configuration management. Do not transplant the Astro web app wholesale. |

The repository audit compared the 88 original package files against the migrated packages: 76 identical blobs, 12 modified blobs, no removed package files and four added documentation files. The subsequent demo pipeline changes are separate from those packages. The text-overlay and phosphor branches each have one branch-specific commit relative to the merge base; the Astro branch is substantially larger (80 commits ahead of canvas-video main). These findings make selective extraction preferable to merging unrelated histories. The source inspection did not execute the builds or tests.

### 3.1 Retention and migration rules

- Preserve the original Videocontrol Git history and establish a restoration feature branch and draft PR. Unarchiving and final merge are maintainer-approved lifecycle changes. Do not create a second canonical repository.
- Record a migration manifest in `docs/migration/` with upstream repository, exact SHA, old path, new path, disposition (retained/adapted/deferred/excluded), license/attribution and verification for each imported subsystem. Preserve original commits when practical; otherwise use explicit provenance in import commits. Do not merge the full Audiocontrol branch history into Videocontrol.
- Restore the original `@videocontrol/*` internal namespace as the working proposal. Audit downstream usage and package availability before publishing anything; provide an explicit migration for imports if consumers exist. Do not assume published npm scope ownership.
- Maintain a coherent pnpm workspace, an explicit supported Node/pnpm toolchain and lockfile, and repeatable build and test scripts. Normalize conflicting React/TypeScript versions by testing, not a blind dependency upgrade.
- Preserve the working legacy preview tools and modes (scope, spectrum, Lissajous, film effects, overlays and demos), even when offline implementations are developed separately. Document legacy functions' clock/recording constraints.
- Import only necessary code/assets. Never copy source audio, song recordings, artwork, proprietary product assets or third-party content wholesale from the old repositories: confirm rights/provenance for each included fixture or replace it with original or appropriately licensed test material.
- Keep Audiocontrol's specific demo scenarios, editor test harnesses and hardware integrations there. Define a consumer integration contract, but do not remove or change Audiocontrol's working code until an independent Videocontrol release/build has been validated and its maintainers approve migration.

## 4. Target architecture

### 4.1 Logical boundaries and candidate package layout

These are responsibilities and initial package suggestions, not a mandate to create many packages in the first PR. Preserve useful existing module names; split only where an independent API, dependency or test boundary warrants it.

```
videocontrol/
  modules/
    video-core/       # time, project, assets, cues, animation contracts; existing live audio/recording adapters
    phosphor-scope/   # existing scope UI; reusable scope/film drawing primitives
    text-overlay/     # YAML parser/schema, templates, transitions, preview
    animation/        # scene/layer composition, motion helpers, creative primitives
    renderer/         # deterministic render host, capture and encoding
    demo-video/       # Playwright scenario runner, captions, conversion; real-time capture
    cli/              # validated front door for authoring and rendering
  apps/
    studio/           # project/scene preview, seeking, audio and artifact inspection
    gallery/          # retained demo gallery, or one shell hosting both tools
  examples/
    music-video/      # representative authored project with cleared assets
    product-demo/     # self-contained generic scripted demo
  docs/
    migration/
    authoring/
    decisions/
```

A separate offline audio analyzer module may be introduced when required. Shared contracts must not depend on React, a GUI, Remotion, browser playback state or specific device editors. `cli` binds the pieces together; it does not reimplement project rules. A render host can be implemented using a browser and open-source libraries, without making browser APIs the universal project model.

### 4.2 Data flow

```
 Human creative direction + coding agent
             |
    version-controlled project
   (timeline, code, audio, artwork)
             |
   validate / resolve assets / analyze audio
             |
   compiled timeline + feature cache
             |
   frame evaluator <------ integer frame request
             |
   scene/layer composition + effects
        /                        \
 interactive preview       offline frame capture
                                    |
                           FFmpeg encode / mux
                                    |
                          video + render manifest
```

The interactive preview and offline renderer must use the same resolved timeline and scene evaluation path. A preview may deliberately use scaled resolution or reduced effects, but the approximation must be disclosed and must not change the timeline, cue mapping, or composition logic. A demo-video capture runner uses a separate wall-clock workflow and may supply its already recorded clips to the authored composition.

### 4.3 Renderer/animation library decision

Evaluate the following baseline implementations using the same representative shot and visual fixtures:

- **Existing Fabric.js + Canvas 2D/SVG/DOM**: retain existing drawing and scene assets; build a small frame-driven composition adapter. Reuse Playwright to control the render host and capture still frames, not `recordVideo` for deterministic output.
- **Motion Canvas**: evaluate its MIT-licensed TypeScript animation, scene graph, generator/tween primitives, timeline/preview and frame-sequence rendering as a potential foundation. Test ways to supply exact frame/time and cached audio features; measure seek/replay behavior and any portability/export constraints.

Do not select a second full animation framework before a spike with (a) two layers of procedural motion, (b) timed text including a font asset, (c) a seeded film effect, (d) a stereo/audio-feature reactive scene, and (e) a stateful animation or simulation. Demonstrate single-frame renders, out-of-order seeks, frame range export, preview parity and full sound-tracked export. Compare authoring ergonomics, output parity, build/CI compatibility, actual time and memory per frame, dependencies and licensing. Publish the results as an architecture decision record (ADR), choose one default backend and implement only a minimal adapter boundary needed for the retained renderers. If an alternative cannot satisfy these contracts without substantial changes, reject it for the required core path.

The existing Remotion-based text overlay rendering remains available for legacy compatibility only, subject to its license and maintainer approval. Extract the existing overlay schema/templates/transition logic independent of Remotion and migrate the normal offline path to the chosen open-source backend. The required new production workflow and CI must install and run without Remotion; it may be an independently installed, explicitly opted-in adapter or temporarily retained on a documented legacy branch during migration. Its current proprietary/source-available terms must not be described as OSI open-source.

## 5. Project and timeline model

### 5.1 Project format

Use a small versioned, schema-validated manifest in YAML (JSON equivalent optionally supported). Continue using TypeScript for authored scenes rather than building an expression language that must implement arbitrary creative behavior. Zod or the existing validation mechanism is suitable. The exact public manifest schema will be finalized in the deterministic-rendering implementation design; the following defines the necessary semantics and an illustrative proposed syntax.

```
project/
  project.yaml
  audio/
    master.wav
    drums.wav
    vocals.wav
  cues.yaml
  lyrics.yaml
  assets/
  scenes/
    intro.ts
    verse.ts
    chorus.ts
  output/                 # ignored; generated media
  .videocontrol/cache/    # ignored; regenerable analysis and render artifacts
```

```yaml
schemaVersion: 1
name: A Signal in the Dark
seed: 42
video:
  width: 1920
  height: 1080
  fps: { numerator: 30, denominator: 1 }
  duration: '01:20.000'
audio:
  master: audio/master.wav
  stems:
    drums: audio/drums.wav
    vocals: audio/vocals.wav
cues: cues.yaml
lyrics: lyrics.yaml
scenes:
  - id: intro
    source: scenes/intro.ts
    start: '00:00.000'
    end: '00:16.000'
  - id: verse
    source: scenes/verse.ts
    start: '00:16.000'
    end: '00:48.000'
  - id: chorus
    source: scenes/chorus.ts
    start: '00:48.000'
    end: '01:20.000'
```

Specify a fixed project duration (initially explicit, with an optional explicit derive-from-master setting). If the master is shorter, longer, absent or offset from the declared picture duration, apply a documented default/error or an explicit trim/pad policy; never silently stretch it. The mixdown is the soundtrack; stems are analysis inputs unless an explicit audio mix workflow is added. Stem timing must be aligned to the master, with optional explicit offsets when necessary, and duration/offset mismatches must produce diagnostics.

A scene has stable ID, source, activation interval, local time, optional configuration, and input assets. Support scene sequencing, ordered composited layers, background/foreground, transforms, opacity and defined compositing operations. Overlapping scenes require an explicit composition order or transition; gaps have a specified background (transparent or project background). Scene changes are not required to align to a beat. Support explicit transition intervals with easing/crossfade, and allow user code to implement other transitions. Parameter automation and temporal signals can drive scene behavior without forcing the author to enumerate keyframes.

Keep existing text-overlay YAML usable through an importer/adapter and document its mapping to the project timeline. Captions, titles, lyrics and subtitles are timed overlays, not a separate clock. Preserve title, lower-third, callout, code and parameter templates and fade, slide and typewriter transitions, or identify a tested compatibility substitute. Do not reinterpret numeric legacy timing fields silently: existing code has different meanings for bare numbers depending on context. Validate and convert legacy fields by their schema with explicit units.

### 5.2 Time model (normative)

- Frame indices are integer, zero-based and evaluated on one global timeline. For frame `n`, the exact presentation start is `n * fps.denominator / fps.numerator` seconds. Keep rational values or integer arithmetic at clock boundaries. Do not accumulate floating-point deltas or use `Date.now`, `performance.now`, wall-clock timers, playback samples, or `requestAnimationFrame` cadence as authoritative render time.
- Frame ranges are half-open `[startFrame, endFrame)`. Timeline scene/cue intervals are half-open in their declared time coordinate. If an interval does not align to a frame, its activation is defined by whether the frame presentation start lies in that interval (equivalently, round interval boundaries upward to frame indices). Reject zero/negative intervals after resolution when not intentional, and validate overflow, duplicate IDs and out-of-bounds scene/cue times. Document time rounding for CLI seeks: select the frame containing requested time, whereas render-range/scene interval bounds round upward.
- `frameCount = ceil(durationSeconds * fpsNumerator / fpsDenominator)`, with the encoded video duration derived from that count. Explicit trim/pad of soundtrack to the encoded video span must not change musical timing within the source. Document rounding at the audio sample boundary and report when padding is applied. Provide exact rational fps (e.g. `30000/1001`), with baseline acceptance cases at 24, 25, 30 and 60 fps and one fractional-rate case; no silent substitution of 29.9 for 29.97 fps.
- For a clip `[a,b)`, evaluate global frames `a..b-1`, and slice the same global audio sample interval from the master. Reset output media timestamps to zero while preserving the source timeline origin in the manifest. Clip render must match the corresponding pixels and audio interval from full export before encoding differences. No repeated rounded sample-count-per-frame accumulation; compute audio boundaries from absolute rational time.
- Cues consist of stable IDs, explicit times and optional labels, ranges and values. Imported/manual markers override or supplement automatic analysis; edits are persisted as ordinary source data. Define deterministic ordering where events share a time. Query recent/upcoming cues or interval occupancy by absolute time; do not depend on one-time event delivery in preview.
- Tests cover exact boundaries, off-frame times, overlaps/gaps, scene-local offsets, lyric activation, fractional fps, long timeline drift, last frame and clip trim. Timecode parsing rejects ambiguous or invalid strings rather than silently accepting partial numbers. If supporting SMPTE/drop-frame in the future, distinguish it from ordinary elapsed times explicitly.

## 6. Authoring and evaluation contracts

### 6.1 Scene model

Expose a documented TypeScript scene API independent of GUI controls. The following is conceptual; the chosen backend determines its concrete graphics types.

```ts
interface FrameContext {
  readonly frame: number;       // global integer index
  readonly time: number;        // seconds, derived from exact frame clock
  readonly localTime: number;   // seconds since scene activation
  readonly fps: { numerator: number; denominator: number };
  readonly width: number;
  readonly height: number;
  readonly audio: AudioFeaturesView; // cached data, sampled at time
  readonly cues: CueView;           // queries against absolute project time
  readonly random: SeededRandom;    // deterministic, keyed per scene/effect/frame
}

interface Scene {
  // Resolve/prepare assets before evaluation; no incomplete frame captures.
  prepare?(assets: AssetResolver): Promise<void>;
  render(ctx: FrameContext, surface: RenderSurface): void | Promise<void>;
  dispose?(): void;
}
```

A scene may be built with any supported graphics adapter, within the trusted code execution model. Define stable conventions for coordinate system, sizing, pixel ratio, compositing and alpha; scene layers render in declared order. Required motion abstractions include interpolation, easing, procedural oscillation, path-following, reusable transforms, timing/stagger and audio/cue mapping with bounded features. An agent should be able to implement a new visual behavior in TypeScript without changing the core renderer. No requirement for a hand-built editor to create a scene.

### 6.2 Deterministic execution (normative)

- The final observable frame must be a deterministic function of the resolved project, assets, global frame, seed, renderer configuration and pinned environment. For stateless scenes, seek without replay. For stateful scenes (e.g., particles, persistence, phosphor feedback) use defined fixed-step simulation and reproducible replay from a deterministic initial state or validated checkpoints. Checkpoints are optional optimizations, keyed by project/version and simulation state; never require a previous interactive frame. An implementation may replay from frame zero, provided seek/render correctness is maintained; establish performance with representative shots before optimizing.
- All stochastic effects receive deterministic independent random streams keyed by project seed, stable scene/layer/effect IDs and frame or stable entity/event IDs. Avoid mutable global RNG whose order changes when unrelated layers are added; forbid unseeded `Math.random` and authoritative wall-clock input in deterministic built-in effects. The engine cannot guarantee arbitrary user-written JS is deterministic; document the contract and provide verification, not a false sandbox guarantee.
- Pin renderer/browser/runtime dependencies, graphics settings, fonts and assets for comparability. Same-environment determinism means decoded/rasterized pixels of a frame evaluated in isolation, sequentially, by replay/seek and in different orders are identical for the deterministic acceptance fixtures. Do not promise identical compressed-file bytes across different OS/GPU/encoder versions or even different encoding settings; test exact pixels pre-encode within the fixed environment, and document any narrowly justified image tolerances for cross-platform comparison separately. Never use tolerance to mask a timing mismatch.
- Asset loading and fonts require explicit readiness before capture; missing/unreadable assets fail with actionable errors. Async scene preparation may be permitted, but completion/order must not affect content. Disable automatic transitions/animations driven by real time; use explicit evaluation or reject unsupported time-dependent elements.
- Capture pixels at the specified output dimensions, not a live DOM's arbitrary viewport size. The render host should acknowledge a completed frame and readiness prior to capture. Preview and offline renderer share evaluator/source but may use different display scales. Exact parity verification uses the same dimensions and rendering environment, and a full-quality preview mode, before codec encoding.
- Render requests carry explicit resolved start/end frames and output settings. Reuse or checkpoint cached state only when source, dependency, asset, configuration and feature hashes match. Implement bounded memory/streaming frame output, cleanup on errors/cancellation, and never overwrite an approved prior export implicitly. Parallel rendering is conditional on state isolation/checkpoint correctness, not a requirement for MVP.

### 6.3 Offline audio analysis

Reuse existing Web Audio playback/analysis and recorder as live adapters; they are not an offline analysis clock. The deterministic analyzer reads the supplied, decoded audio data with a recorded sample rate and channel layout, computes time-indexed features and caches them. Start with master and named aligned stems, fixed-duration windows/hops expressed in samples (record estimator version/settings and window alignment), and no requirement for specialized ML services.

Required baseline:

| Input / feature | Meaning |
| --- | --- |
| Raw/interpolated waveform samples | Stereo waveform and Lissajous rendering, channel selection with explicit mono policy |
| RMS/peak envelope | Defined linear units, normalization policy, smoothing with a stable time constant and no per-render-dependent gain |
| Frequency spectrum / named band energy | Defined FFT size, window, hop, bin-to-Hz mapping and normalization; expose editable band boundaries |
| Onset and beat/cue events | Initial deterministic heuristic or imported editable markers. Estimated results labeled as estimates; not a prerequisite for precise manual choreography. |
| Lyrics and structural markers | User-supplied or imported timed text/sections, not automatically invented by the engine |

Document exact feature timestamp anchoring (e.g., center of analysis window), interpolation/nearest rules for continuous/discrete values, boundary behavior and units. All features required by a scene must be available before frame evaluation; no changing live analyser values. Feature caches include source content hashes, channel selection, offset, analyzer algorithm/version and parameters, sample rate and feature metadata. Changes invalidate the affected cache. Use an exact sample time basis and deterministic smoothing; for example, a discrete one-pole envelope coefficient `1 - exp(-dt/tau)` with validated positive `tau`, rather than an unbounded `dt/tau` increment. Honor silence, mono/stereo, short signals and non-finite data. Tests use cleared or synthetic test signals rather than copyrighted recordings, including impulses, known-level tones, stereo signals and silence.

## 7. Rendering, encoding and output

### 7.1 Render pipeline

1. Resolve a validated manifest, assets, compiled scene code/configuration and requested range.
2. Decode and analyze the source audio (or reuse a matching, versioned cache), compile timeline and cue views. Resolve fonts and other assets.
3. Initialize the chosen renderer with pinned settings and load scene code; prepare all dependencies.
4. Evaluate frame indices deterministically and capture pixels at exact output size. Support direct FFmpeg streaming or a numbered image sequence; provide a debug/export mode retaining representative frames. Fail on dropped, duplicate or noncontiguous frames. No real-time recorder substitution.
5. Encode the picture with constant frame rate and mux the selected master segment with explicit duration policy. Use FFmpeg/ffprobe; verify decoded media properties rather than trusting only exit status. Report range, duration, pixel format, codecs and audio channels/sample rate. Test clip extraction and sync with known markers.
6. Write outputs atomically or stage them then promote only on successful validation. Save a manifest and log. Report cancellation/errors, avoid stale partial results and protect existing outputs.

Default export proposal: MP4 H.264/AAC where available from the installed FFmpeg build, with a documented compatible configuration and actionable diagnostic if a required encoder is missing. Baseline PNG frame sequence and audio handling must be supported independent of a proprietary codec. Alpha export (e.g., PNG, optional suitable alpha-capable video codec), WebM/GIF and legacy ProRes 4444 support are secondary, preserving existing workflows where available and documented. GIF is for short silent previews, not full music-video delivery. Check actual license obligations/build options for any distributed FFmpeg binaries; prefer a documented separate FFmpeg installation at first. Profile presets are explicit settings, not guesses tied to a platform's changing rules:

| Preset | Dimensions (initial) | Intended frame |
| --- | --- | --- |
| landscape | 1920 × 1080 | 16:9 |
| portrait | 1080 × 1920 | 9:16 |
| square | 1080 × 1080 | 1:1 |
| draft | 960 × 540 (default landscape) | Fast visual iteration; retain project aspect where possible |

Aspect adaptation must preserve authorial intent: provide layout/view-box or authored alternate composition and an explicit scale/crop/letterbox policy; don't silently stretch content. Frame-count and audio synchronization are independent of preset. Use project fps unless an explicit override recompiles the timeline and audio mappings. Define sRGB/working/output color handling and alpha conventions; pin fonts to supplied local assets or documented reproducible fallback.

### 7.2 Render manifest and diagnostic artifacts

Each successful render emits a structured manifest alongside its media. Include schema version, project/source revision or relevant file digest, asset hashes, seed, canonical fps and dimensions, exact rendered frame range and origin, render backend/toolchain versions, feature-cache identifier, codec/settings, expected/observed frame counts and duration, output paths/hashes, warnings and elapsed work metrics. Avoid absolute paths/secrets in portable manifests. Record whether preview approximations or optional adapters were used. Failure returns an error with phase and context (scene ID/frame/asset/line where possible) and a nonzero exit; partial outputs are clearly marked and never passed off as successful. Render artifacts and cache are ignored by default; approved sources and intentionally selected outputs may be retained by the project owner through a separate publication process.

## 8. CLI and agent workflow

CLI first; the preview/galleries invoke the same validated capabilities. The following proposed CLI names and behaviors establish the contract; flags and final JSON schema should be documented and regression-tested. No dependency on an external agent tool type.

| Command | Purpose and required result |
| --- | --- |
| `videocontrol init` | Scaffold a small project with sample scene and instructions; never clobber existing files without an explicit flag. |
| `videocontrol validate [project]` | Validate manifest, timeline, assets, overlay data, scene compilation and configuration; report actionable diagnostics and exit status. |
| `videocontrol analyze [project]` | Build or reuse deterministic analysis cache for master/stems; list feature ranges and cue estimates. |
| `videocontrol preview [project]` | Launch local-only preview with seek, controls and diagnostics; use the canonical evaluator. |
| `videocontrol inspect --frame 250` or `--time 00:08.000` | Render one exact still plus resolved frame/time and scene/feature metadata. Reject out-of-range inputs and mutually exclusive time/frame flags. |
| `videocontrol storyboard --interval 5s` | Render labeled contact sheets and frame files, including exact frame/time labels; optionally accept explicit frames/scene-boundary selections. |
| `videocontrol render --from 01:20.000 --to 01:30.000` | Render a bounded clip using global semantics in §5.2; include aligned audio by default. |
| `videocontrol render --preset landscape` | Render the entire project with chosen export profile, unless a range is explicitly passed. |
| `videocontrol demo ...` | Preserve generic scenario-runner capability separately, including captions/VO, output tiers, conversion and progress. |

Support a machine-readable mode (`--json` or defined structured stdout) for validation, inspection and rendering; logs/progress to stderr or explicit event stream, output artifact paths and render metadata with stable schema. Explain cancellation, return codes and reproducible invocation in documentation. Use a deterministic default output location inside the project, with explicit override and safe collision policy. Do not require a GUI or a live network service to run tests/render from CLI.

**Example creative loop:**

1. A person supplies a cleared soundtrack/stems, creative direction and optional artwork/lyrics. The agent scaffolds a project and analyzes its audio, proposes a storyboard/timeline, and solicits creative decisions when needed.
2. The agent implements scenes in TypeScript, including original motion behavior, camera-like 2D movement, typography and musical synchronization. It can author new graphics with code or work with supplied/cleared art, and incorporate proven visual primitives.
3. The agent runs `validate`, renders selected frames around scene boundaries, changes, musical events, and a representative in-between point; reviews the visual artifacts and diagnostics. Contact sheets and clips are evidence for creative review, not just logs that claim success.
4. The agent rerenders only affected ranges during iteration. A human reviews timing, style, narrative and fidelity; the agent revises code/assets, not generation prompts.
5. On acceptance, the agent renders the full project, checks resolution/fps/duration/audio alignment, exports requested variants and records exact reproduction commands and manifest. The project remains editable in Git.

Initial authoring guide must describe adding a new scene, binding motion to a named stem feature, adding timed text, preview/inspect/range render, reproducibility restrictions, asset provenance, diagnostics and the agent's visual-review loop. A repository `AGENTS.md` should point to these contracts and require visual artifact inspection and test execution for creative changes. The tooling remains model-agnostic; no claim that all agents can visually or audibly inspect outputs without suitable available capabilities.

## 9. Existing applications and security boundaries

### 9.1 Retained applications

- **Phosphor scope:** preserve its live transport and scope modes, phosphor look and recording for interactive use. Extract the pure drawing primitives and introduce deterministic effect equivalents independently of live browser UI. Existing random grains, scratch/dust lifetimes and persistence feedback require seeded rendering or reproducible fixed-step replay; don't replace them with a lower-quality look without comparison.
- **Text overlay:** recover the separate YAML editor with live preview, validation markers and split panes. Keep overlay schema and CLI import/export behavior, move rendering to the common frame model. Retain legacy compatibility and document behavior differences (e.g., timing parsing). A drag-and-drop timeline editor is not required initially.
- **Canvas animations:** use Fabric.js-based implementations as reference assets/primitives, adapt the high-value waves, configurable pixel art, shapes and lyric motion to the frame-driven contracts. Prioritize a representative sample instead of porting every theme or storage UI. Preserve original visuals by comparing sample renders and document deliberate changes. Recover the pixel art editor later if/when it serves scene authoring. Do not copy unresolved old p5 experiments or entire Astro framework stack merely because a branch contains them.
- **Demo pipeline:** expose generic Playwright scenario definitions, real-time capture, FFmpeg conversion, caption/VO generation, progress and preview gallery. Preserve silent/captioned/scripted tier semantics, and clearly identify a real-time demo capture's approximate timing and media characteristics. Existing demo recordings may be imported as a normal clip asset, with explicit frame selection, source timestamp and audio policy. Hardware/editor-specific scenarios remain in Audiocontrol.

### 9.2 Trust model and file/process safety (mandatory)

- Treat authored TypeScript scene code and Playwright scenarios as executable, trusted local project code, comparable to running a project's build scripts. Untrusted projects require inspection or execution in an external sandbox; do not imply a browser context, TS compiler or YAML validation safely isolates arbitrary executable code. Provide a clear trust warning in docs. Never execute project code as part of merely reading an untrusted manifest; compilation/evaluation must be an intentionally invoked action on trusted sources (CLI diagnostics may statically compile). No hosted arbitrary-code service in scope.
- Treat manifests, analysis input, captions and pixel configs as data. Do not evaluate arbitrary strings with `new Function`, `eval` or string-templated code. Replace the Astro pixel-config color function strings with constrained typed mappings (input feature, scale, clamp, palette/interpolation) or move complex behavior to explicitly trusted scene TS; document conversion/unsupported fields. Validate size/range/shape of input.
- Default asset resolution is local and project-relative. Reject traversal, symlink escapes, unsupported protocols and accidental access outside allowed roots; require explicit opt-in declared external paths/assets. Validate read/write paths, names and output directories, handle symlinks and collisions deliberately. Network access from declarative assets disabled by default. Trusted code is not prevented from accessing the environment by this path policy; document that distinction.
- Run FFmpeg/ffprobe and other subprocesses with argument arrays (`spawn`/`execFile`), no shell interpolation of filenames or project-supplied strings. Handle errors, timeouts/cancellation, cleanup and escaped caption/ASS content correctly. Constrain output paths and limit diagnostic exposure of environment secrets; avoid passing secret environment to child processes unless explicitly needed.
- Preview and gallery bind only to loopback by default. Validate all route inputs, canonicalize file paths within the approved root including symlink checks, cap request sizes, and never expose arbitrary OS file opening, command execution or filesystem reads to network clients. Prevent unintended cross-origin/state-changing local requests (e.g., strict origin/host validation plus protected state-changing endpoints, no permissive CORS); disable or replace macOS-specific `open` helpers safely. Non-loopback sharing is deferred until an explicit security design is approved. Asset serving and write handlers receive negative tests (traversal, symlink, unauthorized origin, invalid path, malformed body, shell-metacharacter filenames). Run a security review before retaining process-management/gallery server APIs.

## 10. Licenses and distribution

- Proposed repository license: Apache-2.0, consistent with original root/package metadata, subject to owner confirmation and provenance audit. The original repo has an Apache-2.0 declaration but no actual top-level license text at the reviewed revision; text-overlay README says MIT and canvas-video package says ISC. Resolve these declarations with maintainers; do not unilaterally relicense third-party/uncleared work. Preserve applicable copyright and license notices and document provenance; add explicit LICENSE/NOTICE as appropriate only after confirmation. Confirm inclusion rights for fonts, artwork, demo recordings and fixtures independently of code licenses.
- Conduct an actual lockfile/dependency license inventory (including transitive dependencies and renderer/encoder distribution) before declaring the complete distribution open-source; use an allowlist or documented review gate for exceptions. Generate inventory in CI or a reproducible command. Module-level licenses may differ; do not assume ported code changes license automatically. Do not declare the core license compliance complete until verified.
- Fabric.js is MIT ([license](https://github.com/fabricjs/fabric.js/blob/master/LICENSE)); Motion Canvas is MIT ([license](https://github.com/motion-canvas/motion-canvas/blob/main/LICENSE)); Playwright is Apache-2.0 ([license](https://github.com/microsoft/playwright/blob/main/LICENSE)). FFmpeg licensing depends on build options ([FFmpeg legal and license](https://ffmpeg.org/legal.html)); verify installed/redistributed builds and codecs. Remotion has a proprietary/source-available license, not OSI open source ([terms](https://www.remotion.dev/docs/terms), [licensing](https://www.remotion.dev/docs/license/pricing)). Pin evaluated versions and check their actual terms before adoption; links are reference points, not substitute for a version-specific audit.
- No default dependency on a closed video service, paid generator, or Remotion. Legacy adapters may retain separate terms and must be isolated from the required workspace install/render path. The user/team must be informed of any optional adapter requirements. Avoid vendoring unnecessary third-party binaries.

## 11. Delivery milestones and exit criteria

Each milestone is a reviewable increment with an implementation plan, tests and source-controlled documentation. Do not implement future milestones just to pass the first gate. Keep a running migration/deferment list and make preservation of legacy functionality testable. These milestones are exit-gated, not time estimates.

### M1 — Restore a standalone tested baseline

1. Obtain maintainer approval to unarchive the repository; create the restoration branch from original history; record source revisions and migration manifest.
2. Establish workspace tooling, consistent package imports, CI, build, typecheck and tests. Inventory and resolve licenses/attribution before incorporating code into distribution; where unresolved, defer that import and record the owner decision needed.
3. Reconcile the migrated package changes; selectively recover unmerged text overlay and phosphor work using the recorded baseline. Recover generic demo pipeline and tests; eliminate direct product-editor imports and insecure gallery defaults before enabling it; use a local self-contained generic scenario for smoke tests.
4. Inventory and selectively import representative canvas-video capabilities or isolate them as prototypes for M3. Retain a migration record for the rest; no need to ship the entire Astro UI. Confirm audio/asset rights.
5. Capture pre-refactor reference stills/clips and documented smoke-test procedures for original modes (clear fixtures). Decide exact legacy Remotion retention strategy; default standalone install must not acquire proprietary required dependencies for the target open-source production path; if restoration has a legacy-only adapter, segregate it and document its separate install/CI conditions.

**Exit:** standalone checkout with documented supported toolchain and FFmpeg prerequisite runs install, build, typecheck and tests, without checking out Audiocontrol; original packages and generic demo capture functionality are present or a precisely listed maintainer-approved temporary deferral exists. All recovered tests pass (including independently rerunning video-core suite; reconcile any count change with migration); a generic demo produces documented outputs. Smoke test existing scope and overlay preview, or run isolated legacy adapter checks where approved. No source repo is deleted, no product-specific scenarios are migrated as generic dependencies. CI verifies baseline on a documented Linux environment and a macOS smoke test before first distribution (if that OS is claimed supported). Deliver migration report, known limitations and next milestone ADR/spike plan.

### M2 — Deterministic rendering foundation

1. Execute renderer spike and record the backend decision with evidence (§4.3). Freeze minimal scene, manifest, timing, asset and output contracts; implement validation and shared evaluator.
2. Implement offline master/stem analysis with caches, cue/lyric inputs, deterministic state/RNG handling and preview/seek. Support selected representative scenes and effects sufficient to demonstrate the engine.
3. Implement frame/range/full rendering, verified encoding and audio synchronization, machine-readable diagnostics and render manifests. Develop CLI tests and reproducible synthetic fixtures.

**Exit:** an original, cleared short test composition with at least two scenes, one text overlay, a seeded effect, one fixed-step stateful behavior, a continuous and a cue-based audio binding plus a synchronized soundtrack, passes timing/determinism/encoding tests (§12). Produce preview frames, out-of-order stills, a bounded clip and full MP4 with matching pre-encode frames. Fresh required installation and render path succeeds without Remotion. Publish measured performance and memory baseline; no real-time playback capture in the authored-video path.

### M3 — Creative animation toolkit and agent-first iteration

1. Adapt representative existing canvas-video and phosphor visuals; implement reusable animation/timeline/layer helpers, seeded effects, deterministic text templates and legacy import adapter. Include at least one scene built with user-authored general-purpose motion beyond the visualizer presets (original scene or art and meaningful choreographed movement).
2. Add CLI storyboard, validation, inspection and selective-render workflows; preview seeking and status. Add docs/AGENTS.md and examples, and retained text overlay editor integration using validated canonical data. Adopt pixel editor only with demonstrated value; native clip editing and full timeline editor remain deferred.
3. Validate support for wide, portrait and square compositions using explicit layout policies. Check visual quality against reference material, meaningful scene variety, and reproducibility.

**Exit:** a developer/agent can create and revise a new scene with only project files/CLI, inspect its contact sheet and range clip, and render it end to end without modifying core or manually tweening every keyframe. Existing overlay templates and selected scope/pixel effects work in the authored pipeline. Example README reproduces results in a clean checkout. Visual review of representative scenes is documented alongside automated tests; approval of artistic content remains with the human.

### M4 — First actual music-video production and release readiness

Produce a full-length music video using a rights-cleared soundtrack supplied/selected by the project owner, with a coherent human-approved creative brief, multi-scene original animation, musical cues and optional lyrics/stems. Render one or more requested aspect-ratio versions. Iterate based on the human's creative feedback and agent-inspected frames/short clips; record tooling gaps as scoped follow-up tasks.

**Exit:** human approves the produced video and the team verifies full export, reproduction and a practical end-to-end iteration loop. No ad hoc manual frame editing or hand-tweening every animation to complete the test; creative approval is not judged by technical tests alone. Document supported systems, limitations, measured render cost/iteration performance, licensing review and release checklist. After verified standalone integration, optionally migrate Audiocontrol consumers in separate PRs (no forced extraction/removal). Publishing packages, public gallery, hosted services and full timeline editor are separate owner-approved decisions.

## 12. Acceptance and verification matrix

Use tests in the package workspace (Vitest for unit/integration, Playwright browser tests for preview/demo and ffprobe for media checks). Fixtures must be cleared, small enough for CI, and pinned across comparisons. Record exact commands/results/artifact locations in each milestone PR. Target numerical thresholds below are proposed acceptance gates, not measurements of current code; if an environment or fixture requires a different threshold, record rationale and obtain approval before adjusting the gate.

| ID | Requirement / test | Expected result | Gate |
| --- | --- | --- | --- |
| R1 | Clean standalone install/build/test with frozen lockfile | No Audiocontrol checkout, no undocumented prerequisites, no failing retained tests; complete regression/migration evidence | M1 |
| R2 | Generic local scripted demo | Capture and conversion produce MP4/GIF and caption/VO artifacts for supported tiers; expected duration tolerance documented for real-time capture, not confused with deterministic export | M1 |
| R3 | Retained scope / overlay editor smoke tests | Existing live signal modes, supported overlay templates, input validation and capture produce expected reviewed reference outputs; intentional differences documented | M1/M3 |
| R4 | Migration provenance/license audit | Every import mapped to exact source and retained license; unresolved rights block distribution of that content; default authored render path free of Remotion or other proprietary required libraries | M1/M2 |
| T1 | Clock and range boundaries | Integer frame count and half-open range behavior at 24/25/30/60 and 30000/1001 fps, no long-duration accumulation drift, off-frame intervals and trim endpoints correct | M2 |
| T2 | Audio analysis fixtures | Silence finite/zero per contract; known tone and stereo samples match band/channel/window expectations with documented numerical tolerances; onset/cue time mapping and cache invalidation correct | M2 |
| T3 | Deterministic stateless/seeded frames | Exact pixel/hash match for sequential, isolated, repeated and reordered frame renders in pinned environment; changing seed changes intended effects, not timeline | M2 |
| T4 | Stateful scene seek and clip | Fixed-step replay/checkpoint yields identical target frames regardless of traversal; clip frames equal full-render source pixels prior to encoding; stale caches/checkpoints rejected | M2 |
| T5 | Preview / offline parity | Full-quality preview and offline capture of the same fixture frame at same dimensions/environment produce identical pixels; cues/lyrics/transition boundaries agree | M2 |
| T6 | Encode and sync | ffprobe confirms exact expected decoded frame count/fps/resolution; encoded duration differs from ideal timeline by no more than the expected final frame rounding plus documented codec/container effects. Known visual/audio markers align within one video frame after decode, accounting for encoder priming and sample boundary rounding. Verify both full video and non-zero-origin clip; no progressive drift. | M2 |
| T7 | Invalid project/assets/security | Invalid time/source/asset/size data fail with understandable diagnostic; traversal/symlink/origin and process argument tests pass; malformed pixel expressions are data errors, not code execution | M1/M2 |
| T8 | Headless artifact/error contract | CLI machine-readable result references existing output files, correct range and metadata; injected failed frame/encoder cancellation exits non-success, cleans partial outputs, leaves previous export intact | M2 |
| C1 | General-purpose animation authoring | Author new scene using only project code/config/assets, using paths/easing and at least two independent motion/control signals; no new core feature or per-frame manual authoring required | M3 |
| C2 | Musical choreography | Scene reacts separately to two named aligned stem features and explicit cues; lyric/title intervals correct and manually editable | M3 |
| C3 | Visual effects and layered text | Review samples with phosphor/film and creative pixel/wave primitives, verify transparent layering, transitions and typography at scene boundary and resized/preset output; document visual deltas | M3 |
| C4 | Agent feedback loop | Given project sources, agent or developer can validate, generate frame/contact sheet, edit scene, render just affected interval, inspect evidence and repeat; docs sufficient for clean reproduction | M3 |
| P1 | Real production | Human-reviewed complete music video; output verified, soundtrack sync within gate T6, project source and exact reproduction command retained; meaningful creative iteration without a keyframe-by-keyframe workflow | M4 |

Add modest CI fixtures for each deterministic gate (e.g., seconds rather than minutes at reduced resolution) and a documented manual/integration full-resolution run. Report median/peak render times and memory at draft and 1080p for representative shots and full clip; set a realistic performance budget after the spike. Do not promise realtime preview at 4K or an arbitrary throughput prior to measurement. The ability to render a short range without recording the song from the beginning is a required workflow property; deterministic replay of state may still have a computation cost. Establish a measured strategy for slow seek if identified.

## 13. Decisions, risks and open questions

| Decision / risk | Initial recommendation or mitigation | Owner / checkpoint |
| --- | --- | --- |
| Canonical repo and history | Revive Videocontrol; selective extraction rather than monorepo merge. Original history/readme restoration is deliberate. | Owner, M1 |
| Package scope, public distribution, supported systems | Proposed `@videocontrol/*`; check scope/consumer usage and toolchain. Linux/ macOS local workflow priority, document exact versions; no broad OS claim until CI. | Team/owner, M1 |
| Inconsistent licenses and asset provenance | Confirm repository licensing and third-party notices; use cleared assets; do not publish unresolved imports. | Owner/team, M1 / release |
| Default animation library and rendering adapter | Time-box spike using shared fixtures, choose on verified frame semantics, ergonomics, performance, license and portability; no mandatory Remotion. | Team, M2 ADR |
| Real-time effects do not seek cleanly | Seeded effects and deterministic simulation/replay; compare artistic appearance against reviewed references. | Team, M2/M3 |
| Music timing and analysis accuracy | Manual cues always available; label estimates, explicit units and sample-clock mapping; no assumption of perfect automatic beat/transcription. | Team/creative owner, M2 |
| Fonts/browser color and pixel differences | Pin fonts/runtime and rendering settings; separate exact same-environment gates from cross-platform tolerances. | Team, M2 |
| Preview speed, frame capture/storage cost | Measure full-resolution scenes; use bounded streaming, optional checkpoint/cache, draft mode and selective ranges; postpone distributed rendering. | Team, M2/M3 |
| Arbitrary TS and local gallery risks | Trusted-code model, strict data/path validation, protected loopback tooling, no unsafe evaluation or hosted untrusted execution. | Team, M1/M2 security review |
| Artistic success vs technical success | Use one actual music-video project with owner-selected soundtrack/style and human visual approval; do not overfit to visualizer demos. | Creative owner, M4 |

Open design questions to settle in milestone plans, rather than by speculative engineering: chosen backend and exact public scene API, exact interpolation/motion helper surface, analysis cache file format and optional algorithms, preview studio composition and editor integration, and codec/color settings for the first target platforms. Open owner decisions: canonical code license and any third-party import restrictions, package publishing strategy, which real soundtrack/visual direction will serve as the M4 brief, and when to migrate existing Audiocontrol consumers.

## 14. Definition of done and handoff

For each milestone, the team delivers a reviewable feature branch/PR with an implementation plan, a record of decisions and deviations, tests with reproducible commands, relevant sample visual artifacts and known limitations. Gate failures are addressed or explicitly deferred with owner sign-off and rationale. The initial deliverable is **M1**, not a speculative wholesale rewrite. M2 through M4 are proposed target requirements so M1's migration does not lock the project into incompatible clocks, proprietary required dependencies or app-specific architecture.

First implementation plan should enumerate the exact candidate files and dependency changes, import strategy in reviewable commits, license and unarchive approvals, baseline tests/fixtures, CLI/CI setup and explicit deferrals; include a verification checklist keyed to M1 exit and R1–R4/T7. This specification does not authorize repository unarchiving, publishing, removal of source code from Audiocontrol, or deployment before the maintainers approve those actions. No code has been modified or executed as part of the underlying source audit.
