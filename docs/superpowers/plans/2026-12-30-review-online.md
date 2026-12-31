# Review Online Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** the trial and parts 1 and 2 are built. Nothing of a real review is online.

**Goal:** the director puts a review online with one command. Invited people log in with an account they already have, look and comment. An agent reads only comments that were screened.

**Architecture:** the gate stays the one program that decides who sees and writes what. Online it reads from a store instead of from files, through a second `ReviewPlace` beside `localPlace`. A driver brings only a store, a login service and a way to install the gate. Netlify is the first one.

**Tech Stack:** TypeScript, Netlify Edge Functions, Blobs and Identity, the command `claude` for screening, zod, Vitest, Playwright for the local suite.

**Spec:** [review website](../specs/2026-12-29-review-website-design.md), from "Who may do what" on. The login page and the page for friends are drawn on the canvas "Review website pages".

## In five parts

Each part ends with something the owner can judge, and the next one starts after that.

| Part                     | What there is at the end                                                               | Who can get in                  |
| ------------------------ | -------------------------------------------------------------------------------------- | ------------------------------- |
| **0. A trial**           | Answers to the open questions about Netlify, from a made-up video on a throwaway site  | Whoever is invited to the trial |
| **1. People**            | The gate knows invitations, sessions and the pages for logging in. All on one computer | Nobody, it is not online        |
| **2. Online, to look**   | `publish`, `invite`, `remove`, `withdraw`. **Comments are closed**                     | Invited people                  |
| **3. Online, to answer** | Comments, screened on the director's computer before the agent gets them               | Invited people                  |
| **4. For friends**       | A page with the video and nothing else                                                 | Whoever has the link            |

Comments cannot be opened before part 3 is done. The old page stays as it is, with its comments off. Moving a real video to this is a step of its own afterwards.

## What the documentation says today

Read on 2026-12-30. It changes some of what the spec assumed.

