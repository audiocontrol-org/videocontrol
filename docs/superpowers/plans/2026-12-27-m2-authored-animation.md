# M2 Authored Animation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Write an animation in TypeScript, watch it with its sound, and export it as a video whose pictures match the preview exactly.

**Architecture:** `modules/animation` draws: WebGL 2 for lit paper, Canvas 2D for letters and shapes. Visual effects are plugins: an animation lists the ones it wants, and the scope app uses one of them. `modules/render` serves one page that holds the animation. The preview plays that page, and the export steps it through time in Playwright's Chromium and sends raw pixels to ffmpeg.

**Tech Stack:** TypeScript, WebGL 2, Canvas 2D, Vite, Playwright, ffmpeg, Vitest, tsup.

**Spec:** [M2: authored animation](../specs/2026-12-27-m2-authored-animation-design.md)

## Global Constraints

- No Remotion in the root install or lockfile. No lyrics, songs, vocals or prototype pictures in this repository, including in tests, commit messages and reports.
- The prototype is in `.superpowers/m2-prototype/`, which git ignores. Read it there, and never commit from it. `ts/paper.ts` is the drawing that the owner approved.
- Never write the same logic twice. Preview and export use one drawing function. Fix duplicate findings by sharing code, never by an exclusion.
- A picture depends only on the animation, its files, its seed and the time. `Math.random`, `Date.now` and `performance.now` are banned by ESLint in `modules/animation/src` and `examples`.
- Defaults: 1920x1080, 24 pictures per second, MP4 with H.264 (`yuv420p`, BT.709) and AAC.
- Missing sound, fonts, images or words are errors that name the file. No fallbacks.
- CI holds unit tests, static checks and builds only. Tests with a browser, ffmpeg or a child process go into `pnpm test:integration`.
- Every test must be seen to fail for the thing that it names.
- Files stay under 300-500 lines. No class inheritance, `any`, `as Type` or `@ts-ignore`. `modules/animation` uses relative imports like `video-core`, because other modules read its sources directly. Elsewhere use `@/`.
- No git hooks. No AI attribution in commits. No `#` inside heredocs or quoted multi-line arguments. No `sed` for writing.
- Commit and push after every task.

## Review Focus

1. The preview tab is slow or in the background: the sound goes on, pictures are skipped, and the next picture is the one due now. (Task 6)
2. The range starts or ends between two pictures, or past the end of the animation: it is rounded to whole pictures, and a range outside the animation is an error. (Task 7)
3. Export is stopped halfway, or ffmpeg fails: an earlier file at that path is unchanged, and no partial file or browser is left. (Task 7)
4. A word list with words out of order, overlapping or without a length: an error that names the word. (Task 3)
5. A path with spaces, or an animation outside the current folder. (Task 7)

## Files

| File                                                         | Job                                            |
| ------------------------------------------------------------ | ---------------------------------------------- |
| `modules/animation/src/random.ts`                            | Seeded random numbers                          |
| `modules/animation/src/canvas/{layer,speckle}.ts`            | Moved from the scope app                       |
| `modules/animation/src/effects/{projector,warmPrint}/*`      | The two film effects, one folder each          |
| `modules/animation/src/gl/*`                                 | WebGL helpers for paper and effects            |
| `modules/animation/src/paper/{gl,shaders,grain,paper}.ts`    | Lit paper sheets                               |
| `modules/animation/src/words/{wordList,track,glow}.ts`       | Word times, position of the line, brightness   |
| `modules/animation/src/{time,loudness,animation}.ts`         | Time helpers, loudness, the animation contract |
| `modules/render/src/page/*`                                  | The page: loads an animation, draws, previews  |
| `modules/render/src/{server,browser,encode,commands,cli}.ts` | Vite, Playwright, ffmpeg, the commands         |
| `examples/crossing/*`                                        | The comparison animation                       |
| `docs/adr/0001-animation-renderer.md`                        | The decision between A and B                   |

The effects and the word track come before the comparison, unlike in the spec's order, because the comparison animation uses both. Doing them later would mean writing them twice.

---

### Task 1: Lit paper in `modules/animation`

**Files:** Create `modules/animation/{package.json,tsconfig.json,tsup.config.ts,vitest.config.ts}`, `src/index.ts`, `src/random.ts`, `src/paper/*`, tests beside them. Modify `.eslintrc.cjs`.

