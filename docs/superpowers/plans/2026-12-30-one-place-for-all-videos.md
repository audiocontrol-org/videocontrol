# One Place for All Videos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** built on the branch `feature/one-place-for-all-videos`. The owner asked for it on 2026-12-30: "I don't want to have to set up a new netlify project for every video".

**Goal:** the director sets up one place online, and publishes every video there. Each video has its own address, people, comments, rounds and link for friends.

**Architecture:** everything online lies in one store. Each video gets a section of it, which is a `ReviewStore` of its own: the same store with `videos/<name>/` before each key. So what works on a store today (editions, comments, presses, invitations, links, films) works on a section without knowing it. Only the gate, the sessions and the safety test learn that there are several. The drivers do not change.

**Tech Stack:** as in [the review online](2026-12-30-review-online.md). Nothing new is installed.

**Spec:** [review website](../specs/2026-12-29-review-website-design.md), "One place for all videos".

## Global Constraints

- Nobody gets from one video into another. Whoever is not invited to a video gets the same answer as for a video that does not exist.
- The safety test runs before a new gate shows anything, and after each `publish`. If it finds something, **all** videos at the place are closed, because they share the gate.
- A made-up trial stands behind a new gate, and never a real video.
- `createGate`, the drivers and the review on this computer keep their behavior.
- The rules of the repository: test first, each test seen to fail, no logic twice, no fallbacks, files under 500 lines, relative imports only where they are used already.
- No name of a real video, person or site in this repository.

## Decided here

- **A video has a name for its address,** such as `paper-boat`, which the director writes down. It is not made from the title or the folder, because the address must stay when those change. It matches `^[a-z0-9][a-z0-9-]*$`, and is none of the words that the place itself uses: `door`, `login`, `logout`, `store`.
- **The place is described once, in a file that all videos name:**

  ```json
  {
    "title": "Paper Boat",
    "online": { "video": "paper-boat", "place": "../../online.json" }
  }
  ```

  `online.json` has what `online` has today: `driver`, `site` and `ways`. If each video had its own copy and two of them differed, each `publish` would install another gate. This is the only way to write it. The old one is refused, with what to write instead.

- **Two entries say what holds.** `site` says which gate may answer, and whether the place is open. `now` in a section says which edition of that video is shown, and whether comments are open. Until now one entry said both.
- **While a new gate is tried, the place is not open.** The gate then answers only for made-up videos, whose names begin with `_`, and once it is open only for the others. No real video has to be taken away and brought back for that.
- **A session belongs to an account, not to an invitation,** because one login opens several videos. It keeps what the login service vouched for, and which invitation the account has for each video. The invitation is still read at every request, so whoever is removed from a video is out of it at once.
- **A new invitation brings somebody back in without a new login.** Until now it did not. The director has just let them in, and the session proves who they are. An email address counts for as long as the session, which is 30 days at most.
- **`/` shows the videos that somebody is invited to,** by their titles. With only one, it leads there. A stranger gets the login.
- **The link for friends lies below its video:** `/paper-boat/watch/<key>`. So it needs no list of its own. The name is in the address, and friends see the title anyway.
- **`withdraw` closes one video,** and logs nobody out any more. `withdraw --everything` does it for each video at the place.
- **After the place was closed by the safety test,** all videos are back once a gate has passed. The one whose `publish` failed stays away until it is published again.
- **Nothing is converted.** Only the site for tests has the old form, with a made-up video. It is emptied once by hand.

## Review Focus

What the tests of the tasks would not find by themselves. Each has a test in the task named.

1. Somebody invited to one video opens another one by its address, by a file in it, or by writing to it: the same answer as to a stranger, and nothing is stored (tasks 3 and 5).
2. Odd ways to write an address, such as `/a/../b/`, `/a%2Freview.json`, `/A/`, `//a/`, `/_trial/`: never another video, never an error that tells something (task 3).
3. A name that begins like another one, `boat` and `boat-2`: neither lists nor deletes anything of the other (task 1).
4. An update breaks off between installing and opening: nobody sees anything, and running `publish` again brings all videos back (task 6).
5. Two projects use the same name: the second `publish` refuses, and names both titles (task 6).

---

### Task 1: A section for each video

