# Review on This Computer Implementation Plan

**Goal:** `videocontrol-review open` shows the review of a video in the browser of the person who makes it, and they can answer there.

**Architecture:** a new package `modules/review` with three parts. The _reader_ turns the files of a video into one description of the review. The _gate_ answers every request and is the only way to anything. The _pages_ draw the description and know nothing else. The driver for this computer is the first one, and an online one takes its place later without changes to the rest.

**Tech Stack:** TypeScript, Node, React 18 with Vite for the pages, zod, ffmpeg for stills, Vitest, Playwright for the local suite.

**Spec:** [review website](../specs/2026-12-29-review-website-design.md). The pages are drawn on the canvas "Review website pages".

## In three parts, each to be tried by the owner

The owner has not used the site yet. So the first part is small, and what they say about it comes before the next one.

1. **To look at:** map, video with acts and scenes, storyboard, what is open again, foundations.
2. **To answer:** rounds, answers and comments, and handing them to the agent.
3. **To decide:** the director's page, locking from the page, and the archive.

Nothing is merged, and no pull request is made, until the owner has used it and likes it.

## Decided here, because the spec leaves it open

- **The page shows the project as it is now.** The description is made anew at each load, so a new lock or finding is there after loading the page again. Only stills are kept, in a folder that Git ignores, under the name of their version.
- **A person who works alone is the director,** as the spec says. So the local page has the director's buttons, and "Log out" is not shown.
- **What the director presses is recorded at once.** The gate writes the entry with `heard: "review"` through `modules/project`, which checks it like any other. Online, the command that fetches answers does the same. No agent copies a decision by hand.
- **Screening waits for the online part.** On this computer nobody writes but the director, whose comments need none. The command `pass-on`, which brings in the words of others, waits with it. The gate has the place for it from the start: a comment is either passed or held, and only the director's own is passed without a look.
- **One style sheet and no Tailwind.** A video can bring its own style sheet, which needs names that stay.
- **The type is Archivo,** kept in the package with its license, so that nothing is loaded from elsewhere.

## Global Constraints

- Only this computer can reach the server, and only its own page can ask it for anything.
- The gate gives out files that the description names, and no others.
- No fallbacks: a file that is missing or wrong is named, with what to do.
- Headings name things and never ask for something. The words on the pages are those of the drawings.
- "Policy" is never shown. What is locked is called locked, not settled.
- Times are in seconds of the song. The video of a part begins later, and the page has to allow for it.
- Files stay under 500 lines, and no logic is written twice.
- CI runs the unit tests only. What needs a browser, a server or ffmpeg is in the local suite.

## Review Focus

1. The video covers only part of the song, from the middle: every still, scene and jump still shows the right moment.
2. A page of another website sends a request to the local server: it gets nothing and changes nothing.
3. A path in a file of the review leads out of the project or to a file that is not listed: it is not served.
4. A project at its beginning, without scenes, a video or rounds: the page shows the map and says what is not there yet.
5. A video is played on Safari, which asks for parts of the file: it starts, and jumps to any time.

## Part 1: to look at

### Task 1: One place for what both programs need

**Files:** move `listen.ts`, `openInBrowser.ts` and the refusal of other origins in `server.ts` from `modules/render/src` to `modules/command/src`; their tests move along.

**Produces:** `listenLocally(answer)`, `forOwnPage(answer)`, `openInBrowser(url)` from `@videocontrol/command`.

- [ ] Move them, and have `modules/render` use them from there. No behavior changes.
- [ ] Unit tests of `render` and `command`, `pnpm check:duplicates`, and the integration tests of `render` pass.

### Task 2: What a review is made of

**Files:** `modules/review/{package.json,tsconfig.json,tsup.config.ts,vitest.config.ts}`, `src/files.ts`, `src/review.ts`; change `modules/project/src/versions.ts` and `src/index.ts`.

**Produces:** `describe(folder: string): Promise<Review>`, where

- `Review` has `title`, `length`, `video?`, `acts`, `scenes`, `shots`, `map`, `opened?`, `foundations`
- `Scene` has `id`, `name`, `act`, `from`, `to`, `what`, `state`, `finding?`, `rounds`
- `SceneState` is `planned | sketched | review | locked | opened`

