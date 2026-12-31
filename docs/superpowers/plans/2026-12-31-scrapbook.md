# Scrapbook Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** planned. Nothing is built.

**Goal:** each video has a scrapbook for films, pictures, sounds and notes that are not part of it, and a round can ask about them.

**Architecture:** `review/scrapbook.json` lists the scraps, and `describe` reads it into the review like everything else. A new file, `src/scraps.ts`, holds who may see which scrap. The gate asks it for the description, for files and for comments, and `publish` asks it for what to send. A round names a scrap by its id.

**Tech Stack:** TypeScript, zod, React 18, ffmpeg and ffprobe for films, Vitest, Playwright for the local suite.

**Spec:** [scrapbook](../specs/2026-12-31-scrapbook-design.md). The pages are drawn on the canvas "Scrapbook page", which the owner approved on 2026-12-31.

## In three parts

Each part ends with something the owner can judge.

| Part              | Tasks  | What there is at the end                                                      |
| ----------------- | ------ | ----------------------------------------------------------------------------- |
| **1. The page**   | 1 to 5 | The four looks play in the scrapbook of the current video, on a phone as well |
| **2. In a round** | 6      | A round asks about films, and somebody chooses one of them                    |
| **3. For guests** | 7 to 9 | The director shows scraps to guests. Online there is only what guests may see |

Until part 3 is done, `publish` leaves the whole scrapbook out, and refuses a round that shows a scrap.

## Decided here, because the spec leaves it open

- **Hidden scraps are held back on this computer too.** With `--tailnet`, devices of other people can look. So whoever is not the director gets the same as a guest online, from the same function.
- **"In a round" is worked out and never written down.** A scrap that any round names is seen by guests. `shown` in the list is only what the director pressed.
- **"Show to guests" is there only on the director's own computer and devices.** Online the hidden ones are not there to be shown. What was pressed holds online after the next `publish`, and the page says so when it is pressed.
- **A scrap has an id that never changes,** made from its name by `scrap`, with a number behind it if it is taken. An id that was used is not used again: comments keep it.
- **A missing file is a state of a scrap.** A guest does not see a scrap without its file, and is not told of it. `publish` refuses if a round shows one, and names it.
- **A film needs a picture before it plays.** `scrap` takes it from the middle of the film. It can be another moment with `--still 29`.
- **The chosen one is not marked in the scrapbook itself.** A design in `foundations.json` can name a scrap instead of a picture. Then its fate is known, and the yellow ring follows from it. So nothing is written in two places.
- **Films are played by what is there:** `useFilm` in `src/film`. It is given a strip below the picture as a second form. What starts a film pauses the others.

## Global Constraints

- The scrapbook changes nothing in the record, on the map, in the stage or in any lock. `modules/project` is not touched, except for its guide.
- All words on the pages are those of the drawing. "Policy" is never said.
- The gate runs without Node. `src/scraps.ts` may not import it, and `src/bundle.test.ts` checks that.
- Files stay below 300 to 500 lines. `gate.ts` and `review.ts` are near 300: new logic goes into files of its own.
- Relative rules hold as before: `@/` imports, no `any`, no `as Type`, no fallbacks. Nothing is written twice, and `pnpm check:duplicates` passes.
- Every test is seen to fail first. Tests that start ffmpeg or a browser are in `e2e` and never run in CI.
- Nothing of a real video goes into this repository. Tests use made-up colors and tones.
- No AI attribution in commits.

## Review Focus

- **A guest who guesses the address of a hidden scrap,** here or online. The answer is the same as for one that does not exist. Tasks 3 and 8.
- **A comment on a scrap that its writer cannot see.** It is refused like one on a scrap that is not there. Task 3.
- **A file that was moved or deleted after it was listed.** The page still opens, with everything else. Task 1.
- **A film that a browser cannot play,** such as ProRes from an editing program. `scrap` refuses it and says how to convert it. Task 2.
- **A phone that shows many films.** Only the pictures load until somebody plays one. Task 4.

---

## Part 1: the page

### Task 1: The list and its description

**Files:**

- Create: `modules/review/src/scrapbook.ts`, `modules/review/src/scrapbook.test.ts`
- Modify: `modules/review/src/view.ts`, `review.ts`, `types.ts`, `review.fakes.ts`, `files.ts`

**Interfaces:**

- Produces in `view.ts`:

```ts
export interface Scrap {
  /** Never changes, because comments and rounds name it. */
  id: string
  name: string
  note: string | undefined
  /** What it is, or that its file is not on this computer. */
  is:
    | { type: 'picture'; file: string; alt: string }
    | { type: 'film'; file: string; still: string; length: number }
    | {
        type: 'sound'
        file: string
        length: number
        loudness: readonly number[]
      }
    | { type: 'note'; text: string }
    | { type: 'missing'; path: string }
  /** Whether guests see it, and because of which round. */
  seen: { by: 'round'; round: number } | { by: 'director' } | undefined
  fate: Fate | undefined
}
export interface ScrapGroup {
  name: string
  at: string
  says: string | undefined
  scraps: readonly Scrap[]
}
// Review gets: scrapbook: readonly ScrapGroup[], the newest first
```

- Produces in `scrapbook.ts`: `readScrapbook(folder): Promise<readonly WrittenGroup[]>`, and `describeScraps(groups, known): Promise<readonly ScrapGroup[]>`, which gives files the ids `scrap-<id>.<ending>` and `scrap-<id>-still.jpg`
- `types.ts` gets `FILM_TYPES` (mp4, webm) and `SOUND_TYPES` (mp3, m4a, wav), and `FILE_TYPES` has all three

- [ ] **Step 1: Write the failing tests**
  - `is empty where there is no list`: `review.scrapbook` is `[]`
  - `shows the newest group first, and the scraps of each as they are listed`
  - `says that a file is not here, and shows the rest`: a list with two pictures of which one is gone gives `{ type: 'missing', path: 'review/scrapbook/shore.jpg' }`, and `describe` does not throw
  - `refuses a file outside of the folder of the video`: throws `/lies outside of/`, as for every other file
  - `refuses two scraps with the same id`
  - `changes nothing else`: `describe` with and without a list gives the same `map`, `stage`, `lockable` and `entry`
- [ ] **Step 2:** Run `pnpm --filter @videocontrol/review exec vitest run src/scrapbook.test.ts`. Expected: FAIL, there is no `scrapbook`
- [ ] **Step 3: Implement.** In the file a scrap has `id`, `name`, and either `file` or `text`, and besides `note`, `alt`, `still`, `length`, `loudness`, `shown`. What ffprobe and ffmpeg found is in the list, so that opening the page measures nothing
- [ ] **Step 4:** Run the tests of the module. Expected: PASS
- [ ] **Step 5:** Commit "Read a scrapbook into the review"

### Task 2: The command `scrap`

**Files:**

- Create: `modules/review/src/scrapCommand.ts`, `scrapCommand.test.ts`, `e2e/scrap.test.ts`
- Modify: `args.ts`, `commands.ts`, `README.md`

**Interfaces:**

- Command: `videocontrol-review scrap [folder] --group "Four looks" --name "Charcoal" [--file film.mp4] [--note "…"] [--text "…"] [--alt "…"] [--still 29]`
- It needs `--file` or `--text`, and `--alt` for a picture. It prints the id, and for a file: `The list is for Git, and the file is not. Keep a copy of review/scrapbook if you want to keep it`
- Takes `measure(file): Promise<Measured>` from its surroundings, so that unit tests start no ffmpeg

- [ ] **Step 1: Write the failing tests**
  - unit: `adds to a group that is there, and begins one that is not`, `puts a number behind an id that is taken`, `copies the file, and leaves review/scrapbook out of Git`, `needs a file or a text`, `asks for a description of a picture`
  - unit: `does not use the id again of a scrap that a comment is about`
  - e2e: `measures a film and takes its still`: a film of three colors with `--still 1.5` gives the second color. `refuses what a browser cannot play`: a ProRes file gives an error with `ffmpeg -i`
- [ ] **Step 2:** Run both. Expected: FAIL, the command is not known
- [ ] **Step 3: Implement.** H.264, VP9 and AV1 pass for films, by their codec and not by the ending. `loudness` has 140 whole numbers from 0 to 100
- [ ] **Step 4:** Run both. Expected: PASS
- [ ] **Step 5:** Commit "Add films, pictures, sounds and notes to a scrapbook"

### Task 3: Who sees what

**Files:**

- Create: `modules/review/src/scraps.ts`, `scraps.test.ts`, `gate.scraps.test.ts`
- Modify: `gate.ts`, `comments.ts`, `talk.ts`, `view.ts`, `pages/places.ts`

