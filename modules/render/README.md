# render

Shows an animation with its sound, and writes it to a picture or a video. The preview and the files come from the same drawing code, so what you see is what you get.

This page explains how to write an animation in a project of your own, and how to watch and render it.

## What an animation is

An animation is a TypeScript file. It says how long the video is, which files it needs, and what the picture looks like at each moment.

The last part is a function. It gets a time in seconds and draws the picture for that time. It must draw the same picture whenever it gets the same time, and it must not depend on the picture before. That is why you can jump to any moment, render only a part, and get a video that matches the preview.

So do not write "move the boat a little further". Write where the boat is: `392 + 46 * time`.

## Make your first animation

You need:

- Node 22 and pnpm. Corepack comes with Node 22 and provides the right pnpm: run `corepack enable` once.
- [ffmpeg](https://ffmpeg.org), which also brings `ffprobe`. On macOS, `brew install ffmpeg` installs both.
- A copy of this repository, because the packages are not published to npm. You pack them into files and install those.

### 1. Pack the packages

Each video has a folder of its own, outside of this repository. Make an empty one. Then run this in the root of this repository, with the full path of your folder:

```bash pack
pnpm install
pnpm pack:modules "/path/to/my-video/packages"
```

Your folder now has five files in `packages`. Keep them together with your video, so that you can install it on another computer too. To get a newer version later, pack again and run `pnpm install` in your folder. The names of the files stay the same.

### 2. Save three files

Save these in your folder. The first one says what to install:

```json package.json
{
  "name": "my-video",
  "private": true,
  "type": "module",
  "packageManager": "pnpm@8.15.1",
  "dependencies": {
    "@fontsource/jost": "5.3.1",
    "@videocontrol/project": "file:packages/videocontrol-project.tgz",
    "@videocontrol/render": "file:packages/videocontrol-render.tgz",
    "@videocontrol/review": "file:packages/videocontrol-review.tgz",
    "@videocontrol/animation": "file:packages/videocontrol-animation.tgz"
  },
  "pnpm": {
    "overrides": {
      "@videocontrol/render>@videocontrol/animation": "file:packages/videocontrol-animation.tgz",
      "@videocontrol/video-core": "file:packages/videocontrol-video-core.tgz"
    }
  }
}
```

[`@videocontrol/project`](../project/README.md) keeps what you decide about the video, and its versions. If you work with an agent, have it run `pnpm exec videocontrol-project guide` first, or copy the folder `skill` of that package to `.claude/skills/videocontrol-project`. [`@videocontrol/review`](../review/README.md) shows the video in your browser, with its scenes, its stills and all that was agreed. The part `overrides` tells pnpm to take the packages that these need from your files too. Jost is a font with an open license, which it brings with it.

The second file holds the words and when they are sung:

```json words.json
[
  { "text": "Good", "start": 0.6, "end": 1.0, "line": 0 },
  { "text": "morning,", "start": 1.1, "end": 1.7, "line": 0 },
  { "text": "paper", "start": 2.1, "end": 2.6, "line": 1 },
  { "text": "hill", "start": 2.7, "end": 3.4, "line": 1 }
]
```

The third is the animation:

```ts animation.ts
import {
  below,
  between,
  choose,
  createMeasure,
  createTrack,
  defineAnimation,
  disc,
  letterLight,
  mixColors,
  seededRandom,
  SPACE_WIDTH,
  stepNumber,
  stepped,
  warmPrint,
  type Shape,
  type Stage,
} from '@videocontrol/animation'

const FRAME_RATE = 24
const FONT = 'Jost'
const LETTER_SIZE = 64

/** A sheet of paper whose upper edge is a row of hills. */
function hills(top: number, height: number, shift: number): Shape {
  return below((x) => top + height * Math.sin((x + shift) / 160))
}

// This part runs once, before the first picture
function create({ paper, words, loudness, frameRate, seed }: Stage) {
  const random = seededRandom(seed)
  const stars = Array.from({ length: 40 }, () =>
    disc(random() * SPACE_WIDTH, random() * 320, 2)
  )
  const measure = createMeasure(FONT, LETTER_SIZE)
  const track = createTrack(words, { size: LETTER_SIZE, spacing: 2, measure })

  // This part draws the picture for a time
  return (time: number) => {
    // Paper moves 12 times a second, like in an animation made by hand
    const t = stepped(time, 12)
    const day = between(t, 1, 3)

    paper.begin(
      mixColors('#27455a', '#a7827a', day),
      {
        x: 880,
        y: 330 - 90 * day,
        reach: 480,
        power: 0.7 + loudness(t),
        tint: [0.36, 0.28, 0.16],
      },
      stepNumber(t, 6)
    )
    paper.sheet({ limbs: stars }, { color: '#a9b4b4', lift: 0, glow: 0 })
    paper.glowingDisc(60, '#fff1d0')
    paper.sheet(hills(430, 34, 20 * t), {
      color: mixColors('#33566a', '#a07a7c', day),
      lift: 0.6,
      glow: 0.7,
    })
    paper.letters(
      hills(560, 14, 300 + 40 * t),
      {
        color: mixColors('#0b1c26', '#143440', day),
        light: [1, 0.87, 0.62],
        font: FONT,
        size: LETTER_SIZE,
      },
      // The words glide, so they use the exact time
      track.lettersAt(time, SPACE_WIDTH / 2).map((letter) => ({
        ...letter,
        y: 660,
        degrees: 0,
        light: letterLight(letter, time, frameRate),
      }))
    )
  }
}

export default defineAnimation({
  width: 1920,
  height: 1080,
  frameRate: FRAME_RATE,
  seconds: 4,
  seed: 1,
  files: {
    sound: 'song.wav',
    words: 'words.json',
    fonts: {
      [FONT]: 'node_modules/@fontsource/jost/files/jost-latin-500-normal.woff2',
    },
    images: {},
  },
  effects: [choose(warmPrint)],
  create,
})
```

### 3. Install, and add a sound

Run this in your folder. The second command makes a tone that swells four times, in the place of a song:

```bash try
pnpm install
ffmpeg -f lavfi -i "sine=frequency=220:duration=4" -af "tremolo=f=1:d=0.9" song.wav
```

A sound may be longer than the animation, but not shorter. It can be any format that Chromium can play, such as WAV or MP3.

An animation must also be a whole number of pictures long. For a song that lasts 214.33 s, write `seconds: Math.floor(214.33 * FRAME_RATE) / FRAME_RATE`.

To write files, the commands also need the browser that draws the pictures. Install it once:

```bash browser
pnpm dlx playwright@1.66.1 install chromium
```

The version matters. If a command does not find its browser, it tells you the right one.

### 4. Watch it, and render it

```bash
pnpm exec videocontrol preview
```

```bash try
pnpm exec videocontrol render --out video.mp4
```

Leave the preview open while you work. It loads again each time you save the animation, a file that it lists, or a module that it imports.

## Commands

In your project, write `pnpm exec` before each command, as above. The commands use the file `animation.ts` in the current folder, unless you name another one. All times are in seconds.

**Watch an animation.** This opens the preview in your browser and follows your changes until you press Ctrl+C. With `--no-open`, it only prints the address.

```
videocontrol preview
```

**Write one picture.** You get the picture that the preview shows at that time, as a PNG file. The preview has a button that copies the time.

```
videocontrol frame --at 82.6 --out picture.png
```

**Write a video.** Without `--from` and `--to`, you get the whole animation. A picture that is only partly in the range is included.

```
videocontrol render --from 62 --to 91 --out chorus.mp4
```

`render` and `frame` write to a file with `unfinished` in its name and rename it at the end. If you press Ctrl+C or something goes wrong, an earlier file stays as it was. An error in a picture starts with its number and its time, which you can give to `frame --at`. Progress and errors go to standard error, and the path of the finished file goes to standard output. The status is 0 after success and 1 after an error. A `frame` or `render` that you stop has the status 130 after Ctrl+C and 143 after SIGTERM. Stopping a preview is its normal end, so its status is 0.

Beside `video.mp4`, `render` writes the small file `video.mp4.json`. It says what the video was made from: the commit of the sources, the fingerprints of the sound, the other files and the lockfile, and which pictures it has. If something was not committed, `render` says so before it draws. [`videocontrol-project keep`](../project/README.md) needs this file to make a version of the video that stays.

**Only new pictures take long.** `render` and `frame` keep the sheets of each finished picture, and use them again when exactly the same ones are laid at another time or in the next video. So a video that has a new scene takes time for that scene. The effects are always drawn anew, and the file is always written in one piece. Keep `paper` the same for several pictures in a row, as in stop motion, and fewer are needed. This does not work for the press. The pictures are in `node_modules/.cache/videocontrol`, up to 10 GB for all videos of a project together, and those that were not used for longest go first. You can delete this folder at any time.

If a step takes longer than 120 seconds, such as a single picture, the command stops and says which step it was.

The README in the root of this repository lists commands that show and render an example animation.

## Files of an animation

`files` lists all that the animation loads. It needs a `sound`. `fonts` and `images` have a name for each file, and are `{}` if there are none. You can leave out `words`. The paths start at the folder of the animation's file. They may lead out of it with `../`, for example to a song that several animations share. If a file is missing, `frame` and `render` stop and name it. The preview shows the error in its page, and goes on when the file is there.

Fonts must be files too. A font that is only installed on your computer is not used, because the video would look different elsewhere. `create` gets the images by their names in `images`.

Paper cannot show an image yet. To show one anyway, keep it in a variable of your module in `create`, and draw it in [an effect of your own](#effects) in the same module, after the effect has drawn the picture. The image then lies over the whole picture, without the grain or the shadow of paper. List this effect before `warmPrint`, so that the film look covers the image too. The preview draws smaller than the video, so reckon its place and size from `target.canvas.width`.

An animation can import modules of your own, such as `./shared/trees`. Import them by relative paths, because short forms such as `@/shared/trees` do not work in an animation. Keep them inside your project: a module outside of it does not find the packages that you installed there.

Only run animations that you trust. An animation is a program, and it can load any file that you can read.

## Paper and shapes

`paper` draws sheets of paper that lie one on another, lit by a lamp from behind. Each picture starts with `paper.begin`, which sets the background and the lamp. Then lay the sheets from back to front.

Positions are always in a space that is 1280 wide, whatever the size of the video. At 1920x1080, that space is 720 high.

- A shape is either `{ poly }`, the points of an outline, or `{ limbs }`. A limb is a rounded line: `[x1, y1, x2, y2, width1, width2]`. `disc(x, y, radius)` gives a round one.
- `below(edge)` gives a sheet that covers everything under an edge, such as land or water. `edge` gets an `x` and returns the height there.
- `lift` says how far a sheet lies above the one below, which sets its shadow. `glow` says how much of the lamp shines through.
- `paper.letters` cuts letters out of a sheet and lights them from behind.
- `paper.glowingDisc` puts a round, bright sheet where the lamp is.
- The last value of `paper.begin` is a whole number. The grain of the paper moves a little each time it changes, as if hands had touched the paper.

To change something over time, use `between(time, from, to)`. It goes from 0 to 1 with a soft start and end. `stepped(time, 12)` makes things move only 12 times a second. Pictures of the same sheets are then drawn once, which makes rendering faster: pass everything that the paper shows the stepped time, also the last value of `paper.begin`.

## A printed page and glass

`press` is the other material. It prints a page of a newspaper, and parts of the picture on it can turn to leaded glass with daylight behind it. Draw each picture with the paper or with the press, not with both.

This animation prints a round window on a page, and turns it to glass from 1 s to 3 s:

```ts printed.ts
import {
  between,
  defineAnimation,
  disc,
  mixColors,
  type Area,
  type Pane,
  type Stage,
} from '@videocontrol/animation'

const FRAME_RATE = 24
const MIDDLE = { x: 640, y: 330 }

function create({ press }: Stage) {
  // Engrave here, once, what stays the same on every page
  const rules = press.engrave((pen) => {
    pen.fillRect(40, 40, 1200, 4)
    pen.fillRect(40, 640, 1200, 2)
  })

  return (time: number) => {
    const glass = between(time, 1, 3)
    // Eight panes in a ring, each with its own color
    const panes = Array.from({ length: 8 }, (_, i): Pane => {
      const angle = (i / 8) * 2 * Math.PI
      return {
        x: MIDDLE.x + 120 * Math.cos(angle),
        y: MIDDLE.y + 120 * Math.sin(angle),
        color: mixColors('#a8322c', '#e0a030', (i % 4) / 3),
        tone: 0.2 + 0.08 * i,
        glass,
        light: 1,
      }
    })
    const pane: Area = {
      shapes: [{ limbs: [disc(MIDDLE.x, MIDDLE.y, 220)] }],
      panes,
      outlined: true,
    }

    press.begin({ color: '#cfcbc2', light: 1, touch: 0 })
    press.print(rules, 0.9)
    press.picture([pane], {
      daylight: { ...MIDDLE, reach: 500, base: 0.6, clouds: 20 * time },
      ink: 1,
      spill: 0.4 * glass,
      lift: glass,
    })
  }
}

export default defineAnimation({
  width: 1920,
  height: 1080,
  frameRate: FRAME_RATE,
  seconds: 4,
  seed: 1,
  files: { sound: 'song.wav', fonts: {}, images: {} },
  effects: [],
  create,
})
```

```bash try
pnpm exec videocontrol frame printed.ts --at 2.5 --out printed.png
```

- `press.begin` starts each picture with a bare page. As with paper, a new `touch` moves its grain a little.
- `press.picture` draws areas, the later ones over the earlier ones. An area has the same shapes as paper, and at least one pane. Each place belongs to the pane whose `x` and `y` are nearest, so you say where the middles of the panes are, and their edges follow.
- In a pane, `glass` goes from 0 for print to 1 for glass. `tone` is how dark it is in print, `color` its color as glass, and `light` how much light comes through. One `press.picture` shows up to 2048 panes.
- `outlined` puts a line of ink around the panes of an area in print. `fine` makes the lead thinner, for small things.
- `daylight` is the light behind the glass. `spill` is how much color it throws on the page, and `lift` how far the glass lies above it.
- `press.engrave` keeps a drawing, such as columns of small print, and `press.print` puts it on a page. Engrave in `create`, because each engraving takes memory for good. `press.ink` prints a drawing that is made for one picture.
- `press.veil` lays a color over the page that fades out downwards, such as the dark of night.

## Words in time

The word list is a JSON file that you can write or correct by hand. Each word has:

- `text`: the word as it is shown, with its punctuation
- `start` and `end`: when it is sung, in seconds from the start of the sound
- `line`: a whole number. Words with the same number stand on one line

The words must be in the order in which they are sung, and may not overlap. If something is wrong, the error names the word.

`createTrack` puts the words on one long line that passes from right to left, so that each word is near the middle when it is sung. `letterLight` tells how bright a letter is at a time: it lights up when its word is sung, and fades near the edges of the picture. You can also place words by your own rules. `words` holds the list.

## Sound and loudness

The preview plays the sound of the animation, and the video contains it. `loudness(time)` tells how loud it is around a time, from 0 to 1. The animation above uses it for the strength of the lamp.

## Chance without surprises

Never use `Math.random()`, `Date.now()` or `performance.now()` in an animation. They give something else each time, so the preview and the video would differ, and things would jump from one picture to the next. Nothing stops you from using them, so take care.

Use `seededRandom` instead. The same seed always gives the same numbers in the same order:

- Call `seededRandom(seed)` in `create` for things that stay, like the stars above.
- Call `seededRandom(seed, n)` while you draw for things that change, where `n` is a whole number that you count from the time, such as `stepNumber(time, 12)`.

Change `seed` in the animation to get another arrangement.

## Effects

An effect takes the finished picture and draws it changed. `effects` lists those that the animation uses, in their order. The list may be empty.

- `choose(warmPrint)` looks like an old, warm film print. Its one setting is `strength`, normally 0.55.
- `choose(projector)` looks like a film in a projector. Its settings are `grain`, `weave`, `flicker`, `scratches`, `lightLeaks`, `dust` and `colorFade`, and 0 turns one off.

To change settings, add them: `choose(warmPrint, { strength: 0.3 })`.

You can write your own. An effect has a name, normal settings, and a function that gets the seed and returns what draws. It has to fill the target, and like an animation, it may depend only on the seed, the picture and the moment. This one fades in from black. Save it beside your animation:

```ts fadeFromBlack.ts
import type { Effect } from '@videocontrol/animation'

export const fadeFromBlack: Effect<{ seconds: number }> = {
  name: 'fadeFromBlack',
  defaults: { seconds: 1 },
  create: (_seed) => (target, picture, _area, moment, settings) => {
    const { width, height } = target.canvas
    const dark = Math.max(0, 1 - moment.time / settings.seconds)
    target.drawImage(picture, 0, 0, width, height)
    target.fillStyle = `rgba(0, 0, 0, ${dark})`
    target.fillRect(0, 0, width, height)
  },
}
```

Then import it in `animation.ts` and list it:

```ts
import { fadeFromBlack } from './fadeFromBlack'
```

```ts
  effects: [choose(fadeFromBlack, { seconds: 2 }), choose(warmPrint)],
```

## Find mistakes before you render

This is optional. TypeScript can check your animation for typing errors, such as a setting that does not exist. Save this file:

```json tsconfig.json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "noEmit": true,
    "types": []
  }
}
```

Then install TypeScript once, and run the last command whenever you like. It prints nothing if all is well:

```bash try
pnpm add --save-dev typescript@5.9.3
pnpm exec tsc
```

## What to share, and where

- **Drawing tools and materials**, such as paper, effects and words in time, are in this repository.
- **Styles** say how everything looks: colors, light, letters, effects and how things move.
- **Story pieces** are things that can appear in more than one story, such as trees, clouds or figures. A piece takes its colors and light from the style, so that it fits into another one.
- **One video** has its own places, people, words and events. They stay in the repository of that video, with its song.

There are no shared styles or story pieces here yet. Until there are, keep yours in your own repository, but apart from what only that one video needs. Then they are easy to share later.