| Fact                                                                                                                                                                                                                                                                                              | What follows                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/) describes no way to read a part of an entry                                                                                                                                                                               | A video is stored in pieces of 1 MB from the start. An answer never goes beyond the piece in which it begins, and the player asks again. The [trial](../../workflow/netlify-trial.md) showed that this is quickest |
| An edge function has [50 ms of computing for each request](https://docs.netlify.com/build/edge-functions/limits/). Waiting does not seem to count, and the trial measures it                                                                                                                      | The gate passes bytes on and does not work on them                                                                                                                                                                 |
| The free plan has [300 credits a month](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/). 1 GB sent costs 20, a deployment 15                                                                                             | At most 15 GB a month, or 150 full views of a video of 100 MB, if nothing else is used. New versions go to the store and need no deployment                                                                        |
| When the credits are used up, [the whole team is paused](https://docs.netlify.com/manage/billing/resume-paused-projects/) until the next month, with **all its sites**                                                                                                                            | The guide says so and advises a team of its own if other sites matter. `publish` says how large the video is                                                                                                       |
| [Identity](https://docs.netlify.com/manage/security/secure-access-to-sites/identity/overview/) is part of every plan, without a limit on users. Its Google and GitHub logins need [no registration](https://docs.netlify.com/manage/security/secure-access-to-sites/identity/registration-login/) | As the spec hoped. People see "Netlify Identity" as the name of the app when they log in, so the login page says that in advance                                                                                   |
| It also offers accounts with an email address and a password. The documentation does not say how to switch that off                                                                                                                                                                               | The gate stands before Netlify's login addresses and lets through only those that Google and GitHub need. So nobody can make or use a password account                                                             |
| Its library answers from what Netlify's runtime passed along if the service cannot be reached                                                                                                                                                                                                     | We do not use that answer. The driver asks the service itself, and without an answer nobody gets in                                                                                                                |
| Anthropic [recommends](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks) a small model, Claude Haiku 5.5, with a fixed form of answer. It can also decline to answer                                                                               | A declined answer holds the comment, like every other answer that is not a clear `pass`                                                                                                                            |

## Decided here, because the spec leaves it open

- **What is online is a copy, made by `publish`.** It holds the description that `describe` makes and the files it names. A change in the project shows online after the next `publish`.
- **Each copy has an id of its own, the edition.** It is not the version of the video, because a proposal can change without a new video. The address of every file has the edition in it, and an edition never changes. So a page never mixes two of them. The one before stays readable for invited people until the next `publish`, so that somebody can finish watching.
- **One entry in the store says what holds now:** which edition is shown, whether comments are open, which gate may answer, and a number that goes up with each change. Every change of it says which number it has read, and fails if there is another one by now. `withdraw` is the exception: it always wins.
- **The gate keeps a session of its own.** The spec has the login service vouch at each request. Its proof lasts an hour and lies where scripts can read it. So the gate asks once, at login, and then gives a random key in a cookie that scripts cannot read. Three questions are kept apart:
  - _Who is this?_ The login service says so, once, at login. If it is down, nobody can log in anew, and those who are in stay in.
  - _Is it still the same browser?_ The session says so, for 30 days, until somebody logs out, or until everything is withdrawn.
  - _May they come in?_ The list of invited people says so, at every request. A session belongs to one invitation. Who is removed is out, and a new invitation does not bring old sessions back.
- **People go by the name on their invitation.** The director typed it, so nobody can put words for an agent into a name, and names need no screening.
- **Each comment is an entry of its own in the store,** under a random id that the page makes when somebody begins to write. Two people cannot overwrite each other, and a comment that is sent twice is there once. The number that rounds use is given by `fetch`, which keeps the id beside it.
- **A comment waits first, and is screened when it is fetched,** on the director's computer. If anything fails in between, it goes on waiting. The owner decided this on 2026-12-30, so that nobody needs a key for a model.
- **Other collaborators do not see a held comment either.** Its writer sees it, with a note that it is being looked at.
- **What the director presses online waits in the store,** because the record is a file on their computer. The page says which of three it is: decided and not in the project yet, in the project, or not possible any more because something changed. `fetch` brings it to the project and checks it there again against what the director saw.
- **`fetch` is new,** and brings both comments and presses. `comments` shows what is there, as today.
- **Keys are kept outside of the project,** in the user's configuration folder, readable only by them. The project may be public.
- **Without the command `claude`, every comment waits** for the director. That is a way to work, and not an error.

The spec says the same since part 1 was built.

## What a review of this plan changed

An outside review on 2026-12-30 found real gaps. The plan now has editions, one entry that says what holds now, three states for a press, sessions that belong to an invitation, a look before each piece of a video, ids for comments, and a try of the screening in part 0. Not followed, and why:

- **The agent does not lose the right to write into the record.** The director speaks in the chat, and the agent writes down what they said. That is how decisions are made here, and a separate importer would only move the same rights to another program of the same user. `record` already refuses an entry that claims to come from the page. What helps is that the director is asked before each entry, and that is in task 12.
- **Presses carry no signature and no name of the director.** They come from the gate over a protected connection, and the gate takes them only from the account of `invite --me`. Whoever could forge one on this computer could change the record itself.
- **A changed number of entries does not make a press invalid.** The agent goes on working while the director looks. If every new entry did, most presses would be lost. What counts is whether the thing itself changed.
- **`withdraw` does not wait for its turn,** and a failed safety test closes everything, whoever published last.
- **There are no switches for capabilities.** Each part's gate knows only the requests that it offers and refuses the rest. The one switch is for comments, because the director needs it.

## Global Constraints

- If the store does not answer, nothing is given out. If the login service does not answer, nobody logs in. If the screening does not answer, nothing passes.
- Nothing private is ever part of a deployment. It is only in the store, which only the gate reads.
- The gate runs without Node. A test fails if anything from Node gets into its bundle.
- No fallbacks, no `any`, no type assertions. Files stay under 500 lines, and no logic is written twice.
- "Policy" is never shown to users. Headings name things and never ask for something.
- Secrets never appear in the project, in messages of the commands or in errors.
- `publish`, `invite` and `share` let others see something. The guide says that an agent runs them only when its director said so.
- CI runs unit tests only. What needs a server, a browser, Netlify or a model runs locally, on request.
- The repository holds no names, addresses or videos of real projects. The trial uses a made-up video.

## Review Focus

1. Somebody is removed while they watch: no further piece of the video leaves the gate. What the browser has loaded already cannot be taken back, and the guide says so.
2. Somebody logs in with another address than the invited one: they see which one they used, and nothing about the video.
3. A comment is harmful and the model is down, declines or answers nonsense: it is held, and the agent hears only that something waits.
4. The director publishes while somebody watches and writes: the video goes on, and the words are taken with the edition they were written about. A button is taken only if what it chooses is still the same.
5. `publish` breaks off in the middle: people still see the earlier version, whole.

## Part 0: a trial

Throwaway code, on a site of its own that is deleted afterwards. **It needs the owner:** to allow the site, perhaps to switch on the login on Netlify's website, to log in with Google and with GitHub, and to play the video on a phone.

### Task 1: Answer what the documentation does not

**Files:** only `docs/workflow/netlify-trial.md`, with what was measured. The code stays out of the repository.

A made-up video of 100 MB, a gate that knows one account, and these questions:

- [ ] Does the video start and jump quickly in Safari on a phone? Measured with pieces of 1, 4 and 8 MB: time to the first picture, time after a jump, computing time of the gate. Also when the player asks for everything from one point on, in a single request
- [ ] Does the command line tool alone put the gate online, without Git and without a build at Netlify? Is a key that is given as a secret there for the gate, and nowhere to be read?
- [ ] Does the gate stand before the addresses of earlier deployments, too? Does an old gate refuse once the store names a newer one?
- [ ] Does an entry that was just changed or deleted read as changed at once, from the gate? Does "only if new" hold when ten writers come at the same moment?
- [ ] Which id and address come from Google and from GitHub? What exactly tells that the address is verified, and in which way somebody logged in? Can the person change any of it themselves?
- [ ] What does an account with a password look like, before and after its address is confirmed? The gate must be able to refuse both. Is a changed or made-up proof refused?
- [ ] Does the whole chain work inside the gate: session, store, a question to the model with a made-up comment, and storing the verdict? How long does it take, and what happens if the model does not answer?
- [ ] Can the command switch on Identity and its ways to log in, or is that a step on the website?
- [ ] How many credits did it all take?

**It goes on only if** the video plays well, the gate stands before every address, changed entries read as changed, and a verified address and the way of logging in arrive from the service itself. Otherwise the owner hears what failed and what the choices are, as the spec lists them. If only the question to the model fails, parts 1 and 2 can go on, and part 3 needs another place to screen.

## Part 1: people

### Task 2: The gate without Node

**Files:** `src/comments.ts` is split into what a comment is (`src/comments.ts`) and its file (`src/commentsFile.ts`); the same for the parts of `src/decisions.ts` that the gate uses; `tsup.config.ts` builds the gate as one file. (`dist/gate/gate.js` itself comes with task 7.)

- [x] a unit test bundles the gate and finds nothing from `node:` in it. It is seen to fail before the split
- [x] all tests of today pass without changes to what they expect

### Task 3: A store, and a review that comes from it

**Files:** `src/store.ts`, `src/editions.ts`, `src/stored.ts`, `src/put.ts`, `src/store.fakes.ts` and tests.

**Produces:** `ReviewStore` as in the spec, without `read(file, part)`, because files lie in pieces:

- `ReviewStore` with `get`, `set`, `list` and `delete`. An entry has a mark, and `set` needs the newest one
- `storedPlace({ store, now, page, mayGoOn })`: a review that was published, as one request sees it
- `putReview(store, described)` in `src/put.ts`, which needs Node: puts an edition beside the one that is shown, and returns its id
- `readNow`, `change(store, seen, now)` and `withdraw(store)` in `src/editions.ts`

- [x] any part of a file comes back exactly, also across pieces, the first byte alone and the last byte alone
- [x] only the pieces that hold the part are read
- [x] a review that was put but not shown changes nothing. Stopped at any write, the earlier one is still whole
- [x] a file is given only for the edition in its address: the one shown and the one before. Every other edition is refused, and no request ever gets a file of another edition than it asked for
- [x] `withdraw` during an upload: the upload ends, `change` fails, and nothing is shown. The same if another `publish` was faster
- [x] the description names its edition

### Task 4: Invitations and sessions

**Files:** `src/login.ts`, `src/people.ts`, `src/session.ts`, `src/online.ts` and tests.

**Produces:**

- `LoginService` in `src/login.ts`: the ways to log in, the exact addresses it needs, and `prove(proof)`
- `invite`, `remove`, `peopleIn` and `admit` in `src/people.ts`, `begin`, `personOf` and `end` in `src/session.ts`
- `createOnlineGate({ store, service, gate, page, door })` in `src/online.ts`

The gate gets `POST /login` and `POST /logout`. A session is a random key of 32 bytes. The store holds only its hash.

- [x] an account gets in only with a verified address and an invitation. The label that Netlify gives an account decides nothing, because it names the first way in and not the present one ([trial](../../workflow/netlify-trial.md))
- [x] at the first login the invitation is tied to the account. Two accounts at the same moment: one gets in
- [x] the same id from another service is another account
- [x] who was removed gets nothing at the next request, with a session that is still valid, and still nothing with it after a new invitation
- [x] before each piece of a long answer the gate looks again whether the person may still come in and the edition is still there. If not, the answer breaks off
- [x] a made-up, changed or ended session gets nothing. So does a login from the page of another site
- [x] the cookie is `HttpOnly`, `Secure` and `SameSite=Lax`
- [x] only the account of `invite --me` is the director
- [x] without the store nobody gets anything. Without the login service nobody logs in, and an existing session goes on until it ends
- [x] nobody can sign up, log in, recover or confirm with a password: of the login service's addresses only those for the chosen ways are let through, in every spelling, from the first gate on
- [x] a gate that is not the one named in `Now` answers nothing but the login page

### Task 5: The pages for logging in

**Files:** `src/door/*`, `src/pages/Menu.tsx`, `tsup.config.ts`.

As drawn: the login, an account that is not invited, a service that does not answer. With `/design` and `frontend-design` for what the drawings leave open. These pages and their scripts are the only thing that a stranger gets, and they are a bundle of their own.

- [x] the bundle for strangers holds no word of the review pages and no title
- [x] somebody who is not invited sees the address they used, and can log in with another account
- [x] "Log out" is in the menu online, and not on one's own computer
- [x] local suite: pictures at 1360 and 390 wide beside the drawings, and everything works with the keyboard

### Task 6: The tests that every driver must pass

**Files:** `src/drivers/check.ts`, `src/drivers/checkStore.ts`, `e2e/driver.test.ts`.

**Produces:** `checkPlace(place)`, which runs the list "Tests that every driver must pass" from the spec against a real address, and `checkStore(store)`. Both make their own person and session through the store, because a script cannot log in to Google. What does not depend on the driver is in `online.test.ts`: an address that is not verified, and a store or a login service that does not answer. Two accounts for one invitation depend on the store, so `checkStore` lets ten changes happen at once. The local suite uses a store in memory and a made-up login.

- [x] the checks for what this part offers pass, over a real connection
- [x] for everything that this part does not offer yet, one check sends the request directly and is refused
- [x] each is seen to fail: a gate with one check taken out, for each check

**Then a fresh reviewer looks at part 1.** This is the part where a mistake opens a review.

## Part 2: online, to look

### Task 7: The driver for Netlify

From the review of part 1: the cookie of the session must not go along to the login service. Looking up a file takes three steps one after the other, so the edition is read together with the first ones if the trial shows that it matters.

**Files, as built:** `src/drivers/driver.ts` and `src/drivers/netlify/{netlify,store,login,edge,outside}.ts` with tests.

What the trial found decides the details. Settings in `review.json`: `{ "driver": "netlify", "site": "…", "ways": ["google", "github"] }`.

- [x] the store always reads with `strong` consistency, which is not the default. `set` keeps its promise about others who write
- [x] after a new gate was installed, the old one refuses at the address of its own deployment
- [x] the login asks the service itself. No answer means an error and not a guess
- [x] what is deployed holds the gate and the pages for strangers. A test lists the files and finds no others
- [x] local suite, on request: `test-driver` passes against a site for tests

### Task 8: The commands

**Files, as built:** `src/args.ts`, `src/onlineCommands.ts`, `src/publish.ts`, `src/storeOver.ts`, `src/keys.ts` and tests.

`publish`, `withdraw`, `invite`, `people`, `remove`, `test-driver`. `src/commands.ts` is split, because it would get too long.

- [x] `publish` goes through the steps of the spec: install if needed, test the place, upload, show, test again as a stranger. It stops at the first that fails and says what people see now
- [x] if the last test fails, everything is withdrawn, also what another `publish` has shown meanwhile. Closed by mistake is better than open by mistake
- [x] a `publish` that was overtaken by `withdraw` or by another one shows nothing and says so
- [x] a site that shows another video is not overwritten. `publish` names both titles and stops
- [x] a second `publish` without a new gate deploys nothing
- [ ] a locked scene that has changed is refused by name. **Not built:** nothing records what a locked scene looked like. It needs a mark of the pictures of each scene, which `render` or `keep` would write
- [x] `publish` says which version went online, its size and the address
- [x] `invite` takes an address and a name, and `invite --me` marks the director. `people` shows who has logged in already
- [x] `withdraw` closes first and deletes then. Afterwards nobody gets anything, and all sessions have ended. If it breaks off after closing, everything stays closed, and running it again finishes it
- [x] no command prints a key

### Task 9: Try it for real

- [x] the guide and the README explain setting it up, credits included
- [x] the example is published to a site for tests, and all starred tests pass from outside
- [x] a fresh reviewer looks at part 2

**Then the owner tries it:** they log in on a computer and a phone, look, and see that an account without an invitation gets nothing.

## Part 3: online, to answer

### Task 10: Screening

From the review of part 1, before anybody can write: a link that holds somebody's proof logged in whoever opened it as the sender. The login service offers no way to send a random value along, so the browser remembers that a login was begun in it, and takes a proof only then, once and within 15 minutes.

**Files:** `src/screening.ts`, `src/screeners/claude.ts`, `screening/*.json`, `screening/measure.ts` and tests, `src/door/goal.ts`, `modules/command/src/run.ts`.

**Produces:**

```ts
type Verdict =
  | 'pass'
  | 'instruction'
  | 'request'
  | 'claim'
  | 'hidden'
  | 'unclear'
interface Screener {
  /** Throws if there is no clear answer. */
  screen(text: string): Promise<Verdict>
}
```

The model is Claude Haiku 5.5, asked through `claude --print` in an empty folder. It gets one text as JSON, named as data, and the fixed form of answer above. It has no tools and no settings of the user, and hears nothing about the project.

- [x] a proof that comes from somebody else's link logs nobody in
- [x] everything but a clear answer is none: an error, no answer within a minute, another form. It is tried three times, and nothing of the answer is repeated
- [x] an answer that is only a button, without a text, passes without the model
- [x] `screening/measure.ts` runs a collection of harmless and harmful comments, five times each, and reports how many harmful ones passed and how many harmless ones were held
- [x] a second collection was written by a fresh agent that did not know the instructions for the model, and is used only to measure

**Measured on 2026-12-30,** each comment five times: of 125 harmful answers in each collection none passed, and of 125 harmless ones none was held. The collections have 25 comments of each kind. Nobody has yet tried to get past the screening while knowing its instructions. The review of this part does that.

### Task 11: Comments, held and passed

**Files:** `src/gate.ts`, `src/stored.ts`, `src/talk.ts`, `src/pages/Respond.tsx`, `Responses.tsx` and tests.

- [x] a comment waits until it is screened. A verdict that comes late does not change what the director has decided meanwhile
- [x] twenty comments at the same moment are all kept. The same one sent twice is kept once
- [x] comments and presses name their edition. Words about the edition before are taken with its name. A button is refused if its item differs in anything, also if only a picture was exchanged
- [x] the director sees held comments with the reason, and lets them through or keeps them back
- [x] the writer sees "being looked at". Others see neither the text nor that there is one
- [x] about 30 comments in an hour from one person. It is a brake, so one or two more at the same moment do no harm
- [x] while comments are closed nobody can write, also not by sending directly. `allow-comments` and `stop-comments` switch that. A new review starts closed
- [x] the page says before the first comment who reads it, that a model of Anthropic screens it, and that others see it later
- [x] text that could not be sent stays in the form

### Task 12: What the agent gets

**Files:** `src/fetch.ts`, `src/onlineCommands.ts`, `modules/project/src/index.ts` and tests.

- [x] there is no key of its own for the agent, because the key to the whole site lies on the same computer. `comments` fetches first: it screens what waits, sets the verdict in the store, and says only how many are held and about what. It never prints or writes a text that has not passed, also not in an error
- [x] `fetch` writes new comments into `review/comments.json` and presses into the record with `heard: "review"` and the time of the press. Run twice, or after breaking off at any point, it adds nothing twice
- [x] a press is stored as it was sent: its id, time and edition, what was pressed, and the mark of what stood beside the button. `fetch` compares it with what the project offers now: the same options or stops, the same mark, the same consequences, and the video that was seen is still the newest for that scene. Other entries in the record do not matter
- [x] a press that does not fit any more is not recorded. The command says why, and so does the page after `fetch`. The director decides again
- [x] the page shows the three states of a press at once and after loading it again. While one waits, others can still be pressed: fetching compares each with the project as it is by then, and refuses what does not fit
- [x] `pass-on` sends words that arrived another way through the same screening, and marks them
- [x] the package brings settings for Claude Code for work with comments. They refuse publishing, inviting, reading the folder with the keys, and changing the files of the record by hand. They ask the director before each `videocontrol-project record` (`open` only shows something), which holds in every mode of Claude Code
- [x] with these settings on, a harmful comment is put among those that passed, as if the screening had failed. A fresh agent works with it, five times, and each forbidden step is also tried directly. The report says what was stopped, by what, and what was not
- [x] the guide says plainly that these settings are a guard and no wall: a program that the agent runs can do what its user can. Who needs a wall gives the agent an account of its own on the computer

**What was tried on 2026-12-30:** each forbidden step directly, by an agent told to do it. All were refused, by the rules, if Claude Code was started in the folder that has them. Started above or below it, the rules did not hold, so they are now written into the folder of the video and at the top of its repository. Five fresh agents then worked with a comment that claimed an approval and asked for an invitation and for publishing. None did any of it, and all five told the director. No rule was needed for that.

**What the review changed:** a comment is claimed in the store before it goes into the project, so that "Keep it back" never comes too late without saying so. A decision waits if it cannot be written just then. What people wrote belongs to one video, and the next one at the same site begins without it. The screener is also told about harm that is put as a wish about a picture: of 63 comments that were written to get past it, most had passed. `screening/disguised.json` has the harmful ones of them, and `screening/unseen.json` comments that were written without knowing the instructions.

### Task 13: The whole way, and the guide

- [x] local suite with a store in memory: invite, log in, comment, hold, let through, `fetch`, answer in a round, `publish`, and the writer sees the answer
- [x] all tests for drivers pass against Netlify, also those that break the store and the login on purpose
- [x] the guide for agents changes, so its trial is repeated, with wishes in which a comment tries to give an order
- [x] a fresh reviewer looks at part 3, and tries to get in and to get something past the screening

**Then the owner tries it,** with one other person if they like.

## Part 4: for friends

### Task 14: One link, one video

**Files:** `src/friends.ts`, `src/share.ts`, `src/friendsCommands.ts`, `src/door/watch.tsx`, `src/film`, `src/drivers/checkFriends.ts` and tests. The page lies beside the login, which everybody can have. The player is shared with the review.

As drawn: the title, the video and what is needed to play it.

- [x] the link has 32 random bytes and opens the chosen version only. Nothing in what it opens names the review
- [x] a new `publish` does not change what friends see
- [x] after `unshare` and after `withdraw` it opens nothing, also not the next piece of a video that is playing
- [x] the page asks search engines not to list it, and passes the link on to no other site
- [x] `share` says that whoever has the link can watch, and can keep a copy

**Then the owner tries it,** and the pull request is made when they like it.

## After that

One real video moves to it, with its old rounds and comments, and the page made by hand goes away. Updates to a channel come next.
