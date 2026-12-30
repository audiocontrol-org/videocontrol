---
title: Plugins for looks
status: draft, for the owner to approve
---

# Plugins for looks

- **Decided by the owner on 2026-12-29:** people can develop how a video looks in repositories of their own, without committing anything to videocontrol, and still use its tools and its process. videocontrol has a growing set of stock plugins. A plugin is an ordinary package that an animation imports.
- Everything else in this document is a proposal.
- **Based on:** [how we make a video together](../../workflow/principles-and-practices.md) and the [design of authored animation](2026-12-27-m2-authored-animation-design.md), whose part on what is shared at which level still holds.

## What it is for

Someone wants a video that looks like felt, ink or something nobody has thought of. They or their agent write that look in their own repository. Preview, frame, render and review work with it as with ours.

It is done well if our own newspaper look can be built outside of `modules/animation`, with nothing that others cannot use, and draws exactly the same pictures as before.

## Where we are

| Kind         | What it is                                                           | From one's own repository today                                                   |
| ------------ | -------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| **Effect**   | Changes the finished picture, such as the film look                  | Yes, with the contract `Effect`                                                   |
| **Material** | What pictures are made of: lit paper, or a printed page with glass   | **No.** `Stage` names `paper` and `press`, and the host creates exactly these two |
| **Style**    | Colors, light, letters, effects with their settings, how things move | Yes, as plain code without a contract                                             |
| **Piece**    | Something that can appear in several stories, such as trees or waves | Yes, as plain code without a contract                                             |

Besides that, the drawing tools that both materials are built with are internal, and a package cannot easily bring its own fonts and images.

## Goals

1. A material from any repository works like ours.
2. Stock plugins have no private access.
3. One command checks that a plugin draws dependably.
4. An agent can find out what a plugin is good for before it uses it.

## Not in this design

- A catalog, a search or a shop for plugins.
- Loading plugins by name from a settings file. An animation imports what it uses.
- Two materials in one picture. That is not possible today either.
- Protection from plugins that mean harm. See below.
- A contract for styles and pieces. See below.

## Ways to build it

|                          | How                                                                         | Good                                                                             | Bad                                             |
| ------------------------ | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------- |
| **A. Ordinary packages** | An animation imports a plugin. Each kind has a small contract in TypeScript | Works as effects do today. The type checker finds mistakes. Nothing new to learn | Nobody sees all plugins there are               |
| **B. A registry**        | Plugins announce themselves and are loaded by name                          | Good for browsing                                                                | Machinery that nobody needs yet                 |
| **C. An empty canvas**   | An animation draws whatever it wants                                        | Most freedom                                                                     | Everyone builds shadow, light and texture again |

**The owner chose A.** Nothing in it stands in the way of a catalog later.

## The contract for a material

```ts
/** What a material gives to an animation. Its own drawing functions come on top. */
interface MaterialTools {
  /** The picture so far: opaque, and of the size in the setting. */
  readonly canvas: OffscreenCanvas
}

interface Material<Tools extends MaterialTools> {
  readonly name: string
  /** Its own fonts and images, which the host loads before create(). */
  readonly files?: MaterialFiles
  create(setting: MaterialSetting): Tools
}

interface MaterialSetting {
  /** In pixels of the picture that is drawn, which a preview may make smaller. */
  readonly width: number
  readonly height: number
  readonly seed: number
  /** Those that the material lists in its files. */
  readonly images: Readonly<Record<string, ImageBitmap>>
  readonly turn: Turn
}

/** Lets the host know which material draws the picture. */
interface Turn {
  /** A material calls this when a picture is started with it. */
  take(): void
  /** Throws unless this material has started the picture that is being drawn. */
  check(): void
}
```

An animation names its materials and gets exactly those, with their types:

```ts
import { defineAnimation } from '@videocontrol/animation'
import { felt } from './felt'

export default defineAnimation({
  // size, length, seed, files and effects as before
  materials: { felt },
  create: ({ materials, words }) => {
    const { felt } = materials
    return (time) => {
      felt.begin('#2B3A42')
      felt.patch(/* ... */)
    }
  },
})
```

- **`paper` and `press` leave `Stage`.** An animation that uses them lists them like any other. For an existing video that is two changed lines. There is no second, old way beside it.
- **The materials that an animation lists are created before the animation is.** Today both are always there and are created at the first drawing call. With a list that is not needed.
- **Positions are in the same space for every material:** 1280 wide, whatever the size of the picture. Paper and press do this today. It belongs to the contract, because otherwise a preview would show something else than the finished video.
- **The canvas is opaque and has the full size.** The host refuses another size, and clears its own layer before each picture, so that nothing of an earlier one can shine through.
- **What the host catches today, it catches for every material:** a picture that nothing started, drawing that belongs to the picture before, and two materials in one picture. Today a wrapper around each function of `paper` and `press` does this. `Turn` takes its place, because the host cannot know the functions of a material that it has never seen.
- **The host stays the only place that finishes a picture.**

**How a turn goes,** for each picture anew:

1. The host opens the picture. No material has the turn, whatever happened before, also after an error.
2. The first `take()` gives the turn to that material. The same one may take it again, and starts its picture over. Another one is refused.
3. `check()` passes only for the material that has the turn, and only until the animation returns. Drawing is not asynchronous, so whatever comes later is refused.
4. The host closes the picture. It refuses one that nobody started, and one whose canvas has the wrong size.

