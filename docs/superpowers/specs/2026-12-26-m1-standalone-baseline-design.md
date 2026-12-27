---
title: M1 — Standalone, Installable Baseline
date: 2026-12-26
status: revised after third-party review; awaiting owner approval
parent: 2026-12-26-videocontrol-restoration-and-programmatic-video-design.md
---

# M1 — Standalone, Installable Baseline

## 1. Intent

Videocontrol is open-source tooling for making videos. It does not house the videos people make with it. Each real video lives in its own repository and installs videocontrol. The owner's first will be a music video for the song "Waves", built in a separate repository after the platform can render it.

M1 is the groundwork: the existing code builds and is tested here, without Audiocontrol, and a project outside this repository can install it. M2-M4 remain direction, described in the parent proposal.

## 2. Goals

1. A clean checkout installs, builds, typechecks, lints and passes tests using documented Node and pnpm versions. CI enforces this for static checks, builds and unit tests; integration tests run locally.
2. The unmerged phosphor-scope and text-overlay work is on the main line and works.
3. The default install contains no Remotion package.
4. A project outside the workspace can install a locally built `@videocontrol/video-core` package, typecheck against it and bundle it.
5. The license is explicit, and the origin of recovered work is recorded.

## 3. Non-goals

- Demo-video tooling: scenario runner, captions, voice-over scripts and gallery. It stays on Audiocontrol's `feature/demo-video-gen` branch.
- Importing anything from canvas-video. This includes the waves scene, which is M3 reference material.
- A renderer, scene API, project format, offline audio analysis or `videocontrol` CLI. These are M2 or later.
- Publishing to npm.
- Replacing Remotion, or rewriting text-overlay's templates.
- Making phosphor-scope's live recording deterministic.
- Changing or removing anything in Audiocontrol or `oletizi/video-control`.

**Anti-goals.** M1 has failed, even if CI is green, if:

- a real music video, song or lyrics file is committed here;
- tests pass without exercising the thing they name;
- M2 interfaces have been guessed at and built early.

## 4. What exists today

| Item | State |
| --- | --- |
| `modules/video-core` | Browser-only `AudioEngine` (Web Audio) and `VideoRecorder` (MediaRecorder). 43 tests in the source. `private`, no build script; its exports point at raw TypeScript. |
| `modules/phosphor-scope` | React 18 and Vite app. No tests. |
| `modules/text-overlay` | React 19 and Remotion 4. Twelve source files import Remotion, including all five templates. |
| `origin/feature/phosphor-scope` at `148bbfa` | One unmerged commit. Merges cleanly. Improves recording but leaves the defects below; adds an oscilloscope photo. |
| `origin/feature/text-overlay` at `923d191` | One unmerged commit. Conflicts only in `pnpm-lock.yaml`. Adds a YAML editor that previews through `@remotion/player`. |
| Audiocontrol port at `6ab0d69` | 12 of the 88 package files differ from ours: package renames, plus `@types/node` moved to 22 in phosphor-scope. **There are no fixes to recover.** |
| CI, top-level LICENSE | None. The root package and README say Apache-2.0; text-overlay's README says MIT. |

Install, typecheck, build and all 43 tests pass today on macOS; lint fails only in text-overlay. The implementation plan records the measured starting point.

Known defects to fix in M1:

- `modules/text-overlay/scripts/test-cli.ts` crashes on `__dirname` before running any check. Even without the crash it would print failures and still exit 0, and it looks for `sample.yaml` in the module root when the file is in `docs/`.
- `tsconfig.base.json` sets `allowImportingTsExtensions`, which TypeScript rejects when emitting JavaScript. A video-core build must override it.
- The README says the repository is archived and that the modules moved to Audiocontrol. They never reached Audiocontrol's main branch.
- On the phosphor-scope branch, recording silently omits the scope image if it has not finished loading. If the replacement bezel is a loaded image, recording must wait for it or fail with an error.
- On the same branch, the record button and the R key each create their own recorder but share one "recording" flag. Starting with one and stopping with the other leaves the real recorder running. The app needs a single shared recorder.
- `AudioEngine` leaves a replaced source's `onended` handler attached. The old source's late event then marks the new playback as ended. This affects ordinary seeking during playback on `main`, and on the branch it can end a recording started while audio is playing.
- `useRecording` leaves its `ended` listener registered after a manual stop.
- `VideoRecorder` accepts a new recording before the previous one has delivered its data. Both share one chunk list, so the old data can end up in the new file.
- If playback cannot start, `useRecording` has already started the recorder and leaves it running.
- Control changes made during a recording do not reach the recorded video, because the recording loop keeps the settings from when it started.
- Text-overlay's `docs/sample.yaml` uses `text:` where the schema expects `title:`, and `type:` where transitions expect `in:` and `out:`. Unknown keys are dropped silently, so the sample validates while most of its text never renders.
- The CLI's `init` command generates the same outdated `type:` transition, prints instructions for the broken `textoverlay` command, and the `templates` command documents `text` instead of `title` for four overlay types.
- The parser and editor honor an explicit project duration, but the Remotion composition replaces it with the end of the last overlay. The sample previews at 2:30 and exports at 2:15.
- The editor's production build has no entry point configured, so it looks for an `index.html` that does not exist.
- The editor loads Monaco from a third-party CDN at run time.
- The `textoverlay` command declared in text-overlay's `package.json` compiles to imports Node cannot resolve.

