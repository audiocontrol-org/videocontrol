# M2: authored animation

- **Status:** approved by the owner. Drawing in TypeScript was tried first, with Python as the fallback. The owner approved the TypeScript pictures, so the drawing is in TypeScript.
- **Plan:** [implementation plan](../plans/2026-12-27-m2-authored-animation.md)
- **Parent:** [direction for M2-M4](2026-12-26-videocontrol-restoration-and-programmatic-video-design.md). Where the two differ, this document wins for M2.

## What it is for

With M2, a person and a coding agent can write an animation in code, watch it with its sound, and export it as a video file that matches the preview exactly.

The need is concrete. A prototype music video in a cut paper style, lit from behind, has been drawn with throwaway scripts, and its owner approved the look, the timing and one long scene change. M2 is done well if that video can be made with videocontrol instead of those scripts.

The scope app records in real time. An authored animation does not: it is drawn picture by picture, as slowly as it needs, and no picture is ever missed.

## What the prototype showed

| The animation needs                                                        | So the tool must                                                          |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Paper sheets with shadows, grain and light through their edges             | Draw soft shadows, blurs, masks and textures at full size                 |
| Words that pass at the speed of the singing, and light up as they are sung | Take a list of words with times, and place text by it                     |
| Trees, water, clouds and words that each move at their own speed           | Let every layer move by its own rule                                      |
| A wave that turns into a shore within one shot                             | Let anything change over a stretch of time: color, light, position, shape |
| Old film effects over everything                                           | Apply a visual effect that the animation chooses                          |
| Paper that moves in small steps while words glide                          | Let a layer update less often than the video                              |

Every movement in the prototype follows from the time in the song alone. Nothing depends on the picture before it.

## Goals

1. **An animation is a function of time.** Given a time, it draws that picture, and always the same one.
2. **One renderer.** Preview and export call the same drawing function, as the repository's rules demand.
3. **Sound belongs to the animation.** The preview plays it in time, and the export contains it.
4. **Quick to revise.** One picture, a stretch of a few seconds, or the whole video can be rendered.
5. **Open source all the way.** No Remotion in the default install.

## Not in M2

- The music video itself. It gets its own repository, with its song, lyrics and animations. No lyrics, songs or recordings come here.
- Finding the word times in a recording. The prototype did it with speech models that need Python and a large download. M2 reads the finished list. Making the list may become a tool in M3.
- A visual editor or timeline.
- Styles and story pieces as shared parts. That is M3.
- Portrait and square versions of an animation. That is M3.
- Replacing Remotion in `text-overlay`.

Two things move out of M2, compared with the parent document, because nothing needs them yet: analysis of separate instrument tracks, and simulations that must replay from the start. Loudness over time stays in, as the one feature taken from the sound itself.

## What is shared, and at which level

The owner expects to make more videos that tell a story in cut paper or felt with film effects, and to build up a set of visual styles over time. More videos about waves and a beach are unlikely. So the parts are kept at four levels, and each level knows nothing about those below it in this table:

| Level                   | Examples                                                                                                                         | Where it lives              |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| Machinery and materials | Lit paper, later perhaps felt, visual effects, words timed to singing, preview, export                                           | This repository, in M2      |
| Styles                  | Which material, colors, light, lettering, effects with their settings, and how things move, such as paper in 12 steps per second | This repository, from M3 on |
| Story pieces            | Jointed figures, trees, hills, clouds, layers at different speeds, changes from one scene to the next                            | This repository, from M3 on |
| One video               | Its places, people, words and events                                                                                             | The video's own repository  |

A style says how everything looks, and a story piece says what is there. So a story piece takes its colors, light and material from the style that it is given, and never fixes them itself. Then a figure made for one video can appear in another style.

M2 builds only the first level. Styles and story pieces are first written for the owner's video, in its own repository, but apart from what only that video needs. M3 then moves the useful ones here. A shared form for styles is settled when there is a second style to test it with, because one example cannot show what differs.

For M2 this means two things. Names in the shared modules come from the material, not from a story: a glowing disc, not a moon, and a background, not a sky. And only one place outside the paper drawing knows about paper: the part that hands it to an animation and copies its picture. A second material changes that part and nothing else.

## Approaches

All three draw in a browser. Shapes and letters use Canvas 2D, like the scope app, and the lit paper uses WebGL 2, which the drawing test showed to be fast enough. The question is what drives the drawing.