`review.json`, `acts.json`, `shots.json` and `foundations.json` are read as the spec describes them. `modules/project` reads `shots.json` already. It gets the one shape for it, keeps name, start and end in a version, and exports the shape.

Tests, each on a small project in a temporary folder:

- [ ] each of the five states comes from the map as the table in the spec says, and "open again" wins over the others
- [ ] a scene that is no stop in the story is refused by name, and so is a stop without a scene
- [ ] a shot belongs to the scene in which it starts
- [ ] a video that begins at 60 s has its shots at the right time, and scenes outside of it have none
- [ ] `opened` holds the entry, the words that held before, the words since, and what was found for each stop
- [ ] a folder with only a record gives a map and no video
- [ ] a folder without `review.json` says to run `init`

### Task 3: Stills from the video

**Files:** `src/stills.ts`, `src/stills.test.ts`, `e2e/stills.test.ts`.

**Produces:** `stillsOf(folder, version, shots): Promise<ReadonlyMap<string, string>>`, by the name of the shot. They come from the kept copy of the version, and are made once.

- [ ] unit: the time in the video for a time of the song, also for the last picture
- [ ] local suite: a video whose pictures have different colors gives the right color for each shot, also when it begins in the middle
- [ ] local suite: a second call does not start ffmpeg

### Task 4: The gate and the driver for this computer

**Files:** `src/gate.ts`, `src/drivers/local.ts`, `src/http.ts` and tests.

**Produces:** `createGate({ login, store, review }): (request: Request) => Promise<Response>`, with `Login` and `ReviewStore` from the spec, and `localPlace(folder)`.

- [ ] nobody who is not known gets a page, a file or the description, and the answer does not name the video
- [ ] a file is given only if the description names it. `../`, an encoded `../`, a link that leads out, and a full path are refused
- [ ] a part of a video is answered with status 206 and the right bytes. A part that is not there gets 416
- [ ] if the store or the login fails, nothing is given
- [ ] private answers say `Cache-Control: no-store`
- [ ] local suite: a request with another host or origin gets 403

### Task 5: The pages

**Files:** `src/pages/` with one file for each part of a page (`Map.tsx`, `Player.tsx`, `SceneBar.tsx`, `SceneDetails.tsx`, `Storyboard.tsx`, `Opened.tsx`, `Foundations.tsx`, `Menu.tsx`), `page.css`, `player.ts`, `words.ts`.

The drawings decide how it looks, on a wide screen and on a phone. What can be worked out without a browser is in plain functions with unit tests.

- [ ] unit: the shot, the scene and the item for a time of the song; the text under each neighborhood; the order of the findings
- [ ] unit: every state has a word, a mark and a sentence, and no two marks are the same
- [ ] local suite: the video plays; a scene, a shot and "Watch in video" jump to the right time; the video leads back to its shot
- [ ] local suite: the marks of the map have names that a screen reader can say, and all of it works with the keyboard
- [ ] pictures of each page at 1360 and 390 wide are laid beside the drawings and looked at

### Task 6: The commands, the example and the guide

**Files:** `src/args.ts`, `src/commands.ts`, `src/cli.ts`, `README.md`; `examples/crossing/review/` and `examples/crossing/agreements/`; `modules/project/guide.md`; `scripts/pack-modules.ts` and `scripts/check-consumer.ts`.

**Produces:** `videocontrol-review init` and `videocontrol-review open`. `init` never replaces a file.

- [ ] `pnpm review:example` opens a small made-up review, with one scene open again
- [ ] the package works in a project outside of this repository
- [ ] the guide tells an agent when to write which file, and the trial of the guide is repeated
- [ ] a fresh reviewer looks at all of part 1

**Then the owner tries it.**

## Part 2: to answer

Planned in detail after part 1 was tried.

- `rounds.json`, the round on the page, before and now, and the choice between pictures.
- Answers and comments in the store. The gate keeps back what others wrote about an item until the person has answered it. The rule is tested with made-up people, although only one is there.
- `videocontrol-review comments` hands the agent what was written, as data with its writer.
- What was typed is kept in the browser until it is sent.

## Part 3: to decide

- The page with the responses, and the buttons that bind.
- "Lock the story again" and other locks from the page, recorded at once.
- The archive, and rounds that move there.

## After that

The review goes online: the trial of Netlify, login, screening, and the page for friends. Comments of others stay off until the tests show that a stranger gets nothing.
