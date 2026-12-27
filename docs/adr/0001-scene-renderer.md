# 1. What renders a scene

- **Status:** proposed. By the rule set in the [design](../superpowers/specs/2026-12-27-m2-authored-animation-design.md), HyperFrames wins. It has costs that the rule does not weigh, so the owner confirms it before the plan changes.
- **Date:** 2026-12-27
- **Versions:** HyperFrames 0.10.79; Playwright 1.66.1 with its Chromium 161; Vite 5.4.21

## Context

A scene is a function that draws one picture for a time. Something has to call it for every picture, show it in a preview with its sound, and write a video file. We compared two ways:

- **Our own loop:** `modules/render`. Playwright opens the page, and raw pictures go to ffmpeg. The export exists. The preview page and the commands do not exist yet.
- **[HyperFrames](https://github.com/heygen-com/hyperframes):** an open-source tool (Apache-2.0) that steps a web page through time, with a preview and an export.

The design's rule: our own loop wins unless HyperFrames gives exactly the same pictures and saves clearly more code than it adds.

Both drew `examples/crossing` with the same `createHost`, in the same browser file, on the same graphics chip (Apple M4, 16 GB, macOS).

## Measurements

The scene has 192 pictures at 1920x1080. Each value is the mean of three runs, six for our loop. The ways took turns. The load average before a run was between 3 and 13.

|                                           | Our loop    | HyperFrames, exact (PNG files, then ffmpeg) | HyperFrames, its usual MP4 |
| ----------------------------------------- | ----------- | ------------------------------------------- | -------------------------- |
| Pictures given to the encoder             | exact       | the same, all 192                           | JPEG, not the same         |
| Time for the video                        | 21.7 s      | 40.8 s                                      | 21.6 s                     |
| Time for each picture, with the start     | 113 ms      | 212 ms                                      | 113 ms                     |
| Browsers drawing at once                  | 1           | 5                                           | 5                          |
| Highest memory, all processes             | 1.9 GB      | 2.3 GB                                      | 2.5 GB                     |
| Pictures on disk while it works           | none        | 586 MB                                      | not measured               |
| Clicks and flashes in the same picture    | all 4       | all 4                                       | all 4                      |
| Our code for export, preview and commands | about 1,200 | about 330                                   | fewer, not counted         |
| Installed packages, without the browser   | 37 MB       | 122 MB                                      | 122 MB                     |

Memory that processes share is counted more than once.

**Pictures.** HyperFrames' PNG files, its single pictures (`snapshot --at`), and the canvas in both of its previews (`play` and `preview`) have the same pixels as our raw pictures. For picture 100 this holds alone, in order and after another one. Encoded with our ffmpeg settings, its PNG files give a video whose decoded pictures equal those of ours.

**Its usual MP4 is not exact.** For MP4 it captures JPEG at quality 100. In picture 100, 87 % of the pixels differ, by 0.5 of 255 levels on average and by 45 at most. The finished file is not worse than ours (42.5 dB against 42.0 dB, and 39 % larger). It captures PNG for `--chroma-subsampling 444` (37.9 s), but many players cannot show that format. With one browser, its usual MP4 took 24.1 s and 1.5 GB.

**Code.** Lines without blanks and comments. `createHost` and the loading of files (168 lines) are needed either way and are not counted.

|          | Our loop               | HyperFrames |
| -------- | ---------------------- | ----------- |
| Export   | 663, written           | in the 330  |
| Preview  | about 350, an estimate | in the 330  |
| Commands | about 200, an estimate | in the 330  |

The 330 lines are a working trial, not a guess. It has the three commands, exact pictures, and a preview that follows a saved scene and stays at the same time. It lacks tests, strict types and polish, so expect more, perhaps 400 to 450. Even that is less than our export alone.

**Preview.** At full size it drew about 11 different pictures a second. The picture stayed within 3 ms of the sound's own time. We have no preview of our own to compare with.

**Errors.** An error in the scene, a missing sound and a missing word list each stopped the render with a message and status 1. The message for the word list did not name the file, so our code has to check that. After Ctrl+C and after a failed render, an earlier video was still there.

## What was in the way of createHost

`createHost` and `modules/render` were not changed. The trial had to work around these:

1. The page asks for files at `/scene-file?path=...`, which only our server answers. The trial replaces the module `fileUrl.ts` (1 line) when it bundles the page.
2. HyperFrames does not compile TypeScript, so we bundle the page and copy the scene's files into a folder.
3. The size must be in the HTML before the page runs. Without it, a 1920x1080 scene came out as 1080x1920. Only a browser runs a scene, so the trial opens one first to read the size.
4. Without `data-no-timeline`, each render waits 45 s for an animation timeline that a drawn scene does not have.

## Decision

**Render with HyperFrames, through its PNG files, and encode them with our own ffmpeg settings.** Both parts of the rule are met: the pictures are exactly the same, and about 330 lines replace about 1,200, of which 663 are written.

`createHost` stays the only place that finishes a picture. We do not use HyperFrames' usual MP4, because then the encoder would not get the pictures that the preview shows.

## What it costs

- **An export takes almost twice as long.** By these numbers, a video of 4 minutes takes about 20 minutes instead of 11.
- **It needs disk space:** about 18 GB for those 4 minutes, unless we render in parts.
- **Work is thrown away.** Our export is written, tested and works. What is still saved is the preview, the commands and later upkeep.
- **We depend on a young tool.** Its first version is from March 2026, and it has had more than 760 since then, several on some days. Its interface for animations is marked as experimental. We must pin the exact version and compare pictures at every update.
- **It sends usage data unless told not to.** We would set `HYPERFRAMES_NO_TELEMETRY=1` in every command.
- **Its preview is a full editor.** It has buttons for sharing, an app and an agent, which our scenes do not need. The simpler `play` has none of these.
- **It keeps state in the home folder**, and the packages take three times the space.

If the owner weighs these higher than about 870 lines, our own loop is a sound choice too: it is faster, exact without a detour, and half done.

## Not tested

- Linux and Windows. HyperFrames captures in another way on Linux.
- Scenes longer than 8 s, so the figures for 4 minutes are only multiplied.
- Sizes other than 1920x1080, a preview at half size, and scenes with images.
- Installing it as part of our package in another project.
- Its cloud rendering, Docker mode and accounts, which we do not want.
- Whether its network use is limited to usage data. Its preview pages loaded nothing from other hosts.

## When to look again

- An update of HyperFrames changes a pixel or breaks the seek event.
- It can write a normal MP4 from lossless pictures. Then our ffmpeg step can go.
- Export time or disk space gets in the way of a real video.
- The project stops, or changes its license.

## Pages used

- [HyperFrames on GitHub](https://github.com/heygen-com/hyperframes)
- [Frame adapters](https://hyperframes.heygen.com/concepts/frame-adapters)
- [Rendering](https://hyperframes.heygen.com/guides/rendering)
- [Determinism](https://hyperframes.heygen.com/concepts/determinism)
