# 1. What renders an animation

- **Status:** accepted by the owner on 2026-12-27
- **Decision:** we render with our own loop
- **Versions compared:** HyperFrames 0.10.79; Playwright 1.66.1 with its Chromium 161; Vite 5.4.21

## Context

An animation is a function that draws one picture for a time. Something has to call it for every picture, show it in a preview with its sound, and write a video file. We compared two ways:

- **Our own loop:** `modules/render`. Playwright opens the page, and raw pictures go to ffmpeg. The export exists. The preview and the commands are still to be written.
- **[HyperFrames](https://github.com/heygen-com/hyperframes):** an open-source tool (Apache-2.0) that steps a web page through time, with a preview and an export.

The rule in the [design](../superpowers/specs/2026-12-27-m2-authored-animation-design.md): our own loop wins unless HyperFrames gives exactly the same pictures and saves clearly more code than it adds.

Both drew `examples/crossing` with the same `createHost`, in the same browser file, on the same graphics chip (Apple M4, 16 GB, macOS).

## Measurements

The animation has 192 pictures at 1920x1080 and lasts 8 s. Each time and memory value is the mean of three runs, six for our loop. The ways took turns. The load average before a run was between 3 and 13.

|                                         | Our loop | HyperFrames, exact (PNG files, then our ffmpeg settings) | HyperFrames, its usual MP4 |
| --------------------------------------- | -------- | -------------------------------------------------------- | -------------------------- |
| Pictures given to the encoder           | exact    | the same, all 192                                        | JPEG, not the same         |
| Time for the video                      | 21.7 s   | 40.8 s                                                   | 21.6 s                     |
| Time for each picture, with the start   | 113 ms   | 212 ms                                                   | 113 ms                     |
| Browsers drawing at once                | 1        | 5                                                        | 5                          |
| Highest memory, all processes           | 1.9 GB   | 2.3 GB                                                   | 2.5 GB                     |
| Temporary pictures on disk              | none     | 586 MB                                                   | not measured               |
| Clicks and flashes in the same picture  | all 4    | all 4                                                    | all 4                      |
| Installed packages, without the browser | 37 MB    | 122 MB, and Playwright if we keep using it               | the same                   |

Memory that processes share is counted more than once. The time of the exact way does not include bundling the page and reading the animation's size.

**Pictures.** All 192 PNG files have the same pixels as our raw pictures. For picture 100 only, we also compared `snapshot --at` and the canvas in both previews, `play` and the Studio: the same again.

**Its usual MP4 is not exact.** It captures JPEG at quality 100. In picture 100, 87 % of the pixels differ, by 0.5 of 255 levels on average and by 45 at most. It captures PNG only for 4:4:4 video (37.9 s), which many players cannot decode, as its own help says.

**Its previews.** In `play`, at full size, it drew about 11 different pictures a second. The time that it asked for was within 3 ms of the sound's clock. That is not what the eye sees: at this rate, a picture can be about 90 ms old. The Studio shows a saved change and stays at the same time in the animation. We did not measure the Studio's speed.

## Code

Lines without blanks and comments. `createHost` and the loading of files (168 lines) are needed either way and are not counted.

|                                       | Our loop       | HyperFrames                |
| ------------------------------------- | -------------- | -------------------------- |
| Exists                                | 663, tested    | 332, a trial without tests |
| Still to be written (**estimate**)    | 450 to 600     | 400 to 550                 |
| To maintain in the end (**estimate**) | 1,100 to 1,250 | 400 to 550                 |

The trial has a preview, single pictures and a video from a part of the animation. It would have to be written again with strict types. It also lacks what `modules/render` has or needs:

- safe handling of paths outside the project folder
- errors that the animation throws outside of drawing, such as in a timer
- clear errors when encoding fails or ffmpeg is missing
- clean-up in every case, and progress during a render

So HyperFrames would save upkeep, and hardly any of the work that is left.

## Decision

**We render with our own loop.**

HyperFrames met the design's rule: its pictures are exactly the same, and by our estimates it leaves clearly less code to maintain. The recommendation was to decide against that result, because the rule left out:

- An exact export takes about twice as long.
- It needs about 586 MB of temporary pictures for 8 s of video.
- HyperFrames is young and changes quickly: [766 versions on npm](https://www.npmjs.com/package/hyperframes?activeTab=versions) between 2026-03-23 and 2026-12-27. Each update would need a comparison of pictures.
- The work that is left is about the same either way (an estimate, see above).

The owner accepted it.

## What it costs

- More code of our own to maintain: about 1,100 to 1,250 lines against 400 to 550, both estimates.
- We must write the preview ourselves.

`createHost` knows neither way, so we can still switch later. The trial needed no change to it, only this around it:

1. The page asks for files at an address that only our server answers. The trial replaced the module `fileUrl.ts`.
2. HyperFrames does not compile TypeScript, so the page has to be bundled, and the animation's files copied to a folder.
3. The size must be in the HTML before the page runs. Otherwise the 1920x1080 animation came out as 1080x1920.
4. Without `data-no-timeline`, a render waits 45 s for an animation timeline that a drawn animation does not have.

## Not tested

- Linux and Windows
- Animations longer than 8 s, other sizes, and animations with images
- A preview at half size
- Whether another web page can reach the servers that HyperFrames starts. Ours refuse that
- What HyperFrames sends over the network. We turned its usage data off
- HyperFrames as part of our package in another project

## When to look again

- HyperFrames writes a normal MP4 from lossless pictures, about as fast as our loop.
- Our loop costs more upkeep than expected.
- We need something that HyperFrames has and that would be much work for us.

## Pages used

- [HyperFrames on GitHub](https://github.com/heygen-com/hyperframes)
- [Frame adapters](https://hyperframes.heygen.com/concepts/frame-adapters)
- [Rendering](https://hyperframes.heygen.com/guides/rendering)
- [Determinism](https://hyperframes.heygen.com/concepts/determinism)
- [Versions on npm](https://www.npmjs.com/package/hyperframes?activeTab=versions), with the dates from `npm view hyperframes time`