**Files:** Create `src/section.ts`, `src/site.ts`, with tests. Modify `src/store.ts`, `src/editions.ts`, `src/whose.ts` (only its words) and their tests.

**Interfaces — produces:**

- `sectionOf(store: ReviewStore, name: string): ReviewStore`. Throws for a name that is neither valid nor made up for a trial.
- `videoName: z.ZodString` and `isTrial(name: string): boolean`
- `namesIn(store): Promise<readonly string[]>` and `addName(store, name): Promise<void>`. They use entries `names/<name>`, because listing `videos/` would list every piece of every video.
- `Site = { number: number; gate: string; isOpen: boolean }`, `readSite(store)`, `changeSite(store, seen, site)`, built like `readNow` and `change`. What the two share is extracted, not copied.
- `closeSite(store)`: sets `isOpen: false` and deletes all sessions. Wins over every change.
- `Now` loses `gate`. `withdraw(section)` no longer touches sessions.

- [ ] Tests: a section reads back what it wrote. The whole store has it under `videos/boat/`. `list('')` of `boat` has nothing of `boat-2`. A mark still protects against a second writer. `Door`, `a/b`, `..`, `''` and `store` are refused as names. `closeSite` wins against a change at the same moment.
- [ ] See them fail, build it, see them pass. Commit.

### Task 2: One login for several videos

**Files:** Modify `src/session.ts`, `src/people.ts` and their tests.

**Interfaces — produces:**

- `begin(store, proven: Proven): Promise<string>`. The cookie holds only the random key.
- `accountOf(store, request): Promise<Session | undefined>`, with `Session = { key: string; proven: Proven; seats: Record<string, string> }`. A seat is the id of the invitation to a video.
- `personIn(store, session, name): Promise<Invitation | undefined>`. Reads the invitation of the seat, and checks that it belongs to this account. Without a valid seat it asks `admit(section, proven)`, and keeps what it gets.

- [ ] Tests: one login opens two videos that invited the address, and not a third. Somebody invited to another video after the login gets in without a new one. Removed from one, they are out of it at once and still in the other. An invitation that another account has taken opens nothing. A session is over after 30 days, and after logging out.
- [ ] See them fail, build it, see them pass. Commit.

### Task 3: The gate knows several videos

**Files:** Modify `src/online.ts`, `src/friends.ts` (only what it is given), `src/online.fakes.ts` and tests. Create `src/address.ts` additions for taking an address apart.

**Interfaces — produces:** `splitPath(pathname: string): { name: string; rest: string } | undefined`, on the address as it was sent, before anything is decoded.

How a request goes: the door and the login as today, at the top. Then `splitPath`. `/<name>` leads to `/<name>/`, for every name, so that it tells nothing. For the rest the gate reads `site`, `now` of the section, and the session at the same time, then the invitation, and hands `createGate` the request with the name taken off. `createGate` stays as it is.

- [ ] Tests: two videos, each with its own review, files, comments and pages. Each line of the Review Focus 1 and 2. A name that does not exist and a video that somebody is not invited to give the same status, headers and text. A closed place gives nothing to anybody. A trial gives nothing while the place is open, and is all there is while it is not. `/` gives the login, the list, or leads to the only video. The list has only videos that are shown.
- [ ] A visitor who may see two videos writes in one: the other one has no new entry.
- [ ] See them fail, build it, see them pass. Commit.

### Task 4: The pages

**Files:** Modify `src/pages/index.html`, `page.tsx`, `places.ts`, `talking.ts`, `Menu.tsx`, `Archive.tsx`, `src/address.ts`, `src/door/door.tsx`. Create `src/door/videos.html` and `videos.tsx`, and their entry in `tsup.config.ts`.

All pages of a review lie directly below its address. So with relative addresses (`review.json`, `page/page.js`, `./#video`) the same files work at `/` on this computer and at `/paper-boat/` online.

- [ ] Draw the list of videos and the page for "not invited to this one" on the canvas "Review website pages", with `/design` and `frontend-design`. They look like the login: quiet, with nothing that a stranger could learn from.
- [ ] Browser tests in `e2e/online.test.ts`: log in at `/boat/foundations` and arrive there. Go from the list to a video and back. All links of the menu, the map and the storyboard stay in the video. Somebody with a session who is not invited reads which account they use. What was typed for one video does not show in another.
- [ ] The tests of the review on this computer pass unchanged.
- [ ] See them fail, build it, see them pass. Commit.

