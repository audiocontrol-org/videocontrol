# Quick Responses Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** planned. Nothing is built.

**Goal:** responding on the review site takes one tap: thumbs up or down, a comment line that is always there, and answers below the comments.

**Architecture:** a thumb is a comment without words, of the kind `like`, `dislike` or `taken back`. The last one of each person about one thing counts, as it does for choices today. `src/talk.ts` works out who chose which thumb and which answer belongs to a comment, and the gate sends nothing else than before. `Respond.tsx` is replaced by small parts that every place on the site shares.

**Tech Stack:** TypeScript, zod, React 18, Vitest, Playwright for the local suite.

**Design:** the canvas "Quick responses for the review website", which the owner approved on 2026-12-31, with one change: there may be more names than fit beside a thumb. It replaces what the [design of the website](../specs/2026-12-29-review-website-design.md) says about the kinds of comments.

## In two parts

| Part                        | Tasks  | What there is at the end                                                          |
| --------------------------- | ------ | --------------------------------------------------------------------------------- |
| **1. Thumbs and the line**  | 1 to 5 | Every picture, shot, scene and scrap can be answered with one tap, online as well |
| **2. Moments in the video** | 6      | A comment on the whole video can carry its time, and a tap on the time goes there |

## Decided here, because the design leaves it open

- **Names beside a thumb: three at most, with "You" first.** If there are more, it says "You, Sam, Mika and others". A tap on the names opens a list below the thumbs with everybody. There is no number. Where both groups do not fit beside each other, the second goes to the next line.
- **A thumb is seen by others at once, also online.** It has no words, so there is nothing to screen. The same holds for a choice between pictures. Words wait for the screening as before.
- **Taking a thumb back is kept as an entry of its own.** Nothing that was sent is changed or deleted. Whoever has taken back the thumb and written nothing counts as not having answered, and does not see the others until they answer again.
- **Older comments keep their words.** "I like this" becomes a thumbs up, also with a text, which shows as a comment. "Does not work for me", "An idea" and "A question" keep that wording before their text. "Nothing to add" still counts as an answer.
- **The line is always there in rounds and below the video.** Storyboard, scenes and scrapbook have many things close together, so there the line opens with a thumb or with "Add a comment". The owner asked earlier that inputs do not break up the flow there.
- **Where pictures are chosen from,** there are no thumbs. The names stand below each picture under the same rule as beside a thumb, and the line stands below all of them.
- **A double tap is a thumbs up on touch screens only,** and only on pictures that can have a thumb. There, a single tap opens the picture after 250 ms. With a mouse or a keyboard nothing waits. A double tap never takes a thumb back.
- **An answer shows who it is from as "The agent",** the word that the site uses already, and not "Claude" as in the drawing: other agents can be used.
- **The time of a comment** belongs to the version that its writer saw. If another version is shown, the time is there as text and not as a link.
- **Thumbs have a limit of their own:** 120 entries without words in an hour. That of 30 stays for words.

## Global Constraints

- No count of people is shown. "View all 6 comments" is the only number.
- Others' thumbs, names and comments are not sent to somebody who has not answered. The gate decides that, not the page.
- The old `comments.json` of a project is read without any change to it.
- All words come in `pages/words.ts`, in sentence case. The note that an AI model reads comments first shows while somebody writes.
- Targets are at least 44 px. The line has a font of 16 px, so that iOS does not zoom.
- The gate runs without Node. `src/bundle.test.ts` checks that.
- Files stay below 300 to 500 lines. `@/` imports, no `any`, no `as Type`, no fallbacks. Nothing is written twice, and `pnpm check:duplicates` passes.
- Every test is seen to fail first. Browser tests are in `e2e` and never run in CI.
- Nothing of a real video goes into this repository. No AI attribution in commits.

## Review Focus

- **Somebody who changes their mind** several times, and reloads in between. The last thumb counts, once. Tasks 1 and 3.
- **A thumb that does not arrive.** It goes back to what it was, and the page says so. Typed words stay. Task 3.
- **The director's own view.** They see all at any time, so "has not answered" must still hold for them in the menu. Task 1.
- **Many people with long names on a phone.** Nothing is wider than the screen. Task 3.
- **A comment whose answer is about a hidden scrap or an archived round.** The link works, or there is no answer. Task 4.

---

## Part 1: thumbs and the line

### Task 1: What a thumb means

**Files:** modify `src/talk.ts`, `src/view.ts`, `src/comments.ts`, `src/pages/words.ts`; test `src/talk.test.ts`, `src/comments.test.ts`. If `talk.ts` grows past 250 lines, the new functions go to `src/thumbs.ts`.

**Interfaces:**

- `REMARKS` becomes `['like', 'dislike', 'taken back', 'problem', 'idea', 'question', 'nothing']`
- `type Thumb = 'like' | 'dislike'`
- `thumbsOf(comments: readonly Comment[]): { like: readonly By[]; dislike: readonly By[] }`, the last thumb of each person, where `By = Comment['by']`
- `wordsOf(comments: readonly Comment[]): readonly Comment[]`, those that say something, the newest first
- `standing` also leaves out thumbs without words that the same person has changed since
- `hasWritten` does not count `taken back`

- [ ] Write the failing tests: up, then down gives one dislike; up, then back gives none, and `hasWritten` is false; back after a comment with words leaves `hasWritten` true; an old `like` with text is a thumb and is in `wordsOf`; a like with text stays in `standing` after a later dislike; `waiting` names neither `taken back` nor a thumb that was changed; `commentsFor` hides the thumbs of others from somebody who took theirs back; `readSent` refuses `dislike` and `taken back` with a text
- [ ] Run `pnpm --filter @videocontrol/review test src/talk.test.ts src/comments.test.ts` and see them fail for these reasons
- [ ] Implement, run again and see them pass
- [ ] Commit