**Interfaces (produces):**

```ts
export type Random = () => number
/** The same seed and keys always give the same numbers. */
export function seededRandom(seed: number, ...keys: number[]): Random

export type Point = readonly [x: number, y: number]
/** x and y of both ends, then the width at each. */
export type Limb = readonly [number, number, number, number, number, number]
export type Shape = { poly: readonly Point[] } | { limbs: readonly Limb[] }
export interface Letter {
  text: string
  x: number
  y: number
  degrees: number
  light: number
}
export interface Lamp {
  x: number
  y: number
  reach: number
  power: number
  tint: Rgb
}

export interface Paper {
  /**
   * Starts a picture. Each new value of touch moves the grain of every sheet by up to
   * one pixel, as if hands had touched the paper.
   */
  begin(sky: string, lamp: Lamp, touch: number): void
  moon(radius: number, color: string): void
  sheet(shape: Shape, look: { color: string; lift: number; glow: number }): void
  letters(
    shape: Shape,
    look: { color: string; light: Rgb; font: string; size: number },
    letters: readonly Letter[]
  ): void
  readonly canvas: OffscreenCanvas
}
export function createPaper(options: {
  width: number
  height: number
  seed: number
}): Paper
```

`Rgb` is `readonly [number, number, number]`, each from 0 to 1. Positions are in a space 1280 wide, whatever the output size.

The prototype's `ts/paper.ts` lacks `touch`, because it drew single pictures. In the approved videos, `Animation.tex` in `looks/craft.py` moves each sheet's grain by -1, 0 or 1 pixel in x and y, chosen anew for each sheet and touch. Take the choice from `seededRandom(seed, sheet, touch)`. The videos touch the paper 6 times per second.

- [ ] **Step 1:** Write `random.test.ts`: the same seed and keys repeat; another seed or key differs; 10,000 numbers lie in [0, 1) with a mean within 0.02 of 0.5. Run `pnpm --filter @videocontrol/animation test`. Expected: FAIL, no module.
- [ ] **Step 2:** Implement `seededRandom` with the mixing function from the prototype's `random`, folding each key into the seed.
- [ ] **Step 3:** Port `Paper` from the prototype as `createPaper`, split into the files above, with the general WebGL helpers in `src/gl/`, because Task 2 uses them too. Keep its numbers and shaders unchanged, because the owner approved that look. Leave its `film` and the `FILM` shader for Task 2. Replace the fixed font with `look.font`. Throw a clear error when WebGL 2, `EXT_color_buffer_float` or `OES_texture_float_linear` is missing, and when the graphics context is lost.
- [ ] **Step 4:** Add the ESLint ban with `no-restricted-properties`. Check that a `Math.random()` in `modules/animation/src` fails `pnpm lint`, then remove it.
- [ ] **Step 5:** Draw the prototype's `shapes.json` with the new code from a scratch script, and compare with `ts-*-clean.png`, made again by the prototype's `shoot.mjs`. Expected: a mean difference below 1 of 255. Put the numbers in the report.
- [ ] **Step 6:** Run `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`. Commit: `feat(animation): draw lit paper sheets`.

### Task 2: Visual effects as plugins

**Files:** Create `modules/animation/src/effects/{effect.ts,index.ts}`, `effects/projector/*`, `effects/warmPrint/*`. Move `modules/phosphor-scope/src/lib/canvas` and `filmTime.ts` with their tests to `modules/animation/src`, and `lib/film` to `effects/projector`. Modify every importer in `phosphor-scope`, and its `package.json`.

**Interfaces (produces):**

```ts
/** What an effect may know about the moment. The same moment always gives the same result. */
export interface Moment {
  frame: number
  time: number
}
/** Draws the whole finished picture, with the effect, onto the target. */
export type ApplyEffect<Settings> = (
  target: CanvasRenderingContext2D,
  picture: HTMLCanvasElement,
  area: Rect,
  moment: Moment,
  settings: Settings
) => void
export interface Effect<Settings> {
  readonly name: string
  readonly defaults: Settings
  create(seed: number): ApplyEffect<Settings>
}
/** An effect with its settings, ready to be listed in an animation. */
export interface ChosenEffect {
  readonly name: string
  create(seed: number): ApplyChosen
}
export type ApplyChosen = (
  target: CanvasRenderingContext2D,
  picture: HTMLCanvasElement,
  area: Rect,
  moment: Moment
) => void
export function choose<Settings>(
  effect: Effect<Settings>,
  settings?: Partial<Settings>
): ChosenEffect

export const projector: Effect<ProjectorSettings> // the scope app's film effects
export const warmPrint: Effect<{ strength: number }> // the mockup's, 0.55 by default
```