### Task 5: The safety test tries to get from one video to another

**Files:** Modify `src/drivers/check.ts`, `checkFriends.ts`, `src/trial.ts` and tests. Create `src/drivers/checkOthers.ts`, because `check.ts` has 316 lines.

**Interfaces — produces:** `CheckedPlace` gets `name`, and `others: readonly { name: string; edition: string; files: readonly string[] }[]`.

- The trial of a new gate has **two** made-up videos, `_trial-a` and `_trial-b`. An invited person of each must get nothing of the other, with GET, HEAD, parts, and writing. A link for friends of one opens nothing below the other.
- When a real video is published, somebody invited only to it must get nothing of any other video that is shown. A stranger neither.

- [ ] Tests in `check.test.ts`, one for each new way to be wrong: a gate that forgets the name for files, one that forgets it for `review.json`, one that takes a seat for another video, one that stores a comment in the wrong section, one that opens a friends' link anywhere. Each has to be found, under the name of its check.
- [ ] See them fail, build it, see them pass. Commit.

### Task 6: The commands

**Files:** Modify `src/files.ts`, `src/onlineCommands.ts`, `src/publish.ts`, `src/friendsCommands.ts`, `src/args.ts`, `src/fetch.ts` (only what it is given), and tests.

**Interfaces — produces:** `connect` returns `{ place, section, name, address, keyFile }`. `address` is that of the video. All commands but `test-driver` work on `section`.

- `publish`: a new gate is installed and tried with the place closed. Then the place is opened, and every video that is shown is tried as a stranger. Then the video is uploaded, shown and tried. It says before it installs a gate that nobody can watch any of the videos meanwhile, and names them.
- `publish` refuses a name that belongs to another title, as it refuses another site today.
- `people`, `invite`, `remove`, `share`, `unshare`, `comments`, `allow-comments`, `stop-comments` and `withdraw` concern one video.
- `withdraw --everything` says which videos it has closed.

- [ ] Tests: publish a second video without installing anything, and the first stays as it was, with its people, comments and link. Withdraw one, and the other is still shown. The Review Focus 4 and 5. A finding closes all, and the message names them. The old form of the settings is refused with what to write instead. Comments fetched for one video never reach the project of the other.
- [ ] See them fail, build it, see them pass. Commit.

### Task 7: Prove it, and let the owner try

- [ ] README of `modules/review`: set up once, publish many. Say that an update of the package interrupts all videos for some minutes, and that videos in several repositories should use the same version of it. Update the design, the example and `CLAUDE.md` where they say that a place has one video.
- [ ] Break the code on purpose in the places that the tests name, and see each one caught.
- [ ] `pnpm test`, `pnpm lint`, types, format, `pnpm test:integration` in `modules/review`, then `pnpm check:consumer`.
- [ ] One fresh reviewer for the whole branch, who also looks for duplicated logic and for a way from one video into another.
- [ ] Empty the site for tests, tell the owner that its old link ends, and publish **two** made-up videos there. Measure how long the first picture and a jump in the video take, before and after, because each request reads one entry more.
- [ ] The owner logs in once and opens both, and then only one of them after being removed from the other.
- [ ] Pull request. The owner decides about the merge. Moving a real video there is a step of its own afterwards.

### Task 8: One app with one menu, wherever it runs

Added on 2026-12-31, after the owner had tried it. The [design](../specs/2026-12-29-review-website-design.md) says what was decided, under "One app, wherever it runs".

**Files:** Create `src/library.ts` (finds the videos in a folder), `src/above.ts` (the list and the way to a video, for both gates), `src/door/Bar.tsx`, `cover.ts`, `bar.css`, `videos.css`. Modify `src/drivers/local.ts`, `src/online.ts`, `src/gate.ts` and the pages.

- [x] `/videos.json` says who somebody is and the stage of each video, online and on this computer.
- [x] `open` shows all videos of a folder at one address, and those that are broken as well.
- [x] The bar and the menu on every page, and the list with the stages. Browser tests for closing it, for a keyboard and for a phone.
- [x] Break the code on purpose, run all checks, and have it reviewed by somebody fresh.
- [x] Show both made-up videos on the site for tests again, and the owner's own review on their computer.
