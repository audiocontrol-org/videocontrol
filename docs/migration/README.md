# Migration record

Videocontrol was marked as archived after its modules were copied to the Audiocontrol repository. That copy never reached Audiocontrol's main branch, so this repository is the home of the code again. This page records where the restored code came from and what was left out.

- **Recovered** means the work is in this repository now.
- **Deferred** means nothing was taken, but a later milestone may use it.
- **Excluded** means it is left out on purpose.

| Source                                                              | Exact commit                                                                                                           | Disposition                  | Reason                                                                                                                                                                                                               |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `feature/text-overlay` branch: YAML editor with a live preview      | [`923d191`](https://github.com/audiocontrol-org/videocontrol/commit/923d1910546d528ef858a64001b84909adebca27)          | Recovered                    | Merged in `2166a25`, so the original commit and its author are kept.                                                                                                                                                 |
| `feature/phosphor-scope` branch: scope display and recording        | [`148bbfa`](https://github.com/audiocontrol-org/videocontrol/commit/148bbfabe39ef64bd4e727e27ea850a729a2865e)          | Recovered, without its photo | Applied as a new commit, `c75085b`. A merge would have put the photo in the history of `main`.                                                                                                                       |
| Oscilloscope photo, `oscilloscope.png`                              | Added by [`148bbfa`](https://github.com/audiocontrol-org/videocontrol/commit/148bbfabe39ef64bd4e727e27ea850a729a2865e) | Excluded                     | Its origin is unknown, so it cannot be shown to be licensed for redistribution. It remains on `origin/feature/phosphor-scope`. The scope's bezel is now an original drawing made by code, not traced from the photo. |
| Audiocontrol's copy of the modules                                  | [`6ab0d69`](https://github.com/audiocontrol-org/audiocontrol/commit/6ab0d696e15d20181e9dfc47f3927a784e8c3a67)          | Nothing to recover           | 12 of the 88 package files differ from ours: packages were renamed, and `@types/node` moved to version 22 in one of them. There are no fixes.                                                                        |
| Audiocontrol's demo-video tooling, on `feature/demo-video-gen`      | [`6ab0d69`](https://github.com/audiocontrol-org/audiocontrol/commit/6ab0d696e15d20181e9dfc47f3927a784e8c3a67)          | Deferred                     | Recording product demos is outside the current milestones (M1 to M4). The code stays on that branch, which must be kept if it is ever wanted.                                                                        |
| `oletizi/canvas-video`, main branch                                 | [`4ed499e`](https://github.com/oletizi/canvas-video/tree/4ed499e1e258323b211f8b2a040c6e1b1b51aa2b)                     | Deferred to M3               | Animation experiments, including a waves scene. Reference material for the animation toolkit.                                                                                                                        |
| `oletizi/canvas-video`, Astro branch                                | [`90827f0`](https://github.com/oletizi/canvas-video/tree/90827f0427f8c1c7ab65e45a68e99387d77028ba)                     | Deferred to M3               | Pixel art, animation themes and video presets. Reference material for the animation toolkit.                                                                                                                         |
| [`oletizi/video-control`](https://github.com/oletizi/video-control) | [`04e4098`](https://github.com/oletizi/video-control/commit/04e409888b06ffbbcf3a6b9abf42d3b3afc29bad)                  | Excluded                     | A separate copy of the text-overlay tool, under the MIT license. Nothing was taken from it, and it was not changed.                                                                                                  |

The [M1 design](../superpowers/specs/2026-12-26-m1-standalone-baseline-design.md) gives the reasons in more detail, and the [parent proposal](../superpowers/specs/2026-12-26-videocontrol-restoration-and-programmatic-video-design.md) describes the later milestones.

## Reference images

These show how the restored tools looked at the end of M1. They are for a person to compare with later versions. No test reads them.

| Image                                    | What it shows                                                   |
| ---------------------------------------- | --------------------------------------------------------------- |
| [waveform.png](reference/waveform.png)   | The oscilloscope app in waveform mode                           |
| [lissajous.png](reference/lissajous.png) | The same signal in Lissajous mode                               |
| [spectrum.png](reference/spectrum.png)   | The same signal in spectrum mode                                |
| [overlay.png](reference/overlay.png)     | A callout from text-overlay's `docs/sample.yaml`, 35 seconds in |

The scope images show a generated stereo signal: a 220 Hz tone on the left and a 330 Hz tone on the right, both at 0.8 of full scale. Noise, both flicker controls and every film effect were set to 0. The app's web fonts were blocked, as in the browser tests, so its labels use fallback fonts.

The overlay was rendered with a transparent background. It is shown here on plain gray and reduced from 1920 to 1280 pixels wide. Inter was installed on the machine that made it.