`area` is the part of the picture that is not black: the photo in the scope app, everything in an animation. A new effect is one folder that exports one `Effect`. Nothing else in `animation` or `render` may name a particular effect. Effects may be used one after another, or not at all.

**`projector`** has the settings and defaults that the scope app has now. The end of `createPictureDrawer` (weave, overlay, vignette, flicker and color fade) moves into it, so that the scope app only puts its picture together and applies the effect. Today, scratches and dust remember the last picture and use `Math.random`, so a picture drawn alone would differ from the same one drawn in order. Replace the memory:

- **Scratches:** each picture may start one, with the chance that applies now, drawn from `seededRandom(seed, SCRATCH, frame)`. The scratches of picture `n` are those started in the pictures before it that are still alive.
- **Dust:** each of the `3 + floor(dust * 15)` places has its own endless row of particles, from `seededRandom(seed, DUST, place)`. Picture `n` shows the particle whose life covers it.
- Shape, size, life, opacity and color rules stay as they are.

**`warmPrint`** is `film` and the `FILM` shader from the prototype's `ts/paper.ts`, with its numbers unchanged, because the owner approved that look. In the mockup videos, it changes 12 times per second, so it uses `floor(time * 12)`.

The two draw different things on purpose. Where they need the same thing (random numbers, noise, layers, WebGL set-up), they share it.

- [ ] **Step 1:** Write `effects.test.ts`, with a recording fake context, for `projector`: the calls for picture 500 are the same when it is drawn alone, after 0-499, and after 900; another seed differs; over 2,000 pictures, the mean number of scratches is within 10% of the present code's rate, and the number of dust particles is always `3 + floor(dust * 15)`. For `choose`: missing settings come from the defaults, and an unknown setting does not compile. Expected: FAIL.
- [ ] **Step 2:** Move the files and implement `projector` and `choose`. The scope app takes its frame number from `filmFrameAt(timestamp)` and a new seed for each drawer. Preview and recording already share one picture source.
- [ ] **Step 3:** Break the test on purpose with one `Math.random()` in the dust, see it fail, and restore.
- [ ] **Step 4:** Implement `warmPrint`. With the scratch script of Task 1, compare three pictures with the prototype's `ts-*.png` by eye and by mean difference, with dust and scratches in other places expected. Its repeatability is tested in Task 4, because it needs a browser.
- [ ] **Step 5:** Run the root checks, then `pnpm test:integration`. Expected: all pass, with no change to a limit in a scope test.
- [ ] **Step 6:** Compare scope pictures from `main` and from this branch by eye, with every setting at its default and at its maximum. Commit: `feat(animation): make visual effects exchangeable`.

### Task 3: Words in time

**Files:** Create `modules/animation/src/words/{wordList,track,glow}.ts` and `src/time.ts`, with tests.

**Interfaces (produces):**

```ts
export interface Word {
  text: string
  start: number
  end: number
  line: number
}
export function parseWordList(json: unknown): Word[]
export interface Track {
  lettersAt(time: number, centerX: number): PlacedLetter[]
  readonly speed: number
}
export interface PlacedLetter {
  text: string
  x: number
  word: Word
}
export function createTrack(
  words: readonly Word[],
  options: { size: number; spacing: number; measure: (text: string) => number }
): Track
export function glowAt(word: Word, time: number, frameRate: number): number
export function stepped(time: number, perSecond: number): number
export function between(time: number, from: number, to: number): number // 0 to 1, clamped, eased
```

The rules come from `track` and `lyric` in the prototype's `looks/sung.py`, which the owner approved by ear and eye. Keep its speed (the median over lines), its spaces between lines, the smoothing of 0.42 s, and the fade after a word (from 0.35 s after its end, over 1.3 s, down by 0.50). `measure` keeps the module free of a canvas in unit tests.

