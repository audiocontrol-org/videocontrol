# render

Shows an animated scene with its sound, and writes it to a picture or a video. The preview and the files come from the same drawing code, so what you see is what you get.

## Commands

A scene is a TypeScript file that describes what to draw at each moment. The commands use the file `scene.ts` in the current folder, unless you name another one. All times are in seconds.

**Watch a scene.** This opens the preview in your browser and follows your changes until you press Ctrl+C. With `--no-open`, it only prints the address.

```
videocontrol preview
```

**Write one picture.** You get the picture that the preview shows at that time, as a PNG file. The preview has a button that copies the time.

```
videocontrol frame --at 82.6 --out picture.png
```

**Write a video.** Without `--from` and `--to`, you get the whole scene. A picture that is only partly in the range is included.

```
videocontrol render --from 62 --to 91 --out chorus.mp4
```

`render` and `frame` write to a file with `unfinished` in its name and rename it at the end. If you press Ctrl+C or something goes wrong, an earlier file stays as it was. Progress and errors go to standard error, and the path of the finished file goes to standard output. The status is 0 after success and 1 after an error. A `frame` or `render` that you stop has the status 130 after Ctrl+C and 143 after SIGTERM. Stopping a preview is its normal end, so its status is 0.

If a step takes longer than 120 seconds, such as a single picture, the command stops and says which step it was.

To write files, the commands need [ffmpeg](https://ffmpeg.org) and the browser that Playwright installs. If one is missing, the error says how to install it.

To try them with the example scene, run `pnpm preview:example` or `pnpm render:example` in the root of this repository.