|                                                                        | What it is                                                                                                               | For                                                                                                 | Against                                                                                                                                  |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **A. Our own small loop** (recommended)                                | Our code asks the animation for each picture in Chromium, which the tests already use, and passes the pictures to ffmpeg | Least to learn and depend on. The scope's drawing code fits as it is. Full control over exact times | We write and maintain the loop, the preview page and the export                                                                          |
| **B. [HyperFrames](https://github.com/heygen-com/hyperframes)**        | An open-source tool (Apache-2.0) that steps a web page through time in headless Chrome and encodes with ffmpeg           | Preview, export and sound exist already. Made for coding agents                                     | First released in 2026, so it is young. Its timing lives in HTML attributes, which suits clips more than one long drawn animation        |
| **C. [Motion Canvas](https://github.com/motion-canvas/motion-canvas)** | An MIT-licensed animation library with an editor                                                                         | Good tools for movement written in code                                                             | Its [documented export](https://motioncanvas.io/docs/rendering) runs through the editor. The newest release found was from February 2025 |

**C is dropped** for those two reasons, although the parent document asked for it to be tried.

**A and B are compared with the same animation.** That is cheap, because the drawing function is identical and only the part around it differs. A wins unless B gives the same exact pictures with clearly less code to maintain. The result is recorded in a short decision document, with measurements.

## The comparison animation

It is original and synthetic, so it can live in this repository: three sheets of water, a floating object, a line of made-up words with times, one change from night to day, film effects, and a generated melody with a click at known times.

Each approach must show:

- the same picture whether it is drawn alone, in order, or out of order
- the same picture in the preview and in the export, before encoding
- every click and its flash in the same picture of the finished file
- time and memory for each picture at 1920x1080

## Parts

| Part                      | Job                                                                                                                                                           |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `modules/animation` (new) | Time helpers, layers, paper sheets with light and shadow, the text track, and the visual effects. Draws to a canvas and knows nothing about files or browsers |
| `modules/render` (new)    | The preview page and the command line. Loads an animation, steps it through time, encodes it with its sound                                                   |
| `modules/phosphor-scope`  | Its film effects move to `modules/animation` as one of the effects, and it uses them from there                                                               |
| `modules/video-core`      | Unchanged, except for anything both sides turn out to need                                                                                                    |

**Visual effects are plugins.** An effect takes the finished picture and draws it changed. An animation lists the effects it wants, with their settings, and may use none, one, or several in order. M2 has two:

- `projector`: the scope app's film effects
- `warmPrint`: the film effects of the prototype, which the owner likes and which the music video will use

A new effect is one folder that follows the same contract, and nothing else has to change. The effects may look as different as they like, but whatever they do alike, such as random numbers and noise, they share. The scope app keeps `projector`. Choosing another effect there would need new controls, so it is not in M2.

An animation project is a folder of its own that installs these packages. It holds an animation file in TypeScript, a sound file, a word list and any images.

The word list is plain data: for each word its text, its start and end in seconds, and its line. A person can correct it by hand, which the prototype showed is needed for some short words.

Three commands cover the work:

- `videocontrol preview`: watch the animation with its sound, and jump to any time
- `videocontrol frame --at 82.6`: write one picture
- `videocontrol render --from 62 --to 91`: write a video, or the whole one without `--from` and `--to`

Missing sound, fonts, images or words stop the command with an error that names what is missing. Nothing is silently replaced. A failed or canceled export leaves an earlier file untouched.

## Defaults

- 1920x1080 at 24 frames per second, evenly spaced
- MP4 with H.264 and AAC, which YouTube and Instagram accept
- Fonts are files in the animation project, never whatever the computer has. The prototype used a font that comes with macOS, so the video will need one that may be shipped with it, or the owner's agreement to a similar one

## Done when

1. The decision between A and B is recorded, with its measurements.
2. The comparison animation renders from a fresh clone with one documented command, without Remotion.
3. A picture is identical, pixel for pixel, alone, in order, out of order, and in the preview. This holds on one computer with the pinned browser. Other computers may differ slightly.
4. A finished file has exactly the expected number of pictures, and sound and picture agree to within one of them.
5. Each word lights up in the picture nearest its time.
6. An animation can switch between the two effects by changing one line. The scope app looks the same as before, and all its tests pass.
7. Outside this repository, the owner's two approved excerpts are rebuilt with videocontrol, and the owner agrees that they look as good.

Tests follow the repository's rules: unit tests, static checks and builds in CI, and everything with a browser or an encoder in the local integration suite. Every review looks for duplicated logic.

## Risks

- **The look may be hard to match.** The prototype draws its blurs and textures in Python, which is proven to work. So the first step drew the same shapes in TypeScript and set them beside the prototype's pictures. The owner approved them. They were three still pictures, so movement is still to be judged.
- **Drawing may be slow.** Blurs at full size are expensive. In the drawing test, a picture at 1920x1080 took 58 to 124 ms, which is too slow for 24 a second. So the preview may be smaller and may show fewer pictures per second, as the owner agreed. It stays in time with the sound, and the page says what it shows. The export always has every picture at full size.
- **Building too much.** The paper style is the only look that M2 supports well. Other looks wait until a video needs them.

## Order of work

1. The prototype's own shapes drawn in TypeScript, compared by eye with the prototype (done)
2. Lit paper, the two visual effects and the text track, which the comparison animation uses
3. The comparison animation, then the decision between A and B
4. Preview page and commands
5. The owner's excerpts, in their own repository

Each step ends with something the owner can look at.