One change: a word must light up in the picture nearest its start. So the rise from 0.44 to 1 takes 0.14 s and passes its middle at `start - 0.5 / frameRate`.

- [ ] **Step 1:** Write `wordList.test.ts`. Errors name the word and its number for: a missing or non-numeric field, `end <= start`, a start before the previous start, an overlap with the next word, a line number that goes back, empty text, an empty list.
- [ ] **Step 2:** Write `track.test.ts` with made-up words of 10 units a letter: at each word's start plus 0.12 s its middle is within 50 units of the center; the line never moves to the right; `lettersAt` gives the same result in any order of calls; two equal words get their own times.
- [ ] **Step 3:** Write `glow.test.ts`: for starts at 200 different offsets, the first picture with a glow of at least 0.72 is the one nearest the start. Write `time.test.ts` for `stepped(0.99, 12)` = 11/12, and `between` at and beyond both ends.
- [ ] **Step 4:** Run them. Expected: FAIL. Implement. Run again. Expected: PASS.
- [ ] **Step 5:** Run the root checks. Commit: `feat(animation): move and light words by their times`.

### Task 4: The animation contract, the comparison animation, and the export loop

**Files:** Create `modules/animation/src/{animation,loudness}.ts`; `modules/render/` with `src/page/{index.html,host.ts}`, `src/{server,browser,encode}.ts`; `examples/crossing/{animation.ts,words.json,package.json,make-sound.ts}`; `modules/render/e2e/pictures.test.ts` with `vitest.integration.config.ts`. Modify `pnpm-workspace.yaml` (add `examples/*`), the root `check:duplicates` (add `examples`), `test:integration` and `clean`.

**Interfaces (produces):**

```ts
export interface AnimationFiles {
  sound: string
  words?: string
  fonts: Record<string, string>
  images: Record<string, string>
}
export interface Stage {
  width: number
  height: number
  seed: number
  paper: Paper
  words: readonly Word[]
  images: Record<string, ImageBitmap>
  /** From 0 to 1, over the 0.1 s around a time. */
  loudness(time: number): number
}
export interface Animation {
  width: number
  height: number
  frameRate: number
  seconds: number
  seed: number
  files: AnimationFiles
  /** Applied in this order. An empty list leaves the picture as it is. */
  effects: readonly ChosenEffect[]
  /** Returns the function that puts a time on the paper. */
  create(stage: Stage): (time: number) => void
}
export function defineAnimation(animation: Animation): Animation

// modules/render/src/page/host.ts: the only place that finishes a picture
export interface Host {
  readonly animation: Animation
  readonly canvas: HTMLCanvasElement
  draw(frame: number): void
}
export function createHost(animation: Animation, scale: number): Promise<Host>

// Node side
export interface FrameSource {
  readonly animation: AnimationInfo
  frame(n: number): Promise<Buffer>
  close(): Promise<void>
}
export function openFrames(animationFile: string): Promise<FrameSource>
export function encode(options: {
  source: FrameSource
  soundFile: string
  first: number
  count: number
  output: string
}): Promise<void>
```

`Host.draw` calls the animation, copies the paper to a 2D canvas, and applies the animation's effects in order. It is the counterpart of `createPictureDrawer`. Fonts, images, words and sound are loaded before `createHost` resolves.

`frame(n)` copies the finished canvas, at the same size, to a second canvas made with `willReadFrequently`, reads that one with `getImageData`, and posts raw RGBA to a server on `127.0.0.1` that accepts one random token. Never read the finished canvas itself: Chrome may move a canvas that is read often from the graphics chip to the processor, which would change pixels partway through a video. The test for picture 100 therefore also draws it again after 60 others.

`encode` pipes raw pictures to ffmpeg, waits for its input to drain, and uses `scale=out_color_matrix=bt709:out_range=tv`, `libx264 -crf 18 -preset medium`, `aac -b:a 256k`, `+faststart`, and exact `-ss` and `-t` for the sound.