## 5. Approaches considered

- **A. Restore from this repository's history (chosen by the owner).** Merge the two branches here and keep text-overlay outside the pnpm workspace. Cost: text-overlay needs a separate install and CI job.
- **B. Start from Audiocontrol's port.** Requires undoing its package renames, loses this repository's commit history and contains no additional fixes.
- **C. Restore only video-core.** Smallest, but leaves the other two modules untested in git history and gives up most of the recovery goal.

## 6. Design

### 6.1 Recovering the branches

Merge the text-overlay branch with a merge commit, so its original commit and authorship survive. Regenerate the lockfile instead of hand-resolving it.

Apply the phosphor-scope branch as a new commit without `oscilloscope.png`, naming `148bbfa` as its source. Merging it would put a photo of unknown origin into `main`'s history (section 8). Work continues on `feature/programmatic-video`; its pull request targets `main`.

### 6.2 Workspace layout

```
modules/
  video-core/       in the workspace
  phosphor-scope/   in the workspace
  text-overlay/     NOT in the workspace; own lockfile, own install
```

The root `pnpm-workspace.yaml` excludes `modules/text-overlay`, and text-overlay has its own `pnpm-workspace.yaml` that makes it a separate root. The exclusion alone is not enough: with pnpm 8.15.1, a plain `pnpm install` inside an excluded directory installs the parent workspace and skips the directory itself. The nested file fixes this without anyone having to remember `--ignore-workspace`. Both behaviors were confirmed with a small test workspace. Root lint and format commands skip it because it uses a different ESLint major version. This also separates React 19 from React 18.

Text-overlay's README must give working commands for the new arrangement; its current `pnpm --filter` commands will stop working. It must also state plainly that Remotion is not open source and has its own license terms.

