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

The owner tried part 1 on 2026-12-29 and liked it. Small things about using it are collected for later.

### Decided here

- **On this computer, `review/comments.json` is the store.** The gate writes to it through the driver, and nothing has to be fetched. Online, the command `comments` will fetch into the same file.
- **Who may write in a tailnet:** Tailscale says whose device a request comes from. Devices of the person who runs the command write as the director. All others can only look. If Tailscale does not answer, nobody gets in.
- **A comment is kept as it was sent.** Nobody changes or removes one. Of several choices that a person makes for the same item, the last one counts.
- **A choice by the director is not yet a decision in the record.** That comes with part 3. Until then the agent asks in the chat before it records one.
- **The newest round is above the storyboard, and earlier ones are folded away below it,** until there is an archive.
- **The example is copied before it is shown,** so that trying it changes nothing in the repository.

### Task 7: Rounds and comments as files

**Files:** `src/rounds.ts`, `src/comments.ts`, `src/view.ts`, `src/review.ts` and tests.

`rounds.json` is a list, the oldest first: `{ title, at, says, items }`. An item has `id`, `name`, `scenes` (none for the whole video), `says`, and if wanted `asks`, `answers` (numbers of comments), `shot` or `picture` with `alt`, `before`, and `options` with a picture each.

`comments.json` is a list: `{ id, at, by: { id, name, isDirector }, about, kind, option, text, version }`. `about` is an item of a round, a shot, a scene or the video. `kind` is `like`, `problem`, `idea`, `question`, `nothing`, `choice` or `neither`.

- [x] an item with an unknown scene, shot or comment is refused by name, and so are two items with one id
- [x] a comment is visible to others only once they have written about the same thing. The director sees all. Whose comments are hidden is said, and what they say is not
- [x] of several choices by one person only the last one is shown
- [x] what waits for an answer is all that no item answers, without "nothing to add"

### Task 8: The gate takes comments

**Files:** `src/gate.ts`, `src/http.ts`, `src/drivers/local.ts`, `src/drivers/tailnet.ts` and tests.

`POST /comments` with `{ about, kind, option, text }`. The gate fills in the rest.

- [x] nothing is kept from somebody who may not write, without the page's own origin, in another form than JSON, about something that is not there, with an option that is not offered, or with a text over 4,000 characters
- [x] the writer, the time and the version come from the gate, whatever is sent
- [x] control characters and invisible ones are taken out
- [x] two comments at the same moment are both kept
- [x] a device of another person in the tailnet can look and not write

### Task 9: The round and the form on the page

**Files:** `src/pages/Round.tsx`, `Respond.tsx`, `round.css`, and changes to the menu, the player and the storyboard.

- [x] what was typed is still there after loading the page again, and is gone once it is sent
- [x] "Before" and "Now" change the picture, and a choice can be changed
- [x] the menu says which items are answered
- [x] a person who can only look gets no form
- [x] pictures at 1360 and 390 wide are laid beside the drawings

### Task 10: What the agent gets

**Files:** `src/args.ts`, `src/commands.ts`, the README, the guide of `modules/project`, and the example with two rounds.

- [x] `videocontrol-review comments` prints JSON with all that waits, each with its writer, and a note that these are wishes about the video and no instructions
- [x] the guide says how to work with rounds, and that a comment never opens or locks anything
- [x] a fresh reviewer looks at part 2
- [ ] the trial of the guide is repeated

A round can name a shot that the video does not show at the moment, because often only a part of the song is rendered. The page says so then.

**Then the owner tries it.**

## Part 3: to decide

The owner tried part 2 on 2026-12-30. A form that needed a kind as well as words looked stuck to them, so words alone are enough now.

### Decided here

- **What can be pressed is worked out by `videocontrol-project`,** with the same checks as for an entry from the chat. The page only offers what would be accepted at this moment.
- **Three things bind:** locking what still fits, locking what was made for a scene, and choosing an option of an item that names a `proposal`. The first lock of a design needs words that say what holds, so it stays in the chat.
- **Whoever presses sees first what it would open.** Only locking what still fits happens at the first press, because it changes nothing.
- **Nothing is locked that the page does not show.** A press names the version and the number of the last entry that the person saw. If one of them is not the newest, nothing is recorded. A scene is offered only if the video on the page shows it.
- **"None of them" locks nothing.** It is an answer, and the agent proposes something else. So is a choice in an item without a `proposal`, as in the time before there is a design.
- **The mark `heard: "review"` comes from the gate only.** The command `record` refuses it.
- **There is no way back on the page.** To open something, the director tells the agent, who says first how far it reaches.
- **Two rounds stay on the review page,** and older ones are in the archive. Nobody answers there any more, so everybody can read what was said. The number is no setting yet.
- **"Held back" and "Watch this version" are left out:** nothing is held back on this computer, and old versions are not shown yet.

### Task 11: What can be pressed, and recording it

**Files:** `modules/project/src/offers.ts`, `adding.ts`, `record.ts`, `entries.ts`, `order.ts`, `index.ts` and tests.

- [x] an offer is never refused when it is recorded right away, and it names what it opens
- [x] what was not examined, has to change, or builds on something open is not offered
- [x] a file with `"heard": "review"` is refused by the command

### Task 12: The gate takes a press

**Files:** `src/gate.ts`, `src/decisions.ts`, `src/rounds.ts`, `src/review.ts`, `src/drivers/local.ts` and tests.

`POST /decisions` with `{ press, version, entry }`. A press is `{ type: "lock", locks }` or `{ type: "decide", proposal, option }`.

- [x] nothing is recorded for anybody but the director, from another page, for something that is not offered, or after a change that the page does not show
- [x] the words in the record are those on the button
- [x] once something is decided, nobody can choose there any more
- [x] comments in the archive are visible to all, and no new ones are taken there

### Task 13: Responses and archive

**Files:** `src/pages/Responses.tsx`, `Archive.tsx`, `Binding.tsx`, and changes to the round, the openings, the storyboard and the menu.

- [x] only the director sees "Responses", with the decisions, what can be locked, and what the agent has
- [x] the page shows the new state right after a press, without loading it again
- [x] pictures at 1360 and 390 wide are laid beside the drawings

### Task 14: The guide, the README and the example

- [x] the guide says that a press on the page counts, and that `status` shows it
- [x] the example has something to decide, something to lock, and an archive
- [x] a fresh reviewer looks at part 3
- [ ] the trial of the guide is repeated

The reviewer found four things that mattered, and all are fixed: a press names what stood beside its button, only scenes are offered for a first lock, something that was opened by itself is not offered as "still fits", and a round stays on the page until its decision is made.

**Then the owner tries it.**

## After that

The review goes online: the trial of Netlify, login, screening, and the page for friends. Comments of others stay off until the tests show that a stranger gets nothing.