**The comparison animation:** 8 s; three sheets of water; a floating object of simple limbs; six made-up words over two lines; night to day between 4 and 6 s; the effect `warmPrint`; water in steps of 1/12 s and words in every picture. `make-sound.ts` writes a WAV with a quiet melody and clicks at 1, 3, 5 and 7 s, sharing the WAV writer in `phosphor-scope/e2e/helpers/wav.ts` through `test/media/wav.ts`. In the picture of each click, a disc in the corner is white, and otherwise it is black. The font is Jost from `@fontsource/jost`; confirm in the installed package that its license is OFL-1.1.

- [ ] **Step 1:** Unit tests: `loudness` of a tone at half volume is half that of one at full volume, and 0 in silence; `defineAnimation` refuses sizes that are odd or not positive, a frame rate or length that is not positive, and a length that is not a whole number of pictures.
- [ ] **Step 2:** Integration tests in `pictures.test.ts`, comparing SHA-256 of raw pictures: picture 100 alone, in order, after 150, and in a second browser are all equal; pictures 100 and 102 differ. Run this for the animation with `warmPrint`, with `projector`, with both, and with none; the four pictures all differ from each other. The page fails with the file's name when the sound, the font or the word list is missing.
- [ ] **Step 3:** Integration tests for a finished file: 192 pictures by `countFrames`; 1920x1080; each click in the decoded sound is within 1/24 s of the first picture with a white disc.
- [ ] **Step 4:** Run them. Expected: FAIL. Implement. Run again. Expected: PASS.
- [ ] **Step 5:** Break it on purpose: one unseeded number in the animation, then a sound shifted by 0.1 s. See the right test fail each time, and restore.
- [ ] **Step 6:** Add the root script `render:example`. Run it, and send the owner the video. Commit: `feat(render): export an animation to a video file`.

- [ ] **Step 7:** Take the story out of the names in `modules/animation`: `Paper.moon` becomes `Paper.glowingDisc`, and the `sky` of `Paper.begin` becomes `background`, with the names inside the module to match. No pixel may change. Search the shared modules for other names that come from a story. Commit: `refactor(animation): name things by the material, not the story`.

### Task 5: Compare with HyperFrames and decide

**Files:** Create `docs/adr/0001-animation-renderer.md`. The trial itself stays in the scratch folder.

- [ ] **Step 1:** In scratch, set `HYPERFRAMES_NO_TELEMETRY=1` and install HyperFrames at an exact version. Load the comparison animation through the same `createHost`, and call `draw` from its `hf-seek` event, whose `event.detail.time` is in seconds. Its sound goes into an `<audio>` element.
- [ ] **Step 2:** Measure both ways on the same computer, three runs each: time per picture, highest memory of all processes together, lines of our own code, and installed size.
- [ ] **Step 3:** Compare picture 100 from both, using HyperFrames' `--format png-sequence`: the same as our raw picture or not, and the same alone and in order or not. Check the clicks in its finished file.
- [ ] **Step 4:** Write the decision: context, the measurements, the choice, and what it costs. HyperFrames wins only if its pictures are exactly the same and it saves clearly more code than it adds.
- [ ] **Step 5:** Commit: `docs: decide how animations are rendered`. **If HyperFrames wins, stop and revise Tasks 6 to 8 before going on.**

### Task 6: Preview

**Files:** Create `modules/render/src/page/{preview.ts,preview.css,clock.ts}`, `clock.test.ts`, `modules/render/e2e/preview.test.ts`.

**Interfaces (produces):**

```ts
/** The picture due at a time in the sound, kept inside the animation. */
export function frameDueAt(
  seconds: number,
  animation: Pick<Animation, 'frameRate' | 'seconds'>
): number
```

The owner has agreed that the preview may show fewer pictures than the export. The sound sets the time. After each picture, the page draws the one that is due now, so it skips pictures and never falls behind. It starts at half size. A control offers full size, and the page shows the size and the pictures per second that it reaches.

Controls: play and pause (also the space bar), a time slider, one picture back and forward (arrow keys), and the time in seconds, ready to copy into a command. Saving an animation file reloads the page at the same time. An error in an animation is shown in the page with its message. Use the `frontend-design` skill, and keep the page quiet around the picture.