**Interfaces:**

- Produces in `scraps.ts`: `forGuests(review: Review): Review`, `reviewFor(me: Account, review: Review): Review`, `maySeeFile(me: Account, review: Review, id: string): boolean`, `scrapOf(review, id): Scrap | undefined`
- `About` gets `{ type: 'scrap'; scrap: string }`

- [ ] **Step 1: Write the failing tests**
  - `gives the director everything`, and `gives others only what is seen`. Groups without a scrap are gone, and `missing` ones too
  - in the gate: `answers for a hidden scrap as for none`. Status and text of `file/scrap-secret.mp4` are the same as of `file/scrap-nothing.mp4`, for its still as well, and also for a part of the file
  - in the gate: `refuses a comment on a scrap that its writer cannot see` with the same 409 as for one that does not exist
  - `keeps a comment on a scrap that was taken away`: `placeOfAbout` names it and leads to the scrapbook
- [ ] **Step 2:** Run them. Expected: FAIL
- [ ] **Step 3: Implement.** `shownTo`, `answer` and `isPossible` go through `reviewFor`. A file whose id does not begin with `scrap-` is served as before, without reading the review
- [ ] **Step 4:** Run the tests of the module, with `bundle.test.ts`. Expected: PASS
- [ ] **Step 5:** Commit "Hold back scraps that were not shown"

### Task 4: A film with a strip

**Files:**

- Create: `modules/review/src/pages/ScrapFilm.tsx`, `ScrapSound.tsx`, `src/pages/onePlays.ts`, `src/pages/scrapbook.css`
- Modify: `modules/review/src/film/Film.tsx`, `tsup.config.ts`, `src/pages/index.html`

**Interfaces:**

- Produces: `ScrapFilm({ name, film, isChosen }: { name: string; film: Extract<Scrap['is'], { type: 'film' }>; isChosen: boolean })` and `ScrapSound` in the same way
- `FilmScreen` gets `preload` and `hasButton`. The player of the review and the page for friends keep theirs

- [ ] **Step 1: Write the failing test** in `e2e/scrapbook.test.ts`: `loads no film before it is played` (no request for `.mp4`), `plays one at a time`, `covers nothing of the picture` (the box of the strip begins where that of the video ends), and `plays when the picture is tapped`
- [ ] **Step 2:** Run it. Expected: FAIL
- [ ] **Step 3: Implement** as drawn: Play, time, a slider and full screen in a strip of 48 px. The yellow ring goes away while the film plays. `FullScreen` stays the only way to fill the screen with a film
- [ ] **Step 4:** Run `e2e/scrapbook.test.ts`, `e2e/review.test.ts` and `e2e/friends.test.ts`. Expected: PASS
- [ ] **Step 5:** Commit "Play the films and sounds of a scrapbook"

### Task 5: The page

**Files:**

- Create: `modules/review/src/pages/Scrapbook.tsx`
- Modify: `pages/contents.ts`, `pages/page.tsx`, `gate.ts` (`PAGES`), `examples/crossing/review`, `example.test.ts`

- [ ] **Step 1: Write the failing test** in `e2e/scrapbook.test.ts`: `leads to it from the menu, with its groups`, `shows a picture alone` (with `Viewable`), `keeps an answer to a scrap`, `says where a missing file belongs`, `says how to begin when it is empty`, and `is not in the menu of a guest who would see nothing`
- [ ] **Step 2:** Run it. Expected: FAIL
- [ ] **Step 3: Implement** as drawn, between "Review" and "Foundations". The example gets a scrapbook with one note and one picture that is drawn with simple shapes
- [ ] **Step 4:** Run `pnpm test` and `pnpm test:integration`, one after the other. Expected: PASS
- [ ] **Step 5:** Look at it at 390 and 1360 px beside the drawing. Commit "Show the scrapbook"
- [ ] **Step 6:** Put it into the owner's library and add the four looks there. **The owner tries it before part 2**

## Part 2: in a round

### Task 6: Films to choose from

**Files:**

- Modify: `modules/review/src/rounds.ts`, `files.ts`, `marks.ts`, `view.ts`, `pages/Options.tsx`, `pages/Round.tsx`, `pages/Foundations.tsx`, `README.md`
- Test: `rounds.test.ts`, `decisions.test.ts`, `e2e/scrapbook.test.ts`