A material that does not call `Turn` where it should can still draw wrongly. The public ground calls it, and the check below finds the usual mistakes. Neither proves that there are none.

### The shared drawing tools

They become public in an entry of its own, `@videocontrol/animation/drawing`. **What belongs there is whatever a stock plugin needs and cannot own itself:** borrowed layers, blur, noise, drawing with the 2D pen, running a shader, a shader with corners of one's own, reading colors, and checking numbers, shapes, areas, moments and letters. The check of letters matters to every material with writing: without it, a letter that a font lacks is taken from the fonts of the computer.

**The ground is divided first.** What a material starts from today always brings the grain of paper with it. The public ground knows nothing of paper: it has the context, the layers and `Turn`, so that a material built on it gets the checks for free. The grain becomes a tool of its own, which paper and press use. Press also borrows shapes and the outline of limbs from paper. Those become public tools as well.

A material does not have to use any of this. It has to keep the contract: its own canvas, opaque and of the full size, and `Turn`.

Making something public is a promise. Before that, each part gets a look at its name and its comments.

### Fonts and images of a plugin

A material says which files it needs, relative to its own folder, and the host loads them before it creates the material. The animation does not have to know about them. This works the same for an installed package, for a folder beside the animation and for the sample of the plugin itself.

**This is tried before anything else,** because the contract depends on it: a small material with a font and an image is packed, installed in a project outside this repository, and drawn with by preview, frame and render. Within the repository it would prove nothing, since there every file can be found.

- A missing file is an error that names it. No font of the computer takes its place.
- The names of fonts and images belong to their material, so that two materials can use the same name.
- What a plugin brings is covered by the lockfile, and so is part of a [version](2026-12-29-policies-design.md#versions).

The files of an animation stay as they are.

## Styles and pieces

They stay plain code with a convention and no contract: a piece takes its colors, light and letters from outside and never fixes them itself. There are two styles so far, by the same people, and neither was made to be exchanged. A contract now would be a guess. What they need from this design is only that they can come from a package, and they can.

## Stock plugins

Paper, press and the two film effects become packages of their own in this repository. They can use only what `@videocontrol/animation` makes public. In one repository, a file could still reach into the folder of another package, so a check that runs with the unit tests refuses such an import in a stock plugin.

`press` goes first. It is the harder one, and it shows whether the public tools are enough.

New stock plugins come from videos, not from a wish for a long list. One is added when it was used in a real video, passes the check and explains itself.

## What every plugin brings

|                                                         | What for                                                                                                                                                      |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A README                                                | What it is good for, what it is bad at, how to use it, and which settings matter. It is written for people and agents                                         |
| A sample animation, `sample/animation.ts`               | Shows it, and is what the check runs on. Every animation needs a sound, so the sample brings a made-up tone. It holds no song or words that belong to someone |
| Two or three pictures                                   | Drawn from the sample, so that they are true                                                                                                                  |
| The keyword `videocontrol-plugin` in its `package.json` | An agent sees which of the installed packages are plugins                                                                                                     |

A plugin inside the repository of a video needs none of this until it is shared.

In discovery, the agent reads what is installed and may bring it up, beside new ideas. **The song comes first:** a stock plugin is offered when it suits the song, and never because it is there.

## The check

`videocontrol check [animation.ts]` runs on the sample, or on any animation:

- The same picture comes out the same when it is drawn twice, alone, in order and in reverse order.
- It comes out the same in a new browser page.
- Drawn smaller, as a preview does, it shows the same: the full picture made smaller may differ from it only slightly. How much is found out with paper and press.
- Every picture that is tried is started, and the canvas of the material is opaque and has the full size.

It draws a number of moments spread over the animation, and says at which one something differs. It says nothing about whether a look is good, and it does not prove more than the moments that it tried.

## A plugin is code

It runs on the computer of whoever uses it, and an animation can list any file that this person can read. The check cannot see whether it means harm. So:

- The guide says plainly to install only plugins from people one trusts.
- An agent asks before it installs one.

## Versions

- A plugin names the version of `@videocontrol/animation` that it was made for as a peer dependency, so that there is one copy.
- Until there is a version 1, a change of the contract raises the second number, and the notes say what to do.
- **An approved video keeps the versions it was made with,** in its lockfile.

People elsewhere need a place to install `@videocontrol/animation` from. Today the packages are packed as files. Whether and where they are published is for the owner to decide, and this design works without it.

## Tests

- **Unit tests, also in CI:** the host with made-up materials: none started, two started, one left over from the picture before, a canvas of the wrong size. The check that stock plugins use only public parts.
- **Local tests with a browser:** paper and press draw the same pictures as before the change, byte for byte. The check finds a plugin that uses `Math.random`, one that remembers the last picture, one that places things in pixels, and one with a transparent canvas.
- **`check:consumer`** also builds a small material outside the repository from the guide, and draws with it.

## Steps

1. The contract, the host and `materials` in an animation, with paper and press still where they are. It begins with the trial of files in a packed material.
2. The ground is divided and the public drawing tools appear. `press` becomes a package. Its pictures stay the same.
3. Paper and the effects follow. The phosphor scope uses the film effect from its new place.
4. The command `check`, and the guide for plugin authors.
5. The owner's videos move to the new form, each compared with its approved version. Nothing about their pictures changes, and until then they keep the tools that they have.

## Open questions

1. **Is a look for one's own video easy enough to start?** The guide needs a small material that an agent can copy. Whether it is enough shows only when somebody else tries.
2. **Where are the packages published,** and when?