- [ ] **Step 1:** Write `clock.test.ts`: 0 gives 0; 82.6 at 24 gives 1982; times of exactly `n / 24` give `n` for all `n` up to 5,000; times before the start or after the end give the first or last picture.
- [ ] **Step 2:** Write `preview.test.ts`: at full size, picture 100 in the preview has the same SHA-256 as `frame(100)`; with drawing slowed to 150 ms a picture, after 3 s of playing the picture shown is within 0.25 s of the sound; the arrow keys move by one picture; an animation that throws shows its message.
- [ ] **Step 3:** Run them. Expected: FAIL. Implement. Run again. Expected: PASS.
- [ ] **Step 4:** Let the preview draw something extra, see the first test fail, and restore. Report the pictures per second at both sizes.
- [ ] **Step 5:** Commit: `feat(render): preview an animation with its sound`.

### Task 7: Commands

**Files:** Create `modules/render/src/{cli,commands,range}.ts`, `range.test.ts`, `modules/render/e2e/cli.test.ts`. Modify `modules/render/package.json` (`bin: videocontrol`).

```
videocontrol preview [animation.ts]
videocontrol frame [animation.ts] --at 82.6 --out picture.png
videocontrol render [animation.ts] [--from 62 --to 91] --out video.mp4
```

The animation is `animation.ts` in the current folder unless one is named. `render` shows how many pictures are done. It writes to a temporary file beside the output and renames it at the end.

- [ ] **Step 1:** Write `range.test.ts` for `pictureRange(animation, from?, to?): { first: number; count: number }`: no arguments give the whole animation; 1.01 to 1.99 s at 24 gives first 24 and count 24; errors for `from >= to`, negative values, values past the end, and text that is not a number.
- [ ] **Step 2:** Write `cli.test.ts`: a range of 1 s has 24 pictures and starts with the sound of that second; `frame` equals the same raw picture; a folder with a space in its name works; a missing animation, sound or ffmpeg gives status 1 and one clear message; on Ctrl+C and on an ffmpeg failure, an earlier output file is unchanged byte for byte, and no temporary file, browser or server remains.
- [ ] **Step 3:** Run them. Expected: FAIL. Implement. Run again. Expected: PASS.
- [ ] **Step 4:** Commit: `feat(render): add the videocontrol commands`.

### Task 8: Use from another repository

**Files:** Modify `scripts/check-consumer.ts`, `README.md`, `CLAUDE.md`, `.github/workflows/ci.yml` only if a build step is missing. Create `test/consumer/animation/*`, `modules/render/README.md`.

- [ ] **Step 1:** Extend `check:consumer` to pack `video-core`, `animation` and `render`, and to install all three from their files, with overrides so that they find each other. Its checks of the tarball's content now run for each package. In the test project, type-check a small animation and render 1 s of it. Expected: FAIL until both packages have a build and `publishConfig` like `video-core`.
- [ ] **Step 2:** Make it pass. The page's files must be in the `render` package.
- [ ] **Step 3:** Write the README: what an animation is, a complete small animation, how to choose effects and add one, the word list, the three commands, what must be installed (Node 22, ffmpeg, `pnpm exec playwright install chromium`), and `pnpm render:example`. In `CLAUDE.md`, add the two modules, the ban on unseeded randomness, and `createHost` as the one place that finishes a picture.
- [ ] **Step 4:** From two fresh clones at the same time, run every CI step in one, and `pnpm test:integration` with `pnpm render:example` in the other. Commit: `docs: explain how to write and render an animation`.

### Task 9: The owner's excerpts

This happens outside this repository. Ask the owner before creating a repository for the video.

- [ ] **Step 1:** Rewrite the two approved excerpts as animations that install the packed modules. The shapes and movements come from the prototype's `looks/*.py`. Put what only this video needs there, not in `modules/animation`. In that repository, keep three things apart: the style (colors, light, lettering, effects, how things move), pieces that another story could use (figures, trees, clouds, layers, animation changes), and what belongs to this video alone. The pieces take their look from the style. M3 decides from them what to share.
- [ ] **Step 2:** Show the owner the lettering in Jost beside the prototype's, and let them choose.
- [ ] **Step 3:** Render both excerpts. Compare with the prototype's videos at the times of its pictures, then ask the owner whether they look as good. Both use `warmPrint`, the effect that the owner chose.
- [ ] **Step 4:** Fix what the owner names, with a review after each round. M2 is done when the owner agrees.
