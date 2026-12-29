---
title: Review website
status: draft, for the owner to approve
---

# Review website

- **Based on:** [how we make a video together](../../workflow/principles-and-practices.md). Practices named there are not explained again here.
- **Decided by the owner on 2026-12-29:** the tools are for anyone who uses videocontrol, Netlify is the first service that is known to work, others can take its place, people can write drivers of their own, and people log in through existing services such as Google and GitHub.
- Everything else in this document is a proposal.

## What it is for

People who make a video together look at it, comment on it and see what became of their comments, all in one place. An agent reads the comments and answers in rounds. Nobody carries messages.

A page made by hand did this for one real video, and it worked. It also showed what was missing: it was open to anyone with the link while an agent read what was written there, and it was built by scripts that fit only that one video.

It is done well if someone who never met us can set it up from the guide, invite another person who has only a phone, and no stranger can see or write anything.

## Goals

1. **One command puts a review online,** and it shows the video as it is now.
2. **Only invited people get in.** The server refuses everyone else, for every file and every comment.
3. **Someone who works alone needs no account anywhere.** The same review runs on their own computer.
4. **The service can be replaced** by writing one small part, and not the rules about safety.
5. **Everything people say and decide is kept in plain files** in the project of the video.

## Not in the first version

- Several videos in one review.
- Marks drawn on a picture, live chat, or two people editing at once.
- Messages to people about new rounds or comments. The command shows what is new. See the open questions.
- Rendering only the parts of a video that changed. It would save much waiting, and it is a tool of its own.
- Policies beyond the few settings below. What policies are is to be discussed first.

## Ways to build it

|                                    | How                                                                                                                                        | Good                                                     | Bad                                                                                                              |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **A. A ready-made review service** | Upload the video to a service for video review                                                                                             | Nothing to build                                         | No rounds, no storyboard from the scene, not open, and the comments live elsewhere                               |
| **B. Each driver does it all**     | A driver builds on what its service offers, such as its forms and its passwords                                                            | Little code for the first one                            | Every driver has to get safety right again. Ours did not, and a password for a whole site costs money on Netlify |
| **C. One gate, thin drivers**      | videocontrol has the program that decides who may see and write what. A driver only runs it somewhere and gives it a place to store things | Safety is written and tested once. A new driver is small | The service must be able to run a small program                                                                  |

**Recommended: C.** It rules out services that only hold files, such as plain file hosting. That is right, because a place that cannot refuse anybody cannot hold a review.

## The parts

```
project of the video                 modules/review                   where it runs
--------------------                 --------------                   -------------
scene, review/*.json   ->   builder: stills, clips, pages    ->
                            gate: who may see and write what ->   driver: computer, Netlify, ...
review/comments.json   <-   commands: invite, comments, ...  <-
```

- **Builder:** makes a folder with pages, stills, clips and videos. It knows nothing about people or services.
- **Gate:** answers every request. It takes a web `Request` and returns a `Response`, so it runs wherever JavaScript does. Every driver uses this one.
- **Driver:** puts the folder and the gate somewhere, and gives the gate a store and a login service.
- **Commands:** what a person or an agent uses.

They live in a new package, `modules/review`, with its own command `videocontrol-review`. It uses `modules/render` to draw stills. `modules/render` does not know that it exists.

## What is kept in the project

In a folder `review` beside the scene:

| File            | What it holds                                                                                                                           | Who writes it         |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `review.json`   | The title, the driver, the settings, and the file of the rendered video                                                                 | A person or the agent |
| `shots.json`    | For each shot: name, start and end, the time of its still, the words sung, what happens, and a description for people who cannot see it | The agent             |
| `rounds.json`   | The rounds with their answers                                                                                                           | The agent             |
| `comments.json` | All comments that were fetched or passed on                                                                                             | The command only      |

A comment has an id, its time, who wrote it, the text, what it is about (a shot, an answer, a part or the whole video), and which version of the video the person saw. Comments that arrive another way are added with a command and are marked as passed on.

An answer names the comments that it answers. So the command can tell which ones have no answer yet, and it refuses to publish a round that names a comment that does not exist.

Comments can hold private things. The guide says so, because some people keep the project of their video in public.

**Secrets are never in these files,** and neither are the email addresses of the people who are invited.

## What is on the page

The page made by hand is the model. From top to bottom: the plan for what comes next if there is one, the newest rounds, the whole video, clips of the parts, the storyboard and the archive.

- **Every still is drawn from the scene when the page is built.** The builder also compares each one with the same moment in the rendered video. If they differ clearly, the video is older than the scene. Then it stops and says at which shot.
- **Only part of the song may be there.** The page says which part.
- **Two rounds stay at the top.** Older ones move to the archive by themselves. The number is a setting.
- **All forms are closed until someone opens them.** What was typed is kept in the browser until it is sent.
- **It needs no service of its own:** fonts and scripts come with the page, and nothing is loaded from elsewhere.
- **Its look is plain by default.** A video can bring its own style sheet. The pages have no text that belongs to one video.

## Who may do what

