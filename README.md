# Videocontrol

Videocontrol is a set of open-source tools for making videos with code, mainly music videos. It is written in TypeScript.

This repository holds the tools only. Each video lives in its own repository and installs the parts of videocontrol it needs. Please do not add songs, lyrics, recordings or finished videos here.

## What is here

| Module                                             | What it does today                                                                                                                                                                                                                                                                                  |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`modules/video-core`](modules/video-core)         | A browser library. `AudioEngine` loads, plays and analyzes audio. `VideoRecorder` records a canvas and audio to an MP4 file, or to WebM if the browser cannot record MP4. Other projects can install it.                                                                                            |
| [`modules/animation`](modules/animation)           | What an animation is drawn with: sheets of lit paper, a printed page whose parts can turn to leaded glass, letters that light up as they are sung, film effects, and helpers for time and chance.                                                                                                   |
| [`modules/render`](modules/render)                 | The command `videocontrol`. It shows an animation with its sound in your browser, and writes it to a picture or an MP4 file.                                                                                                                                                                        |
| [`modules/project`](modules/project)               | The command `videocontrol-project`. It keeps what people have agreed about a video, knows at which stage it is, and keeps a copy of every version.                                                                                                                                                  |
| [`modules/review`](modules/review)                 | The command `videocontrol-review`. It shows a video in your browser, with its scenes, its stills and all that was agreed about it.                                                                                                                                                                  |
| [`modules/phosphor-scope`](modules/phosphor-scope) | A browser app that shows an audio file on a photographed oscilloscope, as a waveform, a Lissajous figure or a spectrum. It can record the result, in real time, as an MP4 file (H.264 and AAC). Page and recording show the same 24 pictures per second, like film.                                 |
| [`modules/text-overlay`](modules/text-overlay)     | A command-line tool and a browser editor that turn a YAML file into titles, lower-thirds, callouts, code and parameter labels. It renders ProRes 4444 video, WebM video or PNG images with a transparent background, to place over other footage. It depends on Remotion, which is not open source. |

With `animation` and `render`, you can write an animated music video in code and render all of it in time with its sound. Each picture is drawn by itself, not recorded in real time, so none is missed. You write the animations yourself: there are no templates and no visual editor for them. No package is published to npm.

## Requirements

- Node 22.
- pnpm 8.15.1. Each install root names this version in the `packageManager` field of its `package.json`, and Corepack selects it from there. Corepack comes with Node 22 but is off by default. Turn it on once with `corepack enable`.
- For rendering animations and for the integration tests: `ffmpeg` and `ffprobe` on your `PATH` (`brew install ffmpeg` installs both on macOS) and Playwright's Chromium, installed below.

CI checks the code on Linux. The integration tests are run by hand on macOS. Other systems have not been tried.

## Set up

There are two separate installs. The repository root covers everything except `text-overlay`. `text-overlay` has its own dependencies and its own lockfile, so that installing the root never installs Remotion. Install only the one you need.

Start the oscilloscope app, from the repository root:

```bash
pnpm install
pnpm dev
```

Open http://localhost:5173 and drop an audio file on the page. Space plays and pauses, 1, 2 and 3 change the display, and R starts and stops a recording. The finished file is downloaded by the browser.

Start the overlay editor, also from the repository root:

```bash
cd modules/text-overlay
pnpm install
pnpm dev:editor
```

It opens http://localhost:3001/editor.html. The [text-overlay README](modules/text-overlay/README.md) describes the YAML format and the rendering commands.

## Write an animation

An animation is a TypeScript file that draws the picture for any time in a song. The example in [`examples/crossing`](examples/crossing) is a small boat on paper water. After `pnpm install`, watch it with `pnpm preview:example`, one of the commands below.

Your own video belongs in a repository of its own. [The guide](modules/render/README.md) explains how to install the packages there, with a complete small animation to start from.

## Commands

Run the first group in the repository root, and the second in `modules/text-overlay`.

| At the root                  | What it does                                                                                                |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                   | Starts the oscilloscope app                                                                                 |
| `pnpm lint`                  | Lints everything except `text-overlay`                                                                      |
| `pnpm typecheck`             | Checks types                                                                                                |
| `pnpm build`                 | Builds all modules except `text-overlay`                                                                    |
| `pnpm test`                  | Runs the unit tests                                                                                         |
| `pnpm test:integration`      | Runs the integration tests                                                                                  |
| `pnpm check:consumer`        | Checks that other projects can install and use the packages                                                 |
| `pnpm pack:modules <folder>` | Packs `video-core`, `animation`, `render` and `project` for another project. The folder needs its full path |
| `pnpm preview:example`       | Shows the example animation in your browser, until Ctrl+C                                                   |
| `pnpm review:example`        | Renders the example, and shows its review in your browser, until Ctrl+C                                     |
| `pnpm render:example`        | Writes the example animation to `examples/crossing/crossing.mp4`                                            |
| `pnpm check:isolation`       | Checks that the root install contains no Remotion package                                                   |

