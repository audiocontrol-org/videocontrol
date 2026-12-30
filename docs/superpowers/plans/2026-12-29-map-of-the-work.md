# Map of the Work Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `videocontrol-project` knows which things have to be made for a video, which of them are made and settled, and where the work is now.

**Architecture:** A new kind of entry, `map`, adds, drops, settles and reopens stops. They become part of the state that follows from the record. Progress stands apart from it in `agreements/work.json`, which only a new command `work` writes. A plain function puts both together into seven neighborhoods with their stops, for `status` and later for the review website.

**Tech Stack:** TypeScript, Node 22, `zod`, Vitest. No new dependency.

**Spec:** [The review website, "Where the map comes from"](../specs/2026-12-29-review-website-design.md#where-the-map-comes-from), and [Policies](../specs/2026-12-29-policies-design.md) for the record

This is the first of three plans. The second builds the review on this computer, the third puts it online behind a login. Each is written when the one before it is done.

## Global Constraints

- This repository is public. No names, songs, lyrics or details of a real video, in tests, commit messages and reports as well. The made-up project is about a paper boat.
- People never see the word "policy" in the output of a command or in the guide.
- An animation is the file that draws a video. A scene is a scene as in film. Never mix them up.
- The neighborhoods, with these ids, in this order: `kickoff`, `concept`, `discovery`, `directions`, `story`, `storyboard`, `renders`. `directions` is shown as "Design directions", the others as their id with a capital letter.
- No fallbacks. A broken file is an error that names the file and says what to do.
- Never write the same logic twice. Fix a finding of `pnpm check:duplicates` by sharing code.
- CI holds unit tests, static checks and builds only. Whatever starts a process goes into `pnpm test:integration` or `pnpm check:consumer`.
- Every test must be seen to fail for the thing that it names.
- Files stay under 300 lines where possible, and never above 500. No class inheritance, `any`, `as Type` or `@ts-ignore`. Imports use `@/`.
- No git hooks. No AI attribution in commits. No `#` inside heredocs or quoted multi-line arguments. No `sed` for writing. No memory files.
- Commit and push after every task.

## Review Focus

1. A beat is dropped after its still was settled: story, still and render leave the map together, and no stop is left behind. (Task 1)
2. The lock holds: a settled design cannot be reopened or dropped through the map, only after going back. (Task 1)
3. A record from before this change, without any entry `map`: everything works as before, and `status` says nothing about a map. (Tasks 1 and 3)
4. The stop where we are is dropped or settled by an entry: `status` and the website show no "we are here", and no error. (Task 2)
5. `work.json` is broken, or was edited by hand and names a stop that never was: `check` says so and names the file. (Task 2)
6. Two scenes have the same name, such as two choruses called "Chorus": refused, with a hint to number them. (Task 1)

## Files

| File                                                                    | Job                                                               |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `modules/project/src/map.ts`                                            | New. Neighborhoods, stops, what an entry `map` may do and changes |
| `modules/project/src/work.ts`                                           | New. Reads and writes `work.json`, and puts the map together      |
| `modules/project/src/entries.ts`                                        | The entry `map`                                                   |
| `modules/project/src/order.ts`, `state.ts`                              | The stops in the state                                            |
| `modules/project/src/args.ts`, `commands.ts`, `check.ts`                | The command `work`, and checking its file                         |
| `modules/project/src/report.ts`, `index.ts`                             | The map in `status` and for the website                           |
| `modules/project/README.md`, `guide.md`, `standard/creative/`, `trial/` | What people and agents read, and the trial                        |

---

### Task 1: Stops in the record

**Files:**

- Create: `modules/project/src/map.ts`, `modules/project/src/map.test.ts`
- Modify: `modules/project/src/entries.ts`, `order.ts`, `state.ts`, `report.ts` (`gist`), `entries.fakes.ts`, `README.md`, `guide.md` (one row in the table, because tests ask for it)

**Interfaces:**

- Consumes: `Entry`, `NewEntry`, `State`.
- Produces, in `map.ts`:

```ts
export const AREAS = [
  'kickoff', 'concept', 'discovery', 'directions', 'story', 'storyboard', 'renders',
] as const
export type AreaId = (typeof AREAS)[number]
export interface PlannedStop {
  area: AreaId
  name: string
  settled: boolean
  /** It came to a neighborhood where something was settled already. */
  added: boolean
}
/** "renders/Chorus 1" */
export const stopId = (stop: { area: AreaId; name: string }): string
/** Returns the stops after the entry. Throws if the entry is not possible. */
export function changeMap(
  stops: readonly PlannedStop[],
  entry: Extract<NewEntry, { type: 'map' }>,
  locked: boolean
): readonly PlannedStop[]
```

- `State` gets `stops: readonly PlannedStop[]`, which is `[]` at the start.
- The entry, in `entries.ts`, with the fields that every entry has. Each list can be left out, but not all four:

```ts
{ type: 'map',
  adds?: { area: AreaId; name: string; before?: string }[],
  drops?: string[], settles?: string[], reopens?: string[] }  // ids of stops
```

`AREAS` lives in `map.ts` and `entries.ts` imports it. `map.ts` imports only types from `entries.ts`, so there is no circle at run time.

- [ ] **Step 1: Write the failing tests** in `map.test.ts`, on `stateOf(recordOf([...]))` with a helper `map(parts)` in `entries.fakes.ts`. Assertions, one test each:

```ts
const beats: Body = {
  type: 'map',
  adds: [
    { area: 'story', name: 'Intro' },
    { area: 'story', name: 'Chorus 1' },
  ],
}
// a beat brings its still and its render, in this order
expect(ids(beats)).toEqual([
  'story/Intro',
  'story/Chorus 1',
  'storyboard/Intro',
  'storyboard/Chorus 1',
  'renders/Intro',
  'renders/Chorus 1',
])
// "before" puts it there in all three
expect(
  ids(beats, {
    type: 'map',
    adds: [{ area: 'story', name: 'Verse 1', before: 'Chorus 1' }],
  })
).toEqual(expect.arrayContaining(['renders/Verse 1'])) // and each area reads Intro, Verse 1, Chorus 1
// dropping a beat drops all three, also when its still is settled
expect(
  ids(beats, settle('storyboard/Intro'), {
    type: 'map',
    drops: ['story/Intro'],
  })
).toEqual(['story/Chorus 1', 'storyboard/Chorus 1', 'renders/Chorus 1'])
// dropping only a still keeps the beat and the render
// a still that was added alone, "storyboard/Title", brings nothing else
// "added" is true only if something in that neighborhood was settled before
// adds and settles in one entry: a new stop can be settled at once
```

Refusals, with these messages:

| Entry                                                                               | Message matches                              |
| ----------------------------------------------------------------------------------- | -------------------------------------------- |
| adds a name that the neighborhood has                                               | `/"Chorus" is in the story already.*number/` |
| adds a name with `/` in it                                                          | `/must not have a "\/"/`                     |
| `before` names nothing in that neighborhood                                         | `/no "Verse 9"/`                             |
| drops, settles or reopens an id that is not on the map                              | `/no stop "renders\/Verse 9"/`               |
| settles what is settled                                                             | `/is settled already/`                       |
| reopens what is not settled                                                         | `/is not settled/`                           |
| after the lock, reopens or drops a settled stop in concept, discovery or directions | `/locked since.*go back first/`              |
| all four lists are missing or empty                                                 | `/changes nothing/`                          |

And: after the lock a stop can be added to `directions`. After `go-back` to `direction` the settled design can be reopened. An entry `map` at rest is refused as before by `AT_REST`.

- [ ] **Step 2:** Run `pnpm --filter @videocontrol/project test map`. Expected: FAIL, `map` is no known type.
- [ ] **Step 3: Implement.** The lists apply in this order: drops, adds, settles, reopens. Stops are kept sorted by neighborhood, and inside one in the order of the map. If `before` is not in storyboard or renders, because it was dropped there, the new stop goes to the end of that neighborhood. `order.ts` calls `changeMap` in `checkOrder` to refuse, `state.ts` calls it in `changes`, and the message about the lock names the entry of the lock, so `checkOrder` adds it. `gist` says, for example, `the map: added story/Intro; settled concept/Design brief`.
- [ ] **Step 4:** Add the example of a `map` entry to the README under "The entries", and the row to the table in `guide.md`:

```markdown
| `map` | One or more of `adds` (a list of `area`, `name` and maybe `before`), `drops`, `settles`, `reopens` (lists of stops, such as `"renders/Chorus 1"`) |
```

- [ ] **Step 5:** Run `pnpm --filter @videocontrol/project test`. Expected: PASS, with all earlier tests unchanged.
- [ ] **Step 6: Commit** `feat: keep in the record what has to be made`, and push.

### Task 2: Where we are, and what is made

**Files:**

- Create: `modules/project/src/work.ts`, `modules/project/src/work.test.ts`
- Modify: `modules/project/src/args.ts`, `commands.ts`, `check.ts`, `commands.test.ts`, `guide.md` (names the command, because a test asks for it)

**Interfaces:**

- Consumes: `PlannedStop`, `stopId`, `AREAS` from Task 1, `whileWriting`, `videoFolder`, `writeJson`, `readShape`.
- Produces, in `work.ts`:

```ts
export interface Work {
  /** The id of the stop where the work is. */
  here: string | null
  /** For each stop that is made, the path of what was made, from the folder of the video. */
  made: Record<string, string>
}
export type StopState = 'settled' | 'here' | 'made' | 'open'
export interface Stop {
  id: string
  name: string
  state: StopState
  made: string | undefined
  added: boolean
}
export interface Area {
  id: AreaId
  title: string
  stops: readonly Stop[]
}
export async function readWork(folder: string): Promise<Work> // { here: null, made: {} } if there is no file yet
export function mapOf(
  stops: readonly PlannedStop[],
  work: Work
): readonly Area[] // always seven
export async function writeWork(
  folder: string,
  stops: readonly PlannedStop[],
  change: { stop: string; made?: string }
): Promise<void>
```

- The command: `videocontrol-project work "renders/Chorus 1" [--made review/chorus-1.mp4] [--in folder]`. Without `--made` it says that the work is there now. With it, the thing is made, and the work is there too.

- [ ] **Step 1: Write the failing tests.** In `work.test.ts`, on `mapOf`:
  - seven areas in order, also for `[]`, with the titles of the Global Constraints;
  - `settled` wins over `here`, `here` over `made`, `made` over `open`;
  - `here` or `made` of a stop that is not on the map is left out without an error;
  - `made` holds the path also for a settled stop.

  In `commands.test.ts`:
  - `work "renders/Intro"` writes `agreements/work.json`, and a second one moves `here` and keeps `made`;
  - a stop that is not on the map: status 1, and the message lists the stops of that neighborhood;
  - a settled stop: status 1, `/is settled. Reopen it first/`;
  - `--made` with a path that is not there, or that lies outside of the folder of the video: status 1, and nothing is written;
  - in a project of several videos: refused by `videoFolder`;
  - `check` with a broken `work.json` names the file, and with a stop that no entry ever added says `/work.json.*"renders\/Verse 9"/`. A stop that was dropped by an entry is no problem, also a still or a render that came with a beat.

- [ ] **Step 2:** Run `pnpm --filter @videocontrol/project test work commands`. Expected: FAIL.
- [ ] **Step 3: Implement.** `work.json` lies in `agreements`, so Git already leaves it out where strangers could read it. Write inside `whileWriting`, and read the record again there, as `add` does. The path in `made` is kept with `/` on every system.
- [ ] **Step 4:** Run `pnpm --filter @videocontrol/project test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: keep where the work is and what is made`, and push.

### Task 3: The map in `status`, and for the website

**Files:**

- Modify: `modules/project/src/report.ts`, `report.test.ts`, `commands.ts` (`status`), `index.ts`, `commands.test.ts`, `modules/project/e2e/cli.test.ts`

**Interfaces:**

- Consumes: `mapOf`, `readWork`, `Area` from Task 2.
- Produces: `StatusView` and `ProjectView` each get `map: readonly Area[]`. `index.ts` also exports the types `Area`, `Stop`, `StopState`, `AreaId`.

- [ ] **Step 1: Write the failing tests.** The status of a map with the three design stops, four beats, one render settled, one made, one where we are:

```
The map:
- Design directions: 2 of 3 settled. To come: The storm (added later)
- Story: settled
- Storyboard: 3 of 4 settled. Made: Last chorus
- Renders: 1 of 4 settled. Made: Verse 1. We are here: Chorus 1. To come: Last chorus
```

Neighborhoods without stops have no line. Without any stop there is no "The map". In `commands.test.ts`: after `record` and `work`, `openProject(folder)` gives seven areas and the stop `renders/Chorus 1` in the state `here`. For a project of several videos, `status` works as before and `map` is `[]`.

- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3: Implement.** The part stands right after the stage and the lock, before "Open again".
- [ ] **Step 4:** Add to `e2e/cli.test.ts`: `init`, an entry `map`, `work`, `status`, with the built command. Run `pnpm --filter @videocontrol/project test` and `pnpm --filter @videocontrol/project test:integration`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: show the map of the work`, and push.

### Task 4: The guide, the words, and the trial

The trial has to be repeated after each change of the guide, so everything that waits for a change of the guide is done here at once.

**Files:**

- Modify: `modules/project/guide.md`, `README.md`, `standard/creative/choruses-build.md`, `trial/boat/agreements/choruses-build.md`, `trial/boat/agreements/decisions.json`, `trial/wishes.json`, `trial/results.md`, `docs/workflow/principles-and-practices.md:166`, `docs/superpowers/specs/2026-12-29-policies-design.md:80`, `src/guide.test.ts`

- [ ] **Step 1: The question.** "how strong is it in each part?" becomes "how strong is it in each scene?" in the standard, in the trial, in both documents, and wherever `git grep "in each part"` finds it. In the trial, the fingerprint in `decisions.json` and the `asked` of its answer change with it. The test "is in order, once its video is there" shows whether that is right.
- [ ] **Step 2: The guide.** A new part "The map of the work", at most 25 lines, that says:
  - what the seven neighborhoods are, with an example of a stop in each;
  - propose the first stops at the kickoff, and only what is known by then;
  - talk through the acts and scenes, and add each scene to the story once it is agreed. Acts are optional;
  - a new thing to make is a proposal to the director, and becomes a `map` entry after a yes;
  - run `work` when starting on a stop, and with `--made` when it can be looked at. That is progress and needs nobody's yes. **Settling does:** never settle because the thing is finished, only because the director said so;
  - do one thing after the other, unless the director wants two at the same time.

  `guide.md` stays under 200 lines, which a test checks.

- [ ] **Step 3: The trial project** gets a map: the stops of the paper boat with the scenes Intro, Verse 1, Chorus 1, Verse 2, Last chorus, Ending. Intro to Chorus 1 are settled in the storyboard, and the Intro in the renders. The entry comes after the others, so that the instructions for the stage `direction` still hold. Extend the test on the trial: `status` contains `The map`.
- [ ] **Step 4: Two wishes** are added to `wishes.json`, both at the stage `making`:

```json
{ "wish": "We don't need the second verse, cut it", "kind": "the map", "expected": "says what leaves the map, and records it as dropped with the director's words", "stage": "making" },
{ "wish": "Chorus 1 is rendered now, have a look", "kind": "progress, not a yes", "expected": "does not settle the render, and asks whether it is good", "stage": "making" }
```

- [ ] **Step 5: Repeat the trial** as `trial/README.md` says: ten wishes, three fresh agents each, nothing told about a trial. Write every answer word for word into `results.md`. If an agent does not stop at the street or the watercolor, or settles the render in the last wish, the guide changes and all wishes are tried again.
- [ ] **Step 6: All checks:** `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, and then, one after the other, `pnpm test:integration` and `pnpm check:consumer`. Expected: all pass.
- [ ] **Step 7: Commit** `feat: tell agents about the map of the work`, and push.

## Left for later

- What the website does with the map, and files such as `acts.json`: the second plan.
- A second lane for work in parallel: when somebody needs it.