Text-overlay behavior in M1 (author's calls):

- The project duration has one source: the parsed project. An explicit duration wins, and an overlay or section that ends after it is a validation error rather than being cut off.
- Everything that shows YAML to a user must match the schema: `init` output, `templates` output, the sample, the README and printed instructions.
- Unknown YAML keys become validation errors instead of being dropped. Existing files with misspelled or outdated keys will now fail with a message naming the key.
- The supported CLI is the `tsx`-run `cli` script. Remove the broken `textoverlay` command and its `build:cli` script.
- Monaco is bundled, so the editor works offline.

### 6.3 Installable video-core

- Inside the workspace, packages keep importing video-core's TypeScript source, so development needs no build step.
- The packed tarball contains compiled ES modules and type declarations for all four existing entry points: `.`, `./audio`, `./recording` and `./types`. It contains the license and no test files.
- Compiled imports must resolve both in a bundler and in plain Node ESM. The source uses extensionless relative imports, so plain `tsc` output is not sufficient.
- `private: true` stays, which blocks accidental publishing but still allows packing.

**Proof.** An automated check builds and packs video-core, copies a tiny consumer project to a temporary directory outside the repository, installs the tarball, then typechecks, bundles and imports every entry point. It must fail if a workspace link is used.

### 6.4 Recording lifecycle

One recording has one owner, shared by every control that can start or stop it. Required behavior:

- Starting while audio plays restarts the audio from the beginning and records all of it.
- Ending by any route (natural end, manual stop or error) releases everything the recording acquired: audio source, event listeners, animation loop and media tracks.
- Events from an earlier source or recording never affect a later one.
- If any part of starting fails, nothing is left running and the user sees an error.
- A recording is finished only when its file is ready. Until then, starting another is refused with a clear error and the control is disabled. Recordings are not queued.

How this is structured in code is left to the builder. It should be the smallest change that meets these rules, not a general recording framework.

### 6.5 Tests

| Area | Check |
| --- | --- |
| video-core | Existing 43 tests pass. New unit tests cover `playForRecording`, a late `onended` from a replaced source (including seeking during playback), and refusing to start before the previous recording has finished. |
| phosphor-scope: display | Playwright, with film effects, CRT noise and flicker off. In each of the three modes, a generated stereo signal draws a trace clearly different from silence, and two different signals draw different traces. |
| phosphor-scope: recording | The recorded file decodes, and its audio contains the generated tone at the expected frequency. Changing mode mid-recording changes the trace in the decoded frames. The recording ends correctly on natural completion, on manual stop, and when started with the R key and stopped with the button or the reverse. A second recording after a manual stop is complete and contains nothing from the first. Starting during playback works. A forced start failure leaves nothing running. |
| text-overlay: CLI | Through the supported CLI: `init` a project, `validate` it, and `render` a short frame range. `test-cli.ts` exits non-zero on any failure. A misspelled key is rejected. |
| text-overlay: output | Stills show the sample's actual title, callout and code text. A very short ProRes render has fully transparent background pixels and opaque overlay pixels. A tiny project whose explicit duration extends past its last overlay exports exactly that many frames, and the editor reports the same duration. |
| text-overlay: editor | The production build loads without network access and marks a YAML syntax error on the right line. |
| Install isolation | In a clean checkout, a root install creates no Remotion package anywhere and nothing under `modules/text-overlay`. In another, installing and testing text-overlay works with no root install and leaves the root lockfile unchanged. `remotion` and `@remotion/*` are absent from the root lockfile. |
| Outside consumer | Section 6.3. |

Signal tests compare against silence and against a second signal, not one frame against the next: a steady tone can correctly draw a still trace. Comparisons of recorded frames allow for lossy compression. Lifecycle rules are tested at the unit level where a fake clock and recorder suffice; the browser tests confirm the main paths.

Test audio is generated by code. No recordings are committed. Reference screenshots of the three scope modes and one overlay still are kept under `docs/migration/` for later visual comparison by a person; they are not pixel-compared in CI.

### 6.6 CI

GitHub Actions on Linux, for pull requests and pushes to `main`:

- **Default job:** frozen install, root install isolation, lint, typecheck, build and unit tests.
- **Text-overlay job:** runs from a clean checkout without a root install, using its own frozen install: typecheck, lint, build, unit tests and isolation.

**CI runs no integration tests (owner's decision).** Browser, recording, rendering, CLI-process and outside-consumer tests would slow every CI run. They form a separate suite, `pnpm test:integration`, run locally on fast machines. Because CI cannot catch a break in recording or rendering, run that suite before merging any change to them.

M1 claims support only for Linux in CI and the owner's macOS setup, which is checked by hand before merge. Git hooks are not used.

### 6.7 Documentation

- **README:** remove the deprecation notice. Say what videocontrol is, that videos live in their own repositories, what works today, and how to install and test it.
- **CLAUDE.md:** add the no-videos rule and the text-overlay arrangement.
- **LICENSE:** see section 8.
- **`docs/migration/README.md`:** each source, its exact commit, and whether it was recovered, deferred or excluded. It includes the finding that Audiocontrol's port has nothing to recover, and links the `oletizi/video-control` copy.

## 7. Constraints M1 places on later milestones

- Neither `AudioEngine` nor `VideoRecorder` becomes the clock or capture path for offline rendering. They remain live-preview tools.
- The default install stays free of Remotion.
- Anything a video project needs must be available through an installable package, never by reaching into this repository's source.
- Example projects here are tiny and synthetic: generated tones and simple shapes.

## 8. Photo and license

1. **Oscilloscope photo: excluded.** The phosphor-scope branch adds a photograph of a Heathkit scope taken from the original HTML prototype. The owner does not remember its source, so it cannot be shown to be licensed for redistribution. Draw an original, unbranded bezel with a circular screen opening instead, not traced from the photo. The live display and the recording must share one definition of its geometry; the branch duplicates it.

   The photo is already public on `origin/feature/phosphor-scope`. Deleting that branch is a separate owner decision and is not part of M1.

2. **License: Apache-2.0 for the whole repository.** The owner delegated this choice. The root package and README already declare it, it is permissive, and it includes an explicit patent grant. Add a top-level LICENSE, set the `license` field in every package, and correct text-overlay's README, which says MIT. The git history shows the owner as the only author. Dependencies keep their own licenses; Remotion's is not open source.

## 9. Known limitations accepted in M1

- Editor markers appear on the relevant line, for schema errors as well as YAML syntax errors. Some unclosed quotes cannot be located exactly; the message then says so.
- Text-overlay still depends on Remotion.
- Phosphor-scope records in real time, and two recordings of the same song will not be identical.

## 10. Left to the builder

- Build tool for video-core and how the packed exports are switched from source to compiled files.
- Exact Node and pnpm versions, provided they are pinned, documented and used in CI. Today: pnpm 8.15.1, Node 18 or later declared.
- Dependency upgrades, only where needed to make a check pass or fix a known vulnerability in shipped code.
- Test file layout and the consumer project's contents.

## 11. Done when

- Every goal in section 2 is demonstrated by a CI check, by a local integration run recorded in the pull request or, for documentation and licensing, by review.
- CI is green on the pull request, and the owner has tried the scope app and overlay editor on macOS.
- The migration record and the known limitations are published in the README.
- The next step is stated: the M2 renderer comparison, using a scene with waves and a floating object so it tests what "Waves" will need.