| In `modules/text-overlay` | What it does                                               |
| ------------------------- | ---------------------------------------------------------- |
| `pnpm dev:editor`         | Starts the YAML editor with a live preview                 |
| `pnpm dev`                | Starts Remotion Studio                                     |
| `pnpm cli --help`         | Lists the commands that create, check and render a project |
| `pnpm lint`               | Lints and checks types                                     |
| `pnpm build:editor`       | Builds the editor                                          |
| `pnpm test`               | Runs the unit tests                                        |
| `pnpm test:integration`   | Runs the integration tests                                 |

`pnpm check:isolation` is meant for a clean checkout. It fails if `text-overlay` has been installed in the same checkout, even when nothing is wrong. Use a fresh clone.

## Tests

**`pnpm test`** runs unit tests only. It never starts a browser or a render. Run it while you work.

- At the root, it covers audio playback and analysis, recording sessions, the recording controls, keyboard shortcuts, the layout of the scope, and the parts of animations and of their commands that need no browser.
- In `text-overlay`, it covers reading and checking YAML, frame ranges, transitions, error positions and syntax highlighting.

**`pnpm test:integration`** starts real browsers, renders and processes, and is slower.

- At the root, it packs `video-core`, `animation`, `render`, `project` and `review`, installs them in temporary projects outside the repository and renders animations there, one of them from the text of the guide. It then runs the oscilloscope app in Chromium, compares what it draws for different signals, decodes the files it records, and compares them with what the page showed. Finally, it draws, previews and renders animations, and checks pictures, sound and errors.
- In `text-overlay`, it runs the command-line tool, renders short videos and checks their length, text and transparency, then runs the editor in Chromium and compares its preview with a render.

CI runs the static checks, builds and unit tests, but no integration tests. **Run both integration suites before merging a change to recording, rendering or packaging**, because CI cannot notice if one of these breaks.

Install Chromium for the browser tests once, from the repository root after `pnpm install`:

```bash
pnpm --filter @videocontrol/render exec playwright install chromium
```

Or from `modules/text-overlay`, if that is the only part you installed:

```bash
pnpm exec playwright install chromium
```

Both suites use the same browser. Some integration tests need network access: the check of the packages installs small projects from npm, and the first render downloads a browser for Remotion.

## Use video-core in another project

Pack it from this repository, after `pnpm install` at the root. Replace `/path/to/your-project` with a directory that exists:

```bash
cd modules/video-core
pnpm pack --pack-destination /path/to/your-project
```

This builds the package and writes `videocontrol-video-core-0.1.0.tgz`. Install that file in your project:

```bash
cd /path/to/your-project
pnpm add ./videocontrol-video-core-0.1.0.tgz
```

Then import it in code that runs in a browser:

```ts
import { AudioEngine } from '@videocontrol/video-core'

const engine = new AudioEngine()

export async function playFile(file: File): Promise<void> {
  await engine.loadFile(file)
  engine.play()
}
```

The package also has the entry points `@videocontrol/video-core/audio`, `/recording` and `/types`. It contains compiled ES modules and type declarations.

## Known limitations

Oscilloscope app:

- It records in real time. Two recordings of the same audio are not identical, and a machine that cannot draw 24 pictures per second records fewer frames. The recording still has the right length.
- A browser that cannot record MP4 records WebM, which Instagram does not accept. The app says so when the recording starts and when it is saved.
- In Chrome, a minute of recording takes about 73 MB.
- A recording has 24 frames per second on average, but they are not evenly spaced. Each frame is recorded when the page draws it, so on a 60 Hz display the gaps alternate between about 33 and 50 ms. Video editors see a variable frame rate, and some convert such a file when they import it.
- It goes on recording while its tab is hidden or its window is covered. This was checked in Chrome on macOS only. If a browser still pauses the drawing, the app says from when to when the picture stood still.
- If you choose two audio files in quick succession, the first one can end up loaded.

Text overlays:

- `text-overlay` still depends on Remotion.
- The editor marks each error on the relevant line. Some unclosed quotes cannot be located exactly, and then the message says so.
- `sections` appear only on lower-thirds. Other overlay types accept them and show nothing. A section's own `out` time has no effect: all sections disappear with their overlay.
- `font`, `defaults.font`, `showLineNumbers`, `theme.primary` and the `color` of a code overlay are accepted but have no effect.
- A title is always centered and ignores `position`. A callout takes only `[x, y]`, and a named position such as `center` is an error.
- The templates ask for the fonts Inter and JetBrains Mono, which are not included. Where they are not installed, the text uses another font.
- Theme colors are not checked. A missing quote in one can still load without an error, and give a wrong color.

## Where the code came from

The [migration record](docs/migration/README.md) lists each source and what was done with it. The [design for this stage](docs/superpowers/specs/2026-12-26-m1-standalone-baseline-design.md) explains the choices and what comes next.

## License

Videocontrol is licensed under [Apache-2.0](LICENSE).

The oscilloscope's frame in `modules/phosphor-scope` is a photo by the project's author, under the same license.

`modules/text-overlay` depends on [Remotion](https://www.remotion.dev), which is not open source. Its [license](https://www.remotion.dev/docs/license) requires some companies to buy one. Read it before you use that module. The other modules do not use Remotion.