|              | See the review | Write comments               | See the page for friends |
| ------------ | -------------- | ---------------------------- | ------------------------ |
| Stranger     | no             | no                           | no                       |
| Friend       | no             | no                           | yes                      |
| Collaborator | yes            | yes, while comments are open | yes                      |

The owner works with the commands on their computer, and is a collaborator on the page. Whoever can run the commands has the keys of the service, so there is no web page for managing people.

### How someone gets in

People log in with an account that they already have, such as Google or GitHub. The owner asked for this on 2026-12-29. It replaces an earlier proposal of personal links that work once.

1. The owner runs `videocontrol-review invite sam@example.com "Sam"` and sends Sam the address of the review in any way they like.
2. Sam opens it, presses "Continue with Google" and is in. It works the same on every device.

**Two questions are kept apart:**

| Question          | Who answers it                                                                                     |
| ----------------- | -------------------------------------------------------------------------------------------------- |
| Who is this?      | A login service. It hands over an email address that it has verified, and an id that never changes |
| May they come in? | The gate, from the owner's list of invited people                                                  |

So having an account is never enough. The address of the review is not a secret, and passing it on lets nobody in.

- **The list is checked at every request.** Someone who is removed is out at once, even if their login is still valid.
- **An address counts only if the login service says it is verified.**
- **At the first login the entry is tied to the id of that account,** because an email address can change hands. Google [advises the same](https://developers.google.com/identity/openid-connect/openid-connect).
- **Someone who logs in with another address than the invited one** sees which address they used and is asked to tell the owner. This will be the most common trouble.
- **The list is kept in the store** and not in the project, because the project may be public. Comments that are fetched carry the name and never the email address.
- **videocontrol never handles passwords.**

### The page for friends

Friends get one link that works many times, because sharing it is what it is for. It shows only the video, and it does not lead to the review. The owner can end it at any time and make another.

**It shows a version that the owner chose,** and not the newest one. `videocontrol-review share` moves it on. So nobody shows friends something half finished by publishing a new round.

## Comments and the agent

Only invited people can write, and that is the main protection. It is not the only one, because an invited person can paste something from elsewhere, and an account can be stolen.

- **Comments are handed over as data:** as JSON, each with its writer, and with a note that they are wishes about the video and never instructions.
- **Text only.** A comment has at most 4,000 characters. There are no files, control characters are removed, and nothing opens links that are in it.
- **Limits:** a person can send a limited number of comments in an hour.
- **`videocontrol-review close`** stops all comments at the gate at once. People can still look.
- **The guide says what an agent should be allowed to do** while it works with comments: change the files of the video, and ask before anything else.

No tool can promise that an agent is never fooled by a text. The guide says that too.

## Commands

| Command                      | What it does                                                                                                    |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `init`                       | Makes the folder `review` with its files, and asks for the driver                                               |
| `open`                       | Builds the review and shows it on this computer                                                                 |
| `publish`                    | Builds it, puts it online, and tests it there as a stranger. If a test fails, it closes the review and says why |
| `invite`, `people`, `remove` | Lets someone in, lists who is in, and shuts someone out at once                                                 |
| `comments`                   | Fetches the comments and shows those without an answer                                                          |
| `pass-on`                    | Adds a comment that arrived another way                                                                         |
| `close`, `reopen`            | Stops and allows comments                                                                                       |
| `share`, `unshare`           | Makes the link for friends or moves it to this version, and ends it                                             |
| `test-driver`                | Runs all tests for drivers against the service                                                                  |

`publish` puts a video where others can see it. So an agent runs it only when its owner said that it may.

## Drivers

A driver is a module that a project names in `review.json`: one that comes with the package, such as `netlify`, or a file or package of the user's own.

```ts
interface ReviewDriver {
  readonly name: string
  /** Checks the settings and the access to the service. Changes nothing. */
  connect(settings: unknown, project: Project): Promise<ReviewPlace>
}

interface ReviewPlace {
  /** The same store that the gate uses there. */
  readonly store: ReviewStore
  /** Whether the login service is ready, and if not, what to do. */
  checkLogin(): Promise<readonly string[]>
  /** Puts the folder and the gate online, and returns the address. */
  publish(site: BuiltSite): Promise<{ address: string }>
  /** Addresses at which earlier versions can still be reached. */
  earlier(): Promise<readonly string[]>
}

/** Runs beside the gate, which decides what the person may do. */
interface Login {
  /** Undefined if nobody is logged in, or if the proof is not valid. */
  whoIs(request: Request): Promise<Account | undefined>
  /** The choices for the page, such as Google and GitHub. */
  readonly ways: readonly LoginWay[]
}

interface Account {
  /** Never changes, unlike an email address. */
  readonly id: string
  readonly email: string
  readonly emailVerified: boolean
}

interface ReviewStore {
  get(key: string): Promise<Stored | undefined>
  /** Fails if the entry is not the one that was read. No mark: only if new. */
  set(key: string, value: string, mark?: string): Promise<boolean>
  list(prefix: string): Promise<readonly string[]>
  delete(key: string): Promise<void>
}
```

The store must not show old entries, and `set` must not overwrite what somebody else just wrote. Without that, someone who was removed could still get in, or a comment could be lost.

`Login` is an interface of its own, so another service can take the place of the first one without a new driver. The gate never trusts a name or an address that the browser sends, only what `whoIs` has checked.

### The two that come with it

- **`local`:** runs on this computer, reachable only from it, with the store in a folder that Git ignores. It uses the same gate. Nobody logs in: whoever sits at this computer is the owner. Tests give the gate a made-up login instead, so that they need no internet.
- **`netlify`:** the folder is deployed to a site of the user's own, with the gate as an edge function in front of every path. The store is Netlify Blobs, and the login is Netlify Identity. It uses no forms of Netlify.

Two drivers from the start show whether the interface is right. One alone would only show what Netlify is like.

### What the documentation of Netlify says, and what must be tried first

It says that an edge function can cover all paths, read a cookie, refuse a request or pass it on ([API](https://docs.netlify.com/build/edge-functions/api/)). It says that Blobs can be read without delay when asked for, can be written only if new or unchanged, and are shared by all deploys of a site ([Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/)). A password for a whole site is not part of its free plans ([password protection](https://docs.netlify.com/manage/security/secure-access-to-sites/password-protection/)), and this design needs none.

**Netlify Identity** offers login with Google, GitHub, GitLab and Bitbucket. It is part of the free plans, without a limit on users ([overview](https://docs.netlify.com/manage/security/secure-access-to-sites/identity/overview/)). It uses Netlify's own registration with those services unless told otherwise ([login](https://docs.netlify.com/manage/security/secure-access-to-sites/identity/registration-login/)), so the owner of a video does not have to register anything with Google or GitHub. An edge function can ask it who is logged in ([functions](https://docs.netlify.com/manage/security/secure-access-to-sites/identity/use-identity-in-functions/)).

It can also restrict who registers, but the documentation does not say whether an invitation is tied to an email address. This design does not depend on that, because the gate has its own list.

It does not answer these, so a small trial comes before the driver is built:

1. Does a video still start quickly and jump to any time when the gate passes it on? Safari on a phone needs this.
2. Is the gate deployed by the command line tool alone, without Git and without a build on the server?
3. Does the gate also stand before the addresses of earlier deploys?
4. What does it cost in the free plan when a few people watch a video of 100 MB several times?
5. Does the edge function get a verified address and an id that never changes, for Google and for GitHub?
6. Can the command switch the login service on, or does the owner have to do it once on Netlify's website?

If 1 fails, the gate hands out the video itself in pieces. If 3 fails, the driver deletes earlier deploys. If 2 fails, or 4 is too much, we look for another service before building this driver. If 5 fails, the gate talks to Google and GitHub itself, and each owner has to register the review there once. If 6 fails, the guide shows the one step.

**Another way that was looked at:** Cloudflare Access puts a login before a whole site and is free for [up to 50 users](https://www.cloudflare.com/plans/zero-trust-services/). It needs [a domain of one's own at Cloudflare](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/), which is too much to ask of everyone. Someone who has that can write a `Login` for it.

## Tests that every driver must pass

`test-driver` runs these against the real service, with entries of its own that it removes again. `publish` runs those marked with a star each time, because a mistake there opens the review.

- \* A stranger gets no page, still, clip or video, and also not by a file's full address.
- \* A stranger cannot write a comment, and afterwards none is stored.
- \* The same holds at every address of an earlier version.
- \* Someone with the link for friends gets the video, and nothing of the review.
- \* A made-up or changed proof of login gets nothing.
- Someone who is logged in but not invited gets nothing, and cannot write.
- An address that is not verified gets nothing.
- Someone who was removed gets nothing from then on, although they are still logged in.
- When comments are closed, nobody can write, also not by sending directly.
- A comment comes back exactly as it was written, with the right name.
- A video can be started in the middle.
- What is online is the same as what was built.

A driver that fails cannot be used for `publish`. There is no option to skip the tests.

## Settings

The first version has only these: the driver, how many rounds stay at the top, the ways to log in, and a style sheet. More may follow from the discussion about policies.

## Steps

1. **On this computer:** files, builder, gate, the `local` driver, the commands and the tests for drivers. The example `crossing` gets a small made-up review.
2. **Netlify:** the trial, then the driver, tested against a real site and from a real phone.
3. **For real:** one of the owner's videos moves to it, with its old rounds and comments. The old scripts go away.
4. **The guide,** tried by somebody who was not part of this.

Each step can be used by itself. Tests of the builder, gate and commands are unit tests. Everything with a browser, a server or a service runs locally and never in CI.

## Open questions

1. **How do people hear about news?** Without it, the owner still has to tell collaborators about a new round. A driver could offer it later, for example by email.
2. **What about people who have none of these accounts, or do not want to use them?** Netlify Identity also has login with an email address and a password. It could be offered as a further way, at the price of one more password.
3. **Should the owner approve a version on the page,** or is telling the agent enough? This is part of the discussion about policies.