### Task 2: Online, at once

**Files:** modify `src/written.ts`; test `src/written.test.ts`, `src/fetch.test.ts`.

- [ ] Write the failing tests: an entry without words is kept as `passed`, one with words as `waiting`; `shownComments` gives the first without `waits`; 30 entries with words do not stop a thumb, and 120 thumbs do not stop words; the 121st thumb is `too many`; `fetchWritten` brings a thumb into the project without asking the screener
- [ ] See them fail, implement in `takingInto`, see them pass
- [ ] Run the tests of `src/drivers`: `checkOthers.ts` sends a like without words, and its attempts must still be refused
- [ ] Commit

### Task 3: Thumbs, names and the line

**Files:** create `src/pages/Thumbs.tsx` (thumbs, names, the list of all), `src/pages/CommentLine.tsx`; modify `src/pages/Respond.tsx`, `words.ts`, `talking.ts`, `round.css`, `Options.tsx`; test `src/pages/words.test.ts`, `e2e/answer.test.ts`, `e2e/decide.test.ts`.

**Interfaces:**

- `namesText(names: readonly string[], most = 3): { text: string; isAll: boolean }`
- `Names({ people, me })`, used by `Thumbs` and by `Options`
- `Thumbs({ about, title })`, buttons with `aria-pressed` and the labels "Thumbs up: <title>" and "Thumbs down: <title>"
- `CommentLine({ about, title, asks, onWriting })`, with the draft of today. `Draft.kind` goes away, and an old draft with one is read as its text
- `Respond` keeps its name and where it is used. New: `isOpen: boolean`, whether the line is there from the beginning

- [ ] Write the failing unit tests for `namesText`: none, one, three, and five as "You, Sam, Mika and others"
- [ ] Write the failing browser tests: one tap sends a thumb and shows who else chose what; the second tap on it takes it back and hides them; thumbs down puts the focus into the line, which asks "What would you change?"; Enter sends, and Shift and Enter begins a new line; a refused thumb goes back and says so; a refused comment leaves its words and offers "Send again"; five people with long names at 390 px leave no overflow, and the list names all five
- [ ] See them fail, implement, see them pass
- [ ] Commit

### Task 4: Comments and answers below the picture

**Files:** create `src/pages/Comments.tsx`; modify `src/talk.ts` (`answersTo`), `src/pages/Round.tsx`, `Responses.tsx`, `Held.tsx`, `Storyboard.tsx`, `Scrapbook.tsx`, `Player.tsx`, `round.css`; test `src/talk.test.ts`, `e2e/review.test.ts`.

**Interfaces:**

- `answersTo(rounds: readonly Round[], id: number): readonly { round: Round; item: Item }[]`
- `Comments({ comments, isOver })`: the two newest, then "View all 6 comments" and "Show fewer comments". Below each one its answers: the picture, "The agent", the first three lines of what the item says, and a link to it

- [ ] Write the failing tests: `answersTo` for none, one and two rounds; two of six comments show until all are wanted; the link of an answer goes to the item, also in the archive; in an item the order is picture, thumbs, text, line, comments on a phone, and on a wide screen the text stands beside the picture; an item without a picture keeps its thumbs
- [ ] See them fail, implement, see them pass
- [ ] Commit

### Task 5: The double tap, the documents, and trying it

**Files:** modify `src/pages/Viewable.tsx`, `Thing.tsx`, the [design of the website](../specs/2026-12-29-review-website-design.md), `modules/review/README.md` if it names the kinds; test `e2e/pictures.test.ts`, `e2e/online.test.ts`, `e2e/several.test.ts`, `e2e/scrapbook.test.ts`.

**Interface:** `Viewable` takes `onTwice?(): void`. Without it nothing waits.

- [ ] Write the failing browser tests with touch: two taps give a thumbs up and do not open the picture; one tap opens it; two more taps leave the thumb; with a mouse it opens at once
- [ ] See them fail, implement, see them pass
- [ ] Bring the other browser tests in step with the new words, without leaving out anything that they check
- [ ] Change the design document: the kinds, when others see a thumb, and the limit
- [ ] The screener gets only the text of a comment, and is told nothing new, so `screening/measure.ts` need not be repeated. Check that `src/screeners/claude.ts` is unchanged
- [ ] Run `pnpm test`, `pnpm test:integration`, types and lint. Look at every page at 1360 and 390 px
- [ ] Commit, and show it to the owner on their computer

---

## Part 2: moments in the video

### Task 6: A comment at a time

**Files:** modify `src/view.ts`, `src/comments.ts`, `src/gate.ts`, `src/pages/Player.tsx`, `CommentLine.tsx`, `Comments.tsx`, `SceneBar.tsx`, `words.ts`; test `src/comments.test.ts`, `src/gate.comments.test.ts`, `e2e/review.test.ts`.

**Interfaces:**

- `Answer.moment?: number`, in seconds of the song. It is no part of `aboutKey`, so that thumbs and comments on the video stay together
- The gate takes it only with `about.type === 'video'`, a text, and a time that the shown version has

- [ ] Write the failing tests: a comment without `moment` is read as before; one outside of the video, without words or about a shot is refused; the button "At 1:36" keeps the time at which somebody began to write, and a tap leaves the time out; a tap on the time of a comment goes there; for another version the time is text; the marks are there only for those who may read the comments
- [ ] See them fail, implement, see them pass
- [ ] Run everything as in task 5
- [ ] Commit

## At the end

One reviewer who has not seen the work reads the whole branch, and looks for logic that is there twice. Then the owner tries it online with a video of their own. The owner decides about merging.