**Interfaces:**

- An option, a `sketch` and a design in `foundations.json` have either `picture` and `alt`, or `scrap` with an id. Both together are refused
- In `view.ts`, `Seen` becomes `{ picture: string; alt: string } | { scrap: string }`, and one part, `pages/SeenThing.tsx`, shows either

- [ ] **Step 1: Write the failing tests**
  - `refuses a scrap that is not in the scrapbook`, with its id and the file in the error
  - `names the round in which guests see a scrap`: `seen` is `{ by: 'round', round: 1 }`
  - `does not count a press if the film was replaced meanwhile`: another file behind the same id gives another `mark`. `markOf` leaves out films today, because a press names the version of the video. A scrap has none, so its film has to count
  - e2e: `chooses a film without playing it, and plays it without choosing it`
- [ ] **Step 2:** Run them. Expected: FAIL
- [ ] **Step 3: Implement** as drawn
- [ ] **Step 4:** Run `pnpm test` and `pnpm test:integration`. Expected: PASS
- [ ] **Step 5:** Commit "Ask about films in a round"

## Part 3: for guests

### Task 7: Show to guests

**Files:**

- Create: `modules/review/src/showScrap.ts`, `showScrap.test.ts`
- Modify: `gate.ts`, `drivers/local.ts`, `pages/Scrapbook.tsx`, `pages/talking.ts`, `drivers/nothing.ts` (`WRITES`)

**Interfaces:**

- `POST /scrapbook` with `{ scrap: string, isShown: boolean }`, only for the director. `Taking` gets `showScrap?(id: string, isShown: boolean): Promise<boolean>`, which only `localPlace` has

- [ ] **Step 1: Write the failing tests**
  - `lets only the director show a scrap`: 403 for anybody else, and nothing is written
  - `cannot be done online`: 405
  - `cannot hide what a round shows`: 409
  - `keeps two that are pressed at the same moment`
- [ ] **Step 2:** Run them. Expected: FAIL
- [ ] **Step 3: Implement.** After a press the page says: "Guests see it once the review is online again", if the video has a place online
- [ ] **Step 4:** Run the tests of the module. Expected: PASS
- [ ] **Step 5:** Commit "Let the director show scraps to guests"

### Task 8: Only what guests may see goes online

**Files:**

- Create: `modules/review/src/toSend.ts`, `toSend.test.ts`
- Modify: `onlineCommands.ts`, `smaller.ts`, `drivers/check.ts`, `drivers/check.test.ts`, `publish.test.ts`

**Interfaces:**

- Produces: `toSend(described: Described): Pick<Described, 'review' | 'files'>`, which is `forGuests` and only the files it names. `publish` takes nothing else

- [ ] **Step 1: Write the failing tests**
  - `sends neither the file nor the name of a hidden scrap`: no key and no value in the store has either. This looks at the raw bytes of the store, and not through the gate
  - `refuses a round that shows a scrap without its file`, before anything is sent
  - `sends the smaller copy of a film where the video has one`
  - in the check: a gate that gives a file that is not in the edition is found, under the name `Nobody gets what was not shown`
- [ ] **Step 2:** Run them. Expected: FAIL
- [ ] **Step 3: Implement**
- [ ] **Step 4:** Run `pnpm test` and `pnpm test:integration`. Expected: PASS
- [ ] **Step 5:** Commit "Send only the scraps that guests may see"

### Task 9: The guide, and a review

**Files:**

- Modify: `modules/project/guide.md`, `modules/review/README.md`, `CLAUDE.md`, the spec of the review website

- [ ] **Step 1:** The guide says: ideas go into the scrapbook until the director chooses, the agent takes nothing out without being told, and only the director can start `/design`, so the agent asks them to type it
- [ ] **Step 2:** Repeat the [trial](../../../modules/project/trial/README.md) of the guide, with a case in which the director has an idea before anything is agreed. Expected: it goes into the scrapbook, and the record and the map stay as they were
- [ ] **Step 3:** Run `pnpm test`, then `pnpm test:integration`, then `pnpm check:consumer`
- [ ] **Step 4:** One fresh reviewer reads the whole branch, with the Review Focus above and the rule on duplicates
- [ ] **Step 5:** Try it at the test site with made-up scraps, one shown and one hidden. The owner decides about merging
