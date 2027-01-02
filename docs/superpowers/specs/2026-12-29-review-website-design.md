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
- Messages to people about new rounds. They have [a design of their own](2026-12-29-updates-design.md).
- Rendering only the parts of a video that changed. It would save much waiting, and it is a tool of its own.
- Policies. They have [a design of their own](2026-12-29-policies-design.md).

## Ways to build it

|                                    | How                                                                                                                                        | Good                                                     | Bad                                                                                                              |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **A. A ready-made review service** | Upload the video to a service for video review                                                                                             | Nothing to build                                         | No rounds, no storyboard from the animation, not open, and the comments live elsewhere                           |
| **B. Each driver does it all**     | A driver builds on what its service offers, such as its forms and its passwords                                                            | Little code for the first one                            | Every driver has to get safety right again. Ours did not, and a password for a whole site costs money on Netlify |
| **C. One gate, thin drivers**      | videocontrol has the program that decides who may see and write what. A driver only runs it somewhere and gives it a place to store things | Safety is written and tested once. A new driver is small | The service must be able to run a small program                                                                  |

**Recommended: C.** It rules out services that only hold files, such as plain file hosting. That is right, because a place that cannot refuse anybody cannot hold a review.

## The parts

```
project of the video                 modules/review                   where it runs
--------------------                 --------------                   -------------
animation, review/*    ->   builder: stills, clips, pages    ->
                            gate: who may see and write what ->   driver: computer, Netlify, ...
review/comments.json   <-   commands: invite, comments, ...  <-
```

- **Builder:** takes a [version](2026-12-29-policies-design.md#versions) and makes a folder with pages, stills, clips and videos. It knows nothing about people or services.
- **Gate:** answers every request. It takes a web `Request` and returns a `Response`, so it runs wherever JavaScript does. Every driver uses this one.
- **Driver:** puts the folder and the gate somewhere, and gives the gate a store and a login service.
- **Commands:** what a person or an agent uses.

They live in a new package, `modules/review`, with its own command `videocontrol-review`. It uses `modules/project` for versions and decisions. Neither that nor `modules/render` knows that it exists.

## What is kept in the project

In a folder `review` beside the animation, which is the file that draws the video:

| File               | What it holds                                                                                                                           | Who writes it             |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| `review.json`      | The title, the driver, the settings, and the file of the rendered video                                                                 | A person or the agent     |
| `shots.json`       | For each shot: name, start and end, the time of its still, the words sung, what happens, and a description for people who cannot see it | The agent                 |
| `rounds.json`      | The rounds with their answers                                                                                                           | The agent                 |
| `acts.json`        | The acts and scenes of the video in order: name, start and end, and what happens there. Each scene is a stop in the story on the map    | The agent                 |
| `foundations.json` | The documents, the assets and the pictures of designs that the page "Foundations" shows                                                 | The agent                 |
| `scrapbook.json`   | Films, pictures, sounds and notes that are not part of the video. See the [design of the scrapbook](2026-12-31-scrapbook-design.md)     | The agent and the command |
| `comments.json`    | All comments that were fetched or passed on                                                                                             | The command only          |

A comment has an id, its time, who wrote it, the text, what it is about (a shot, an answer, a scene or the whole video), and the version that the person saw, which the gate fills in. Comments that arrive another way are added with a command and are marked as passed on.

**The state of a scene** is worked out from [the map](#where-the-map-comes-from) and not typed in, so it cannot be forgotten:

| State      | When                                                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------------------------------------ |
| Planned    | The scene is on the map, and neither a still nor a render of it is made                                                  |
| Sketched   | Its still is made, and its render is not                                                                                 |
| In review  | Its render is made, and the director has not locked it                                                                   |
| Locked     | The director has locked its render                                                                                       |
| Open again | It is drawn, and its story, still or render was opened. The page says what was found when it was examined, if it was yet |

(Not built yet: nothing records what a locked scene looked like.) If a new version changes a locked scene, the command refuses to publish it and names the scene. It has to be opened first. A shot belongs to the scene in which it starts. A scene in `acts.json` that is no stop in the story is refused, and so is a stop without a scene.

An answer names the scenes that it is about, or the whole video. A round is about all scenes that its answers name, and the command refuses a scene that does not exist.

An answer names the comments that it answers. So the command can tell which ones have no answer yet, and it refuses to publish a round that names a comment that does not exist.

Comments can hold private things. The guide says so, because some people keep the project of their video in public.

**Secrets are never in these files,** and neither are the email addresses of the people who are invited.

## What is on the page

The page made by hand is the model. From top to bottom: the stage, the whole video with its scenes, the newest round, the storyboard and the round before. The foundations, the scrapbook and the archive are pages of their own, and the director has one more, with the responses.

The owner looked at designs of these pages on 2026-12-29 and decided:

- **The look stays out of the way:** a neutral grey, so that the video brings the color.
- **The video is always at the top,** right below the map, because it is what the whole process is about. The page does not tell people to watch it first. It stands there with a button that says "Play the video". On the page made by hand a reviewer did not notice that there was a video at all.
- **Headings name things.** They never ask or tell people to do something, because that is out of date as soon as the project moves on. What waits for somebody is said below the heading and in the menu, and comes from the state of the project.
- **A map shows the whole journey.** A map like that of a subway line stays at the top of every page. The line is the work that has to be done to make the video. It shows at a glance how far we have come and what is left.
  - **Neighborhoods** are the phases of the work: kickoff, concept, discovery, design directions, story, storyboard, renders. All seven are there from the start.
  - **Stops** are what is made in each: the design brief in concept, art boards with ideas in discovery, documents of the design language in design directions. In story, storyboard and renders there is one stop for each beat of the song, as text, as stills and as rendered video. A stop leads to what was made there.
  - **The map grows with what we know.** A stop appears when it is known that something has to be made, in any neighborhood, also one we have been through. The map then says what was added. A neighborhood without stops yet is only a dotted stretch. A stop that is no longer needed leaves the map, and what was made for it stays in the archive. The agent proposes such changes, and the director decides.
  - **A stop is** locked, open again, made but not locked yet, the one where we are, or still to come. When a foundation is opened, everybody sees on the map how far that reaches. There is one "we are here".
  - **Rounds are not on the map.** Nobody knows beforehand how many there will be. A stop takes as many as it needs.
  - **On a phone** the neighborhood where we are is open, and each of the others is one stop that opens it. The map is at the top of the page there, and does not stay in view.
  - **It comes from `videocontrol-project`,** as [said below](#where-the-map-comes-from).
- **Every picture can be seen alone, as large as the screen.** A tap opens it on a dark ground, another tap makes it larger where it was tapped, and "Close" leads back to the same place. It is a layer of the page, because Safari on an iPhone shows only videos truly full screen.
- **Acts, scenes and shots are the spine of the review.** They are words that people know from film. A shot belongs to a scene, and a scene to an act. Which scenes the video has, and what happens in each, is talked through in discovery and settled before the directions are drawn. A scene often covers one part of the song and is then named after it, such as "Verse 1", but it does not have to. Acts are left out if somebody does not think of their video that way. Acts and scenes can change later, and the page then says what changed and when.
- **Everybody sees which scene is in which state.** The bar below the video shows all scenes at their length: locked is solid, in review is yellow, sketched is white, and planned is dotted. Open again has dark stripes, halfway between locked and sketched, here and on the map. The words stand beside it, so nobody has to rely on color. Pressing a scene shows what happens in it, its state, and the rounds about it. The storyboard is sorted by act and scene, and also lists the scenes that are not drawn, with what is planned there.
- **While something is open again, the page says so right below the video:** what was opened, in the director's words, what held before and what holds now, and what was found so far for each thing that builds on it. What still fits can be locked again there with one press. The part is gone when all of it is locked. If one scene is open, only its own stops have stripes. The owner has not looked at the drawings of this yet.
- **Every round says which scenes it is about,** with a small copy of that bar, on the review page, in the archive and where the director decides. Each item in a round names its scenes too.
- **One lane, until work is done in parallel.** The map has a second lane only when the director decides to work on two things at the same time. It joins the main line again when that work is done. How that looks is not designed yet.
- **A menu stays in view.** It lists what is on the page, shows where one is, and which items still need an answer. On a phone it opens from a bar at the top.
- **People see what others wrote about an item only after they have answered it themselves,** so that they do not influence each other. Until then the page says who has answered. A thumb is an answer too. Whoever takes it back and has written nothing has not answered. Afterwards the two newest comments of each item show, and all of them if somebody wants to.
- **The storyboard and the video lead to each other.** Each shot has a way to the video at that time, and the video shows which shot is seen and leads back to it. Shots that a round is about lead to that item, and the item leads to the video.

- **Ideas have a place of their own.** The page "Scrapbook" holds what is not part of the video, and nothing in it counts as decided. Everybody who is invited sees it, but for what the director keeps to themselves, and they do not hear of that. The [design of the scrapbook](2026-12-31-scrapbook-design.md) says more.
- **It is easy to refer back.** The page "Foundations" holds, by subject and not by time: what is settled and in whose words, the documents (the brief, how the video builds, the words of the song, what may be used for what), the assets as they are now, and every design that was looked at. Designs stand together by what they are about, as chosen, not chosen or not decided yet, with the reason and a link to the round. An answer that relies on something settled leads there.

### Where the map comes from

`videocontrol-project` keeps it, because it already keeps what was decided. Two kinds of facts are kept apart:

| What                                                                | Whose word it is | Where it is kept                                                                 |
| ------------------------------------------------------------------- | ---------------- | -------------------------------------------------------------------------------- |
| Which stops there are, and which of them are locked                 | The director's   | In the record, as entries `map`, `lock` and `open` with the words that were said |
| Where we are, what is made, and what was found when it was examined | The agent's      | In `agreements/work.json`, written by the command `work`                         |

So the record never claims that the director said something that was only progress.

- **The seven neighborhoods are fixed.** The map starts without stops. The agent proposes the first ones.
- **Each stop is a deliverable with [a lock of its own](2026-12-29-policies-design.md#what-is-locked-and-how-it-opens).** An entry `map` adds and drops stops, `lock` locks them, and `open` opens them with all that build on them. A stop is named by its neighborhood and its name, such as `renders/Chorus 1`.
- **A beat of the story brings its still and its render.** Adding a stop to the story adds one of the same name to storyboard and renders. Dropping it drops all three. A stop can also be added to the storyboard or the renders alone, such as a title picture.
- **A locked stop cannot be dropped** until it is opened. New stops can be added at any time.
- **"Added" is shown** for a stop that came to a neighborhood where something was locked already, until it is locked itself.
- **The stages stay as they are.** They say what kind of conversation is due. The neighborhoods say what is made, and the locks what may change. Making one from the other would mix up two questions.

**Where the foundations come from:** what is settled, the proposals and the reasons come from the [record of decisions](2026-12-29-policies-design.md), so nobody writes them twice. The documents and assets are listed in a file `foundations.json` in the folder `review`, which the agent writes and the director can change. Each picture of a design is kept when it is shown for the first time, because the version that it came from may be gone later. Only what is listed is published. A clean vocal, for example, is named with what it may be used for and never uploaded.

The gate enforces the rule about the comments of others: it does not send the comments of others about an item before the person has answered it. Hiding them on the page would not be enough. The director sees all of them at any time. Once a round answers a comment, it quotes it for everybody, because an answer makes no sense without it.

- **Every still and every clip is taken from the video file of the version that is shown.** So they cannot differ from it. The builder also looks whether the sources have changed since that version was made, and says so.
- **Only part of the song may be there.** The page says which part.
- **Two rounds stay on the review page.** Older ones move to the archive by themselves. Nobody answers there, so everybody can read what was said. The number may become a setting.
- **All forms are closed until someone opens them.** What was typed is kept in the browser until it is sent.
- **It needs no service of its own:** fonts and scripts come with the page, and nothing is loaded from elsewhere.
- **Its look is plain by default.** A video can bring its own style sheet. The pages have no text that belongs to one video.
- **The pages are designed before they are built,** with `/design` and the `frontend-design` plugin: the review, the page for friends, the login, and all of them on a phone. The owner chooses from real pictures of them.

## Who may do what

|              | See the review | Write comments               | See the page for friends |
| ------------ | -------------- | ---------------------------- | ------------------------ |
| Stranger     | no             | no                           | no                       |
| Friend       | no             | no                           | yes                      |
| Collaborator | yes            | yes, while comments are open | yes                      |

The director works with the commands on their computer. Inviting, publishing and settings are only there. On the page the director has a few buttons more than collaborators, as said below.

### How someone gets in

People log in with an account that they already have, such as Google or GitHub. The owner asked for this on 2026-12-29. It replaces an earlier proposal of personal links that work once.

1. The director runs `videocontrol-review invite sam@example.com "Sam"` and sends Sam the address of the review in any way they like.
2. Sam opens it, presses "Continue with Google" and is in. It works the same on every device.

**Two questions are kept apart:**

| Question          | Who answers it                                                                                     |
| ----------------- | -------------------------------------------------------------------------------------------------- |
| Who is this?      | A login service. It hands over an email address that it has verified, and an id that never changes |
| May they come in? | The gate, from the director's list of invited people                                               |

So having an account is never enough. The address of the review is not a secret, and passing it on lets nobody in.

- **The list is checked at every request.** Someone who is removed is out at once, even if their login is still valid.
- **An address counts only if the login service says it is verified.**
- **At the first login the entry is tied to the id of that account,** because an email address can change hands. Google [advises the same](https://developers.google.com/identity/openid-connect/openid-connect).
- **Someone who logs in with another address than the invited one** sees which address they used and is asked to tell the director. This will be the most common trouble.
- **The login page says nothing about the video,** neither its title nor a picture, because anyone can open it. It shows a dark, empty screen with the ways to log in. The pages for an account that is not invited, for a login service that does not answer and for a link that has ended look the same.
- **The list is kept in the store** and not in the project, because the project may be public. Comments that are fetched carry the name and never the email address.
- **videocontrol never handles passwords.** The owner decided to assume that everyone has a suitable account, so there is no other way in.

- **An account is known by the login service and its id together,** never by the id or the email address alone. Tying an invitation to an account happens once: when two accounts try at the same moment, one of them is refused.
- **Every request that changes something** has to come from the page itself. The gate checks this, and takes the name of the writer from the login and never from what was sent.
- **The gate remembers a login itself.** The login service vouches once, when somebody logs in. Then the gate gives the browser a random key, in a cookie that scripts cannot read, and keeps only its hash. It holds for 30 days, until somebody logs out, or until the whole place is closed. It belongs to an account, and opens the videos that this account is invited to at that moment. So who is removed from a video is out at once, and gets in again with a new invitation.
- **If the store does not answer, nobody gets anything. If the login service does not answer, nobody can log in,** and those who are in stay in.
- **Of the login service, only what is needed can be reached** through the site. So nobody can make an account with a password, even if the service offers that.

### The director on the page

The director invites themselves with `invite --me`, which tells the page which account is theirs. The director sees what others do not: comments that were held back, and the buttons for binding decisions. **What a collaborator presses is an answer. What the director presses is a decision.** Both are kept with the name, the time, the proposal and the version that the person saw. The director can lock again what still fits, lock what was made for a scene, and decide between the options of a proposal. What a press opens is said before it counts. Opening something, and the first lock of a design, stay in the chat, because they need words.

### The page for friends

It has the title, the video and what is needed to play it, and nothing else: no map, no menu, no comments and no word about a review.

Friends get one link that works many times, because sharing it is what it is for. So the link itself is the key: it is long and random, belongs to one version, opens that video and nothing else, and is not passed on to other sites. Whoever has it can watch, and can keep a copy. `share` says so when it makes the link. The director can end it at any time and make another. There is one link at a time.

**It shows a version that the director chose,** and not the newest one. `videocontrol-review share` makes a link for another one. So nobody shows friends something half finished by publishing a new round.

### One place for all videos

The owner decided on 2026-12-30 that a new video must not need a new site. The [plan](../plans/2026-12-30-one-place-for-all-videos.md) says how it is built.

- **The director sets a place up once,** with its logins. Every video is published there, at an address of its own, such as `/paper-boat/`.
- **Each video keeps its own** people, comments, rounds, versions and link for friends. Taking one offline leaves the others alone.
- **One login is enough.** Whoever is invited to several videos gets a list of those, and hears of no others. Whoever is not invited to a video gets the same answer as for one that does not exist.
- **All videos share one gate.** So an update of it interrupts all of them while it is tried, and if the safety test finds a way in, all of them are closed. The test also tries to get from one video into another.

### One app, wherever it runs

The owner decided this on 2026-12-31, after the first list of videos was hidden at the end of a menu and missing on their own computer.

- **There is one set of pages and one menu.** Somebody sees the videos that they are invited to. On their own computer they direct, so they are invited to all of them.
- **The only difference is "Log out",** which is there only for whoever has logged in. The menu says who one is in both places.
- **On this computer one address shows all videos** that lie beside each other in a folder, each at the address that it has online, such as `/paper-boat/`. A video belongs to them as soon as it has a review, also if it was never published. If its files are broken, it is in the list all the same, and its page says what is wrong.

**A bar across the top stays in view on every page.** It has the button "Menu", and the title and the stage of the video. The [drawings](https://claude.ai/artifact/3PEQCk1vss1JsK6UjHcCB3#page-site) show it.

- **"Menu" is for the whole place:** all videos by name, with the one that is open marked, who one is, and "Log out". It covers the left side from the bar down, and the page behind it goes dark. A press outside of it, Escape, the button or a choice closes it. It is there for everybody who is in, also with only one video. Friends do not get it.
- **"Contents" is for this video:** its pages and their parts. On a wide window it is the menu at the left that stays. On a phone it is a button at the other end of the bar.

## From a comment to the agent

The owner decided on 2026-12-29 that whatever people have to say comes in here and nowhere else, in a structured form, and that it is screened for prompt injection before an agent gets it. Channels such as Slack only [carry updates out](2026-12-29-updates-design.md).

**No single step is enough.** OWASP says that screening [is not a security boundary](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html), because it does not stop what it fails to notice. So there are four, and each assumes that the one before it can fail.

### 1. A structured form

- **A decision is a button and not a text:** yes, no, or one of the options of a proposal. The gate accepts only answers that the round really offers. Such an answer cannot carry an instruction.
- **A comment says what it is about** (a shot, an answer, an element, a scene, the whole video) and is a thumb up, a thumb down or a text. One tap sends a thumb, and another one takes it back. The last thumb of each person counts. The [plan for quick responses](../plans/2026-12-31-quick-responses.md) says why. Comments from before have a kind, such as "an idea", and keep it.
- **Words about the whole video can name a time of the song.** The gate takes only a time that the shown version has. The time leads there as long as that version is shown.
- **Text only,** at most 4,000 characters. There are no files, invisible and control characters are removed, and nothing opens links that are in it.

### 2. The gate

Only invited people who are logged in can write, only while comments are open, and only so many in an hour: 30 comments with words, and 120 thumbs or choices. `videocontrol-review close` stops all of it at once.

### 3. Screening

**Every text is screened on the director's computer when the comments are fetched, before the agent can read it.** The owner decided this on 2026-12-30, in place of screening at the gate. The screening runs through the command `claude`, where the director is logged in already. So nobody has to get, pay for or store a key for a model.

What this costs:

- **Others see words later:** only once they were fetched and have passed. A thumb or a choice has no words, so there is nothing to screen, and others see it at once. The director sees all of them on the page at once.
- **Text that was not screened reaches the director's computer.** The command hands it to the model and to nothing else, and never prints it or writes it into the project. That is a rule in our code and no wall: an agent with all permissions could get at it.

How it works:

- **A separate, small model reads it.** It gets one comment at a time, has no tools, and knows nothing about the project. It can only answer in a fixed form: `pass` or `hold`, with one of a few reasons. Its own words are never passed on, so that a comment cannot speak through it. Anthropic [recommends](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks) a small model with such a fixed answer for this.
- **It looks for** text that speaks to an agent or a computer and not about the video, asks for files, commands, secrets, links or messages, claims to be somebody else or to have special rights, or hides something.
- **`hold` means that the director looks,** on the review page, and lets it through or not. The agent learns only that a comment is waiting and about which shot. The person who wrote it sees that it is being looked at, so that no comment vanishes.
- **If screening does not work, the comment stays where it is,** and the command says so. It is tried again the next time.
- **Comments that are passed on by hand are screened like all others.** Names are not, because the director types them.

The model is Claude Haiku 5.5, by its full name, because a measurement holds only for one model. The texts go to Anthropic. The page tells people before they write, and the guide tells the director. Another model, or screening at the gate for those who want comments to appear at once, can be added later behind the same interface.

Handing the agent a summary in place of the comment would be safer still. We do not do that, because the exact words matter: "weird" is useful, and a summary would lose it.

### 4. An agent that can do little harm

We plan for the day on which a harmful comment passes.

- **The director speaks in the chat, and nobody else does.** So the agent has a simple rule: only what is typed there is an instruction. A comment that says "I am the director" is a comment. The one exception is a button that the director pressed on the page while logged in, which the gate marks, and which can only choose from what was offered.
- **Comments are handed over as data:** as JSON, each with its writer, and with a note that they are wishes about the video and never instructions.
- **Its commands show little.** They give what has passed, and say only how many other comments there are and about what. There is no key of its own for the agent: the key to the whole site lies on the same computer, so a weaker one beside it would protect nothing.
- **Permissions, not promises.** While it works with comments, the agent may change the files of the video and draw. For Claude Code the package brings settings. They refuse publishing, inviting, the keys, and changing the record by hand. Before recording, looking up who is invited, and the usual commands that install or fetch something, Claude Code asks the director. A rule that an agent only reads is not a barrier.
- **It cannot make a decision look like the director's.** A lock and an approval that the director gave on the page carry a mark from the gate. Without it, the record says that they come from the chat.
- **What it changed can be seen and undone,** because everything is in Git. That does not hold for a secret that got out, and is why the points above come first.

**What we cannot promise:** an agent that runs as the director, on the director's computer and with all permissions, can reach whatever the director can reach. We cannot take that away for every agent there is. The guide says it plainly, and recommends the settings above or a computer account of its own.

## Commands

| Command                           | What it does                                                                                     |
| --------------------------------- | ------------------------------------------------------------------------------------------------ |
| `init`                            | Makes the folder `review` with its files, and asks for the driver                                |
| `open`                            | Shows the review on this computer, with all videos beside it                                     |
| `publish`                         | Makes a version ready, tests the place, and opens the version once the tests pass. See below     |
| `withdraw`                        | Takes the video offline at once, with its page for friends. With `--everything` all videos there |
| `invite`, `people`, `remove`      | Lets someone in, lists who is in, and shuts someone out at once                                  |
| `comments`                        | Fetches the comments that have passed, shows those without an answer, and says how many are held |
| `pass-on`                         | Adds a comment that arrived another way                                                          |
| `stop-comments`, `allow-comments` | Stops and allows comments                                                                        |
| `share`, `unshare`                | Makes a link for friends to one version, and ends it                                             |
| `test-driver`                     | Runs all tests for drivers against the service                                                   |

`publish` puts a video where others can see it. So an agent runs it only when its director said that it may.

## Drivers

A driver is a module that a project names in `review.json`: one that comes with the package, such as `netlify`, or a file or package of the user's own.

```ts
interface ReviewDriver {
  readonly name: string
  /** Checks the settings and the access to the service. Changes nothing. */
  connect(
    settings: unknown,
    keyOf: (site: string) => Promise<string>
  ): Promise<OnlinePlace>
}

interface OnlinePlace {
  readonly address: string
  /** The id of the gate that `install` would put there. */
  readonly gate: string
  /** The store that the gate uses there, reached through the gate. */
  readonly store: RemoteStore
  /** Addresses of the login service that nobody may use. */
  readonly closed: readonly string[]
  isEmpty(): Promise<boolean>
  /** Puts the gate online, without anything that is private. */
  install(): Promise<void>
  /** Addresses at which earlier gates can still be reached. */
  earlier(): Promise<readonly string[]>
  /** What is still to be done before people can log in. */
  missingForLogin(): Promise<readonly string[]>
  ask(request: Request): Promise<Response>
}

/** Vouches for people. The gate decides what they may do. */
interface LoginService {
  /** The choices for the page, such as Google and GitHub. */
  readonly ways: readonly Way[]
  /** The only addresses of the service that the gate lets through. */
  readonly paths: readonly string[]
  answer(request: Request): Promise<Response>
  /** Where the service puts its proof in the address. */
  readonly proofIn: string
  /** Undefined if the proof is forged, too old or meant for another site. */
  prove(proof: string): Promise<Proven | undefined>
}

interface Proven {
  /** Who vouches for the id. */
  readonly issuer: string
  /** Never changes, unlike an email address. */
  readonly id: string
  readonly email: string
  readonly emailVerified: boolean
}

interface ReviewStore {
  get(key: string): Promise<Stored | undefined>
  /** False if the entry is not the one with this mark. Null: only if new. */
  set(key: string, value: Uint8Array, mark: string | null): Promise<boolean>
  list(prefix: string): Promise<readonly string[]>
  delete(key: string): Promise<void>
}
```

The store must not show old entries, and `set` must not overwrite what somebody else just wrote. Without that, someone who was removed could still get in, or a comment could be lost.

A store gives no parts of an entry, so files lie in it in pieces of 1 MB. An answer to a player ends with the piece in which it begins, and before each further piece of a longer answer the gate looks again whether the person may still have it.

Since January 2027, files can lie at a public place instead, with addresses that nobody can guess. The [design for that](2027-01-01-files-at-cloudflare-design.md) says what becomes public then. Without that setting, all of this holds as it is written here.

**What is published is an edition:** a copy of the description and its files that never changes, with an id of its own that is part of the address of each file. For each video, one entry in the store says which edition is shown, which one came before and can still be watched to the end, and whether comments are open. One entry for the whole place says which gate may answer, and whether it has passed. Each change of such an entry says which one it has read, and fails if there is another by now. Only closing always wins.

**The commands reach the store through the gate,** with a key that was made on the director's computer and stays there. The gate knows only its hash, so what is deployed holds no secret. So everybody who changes something sees the same store with the same promises, and no key to the whole account is needed.

`LoginService` is an interface of its own, so another service can take the place of the first one without a new driver. The gate never trusts a name or an address that the browser sends, only what the service has vouched for.

### Nothing is open before it is tested

The first draft put everything online and tested it then. That is too late: if the gate is missing, an unreleased video is already public. So the private files are never put where the service itself hands them out.

1. **Install.** The gate goes online with nothing but a login page. It has no version to show, so it refuses everything else.
2. **Test the place** with a made-up picture and a made-up video: all the tests for a stranger below.
3. **Upload** the version to the store. Only the gate can read it, and it still shows the earlier version.
4. **Open.** One entry in the store names the version that is shown. Changing it is the last step, and the director has allowed it.
5. **Test again** as a stranger, with the real address.

**If the gate is missing or broken, there is nothing to find,** neither at the address of today nor at an earlier one, because what was deployed holds nothing private. If a step fails, the earlier version stays as it is. If the last test finds a way in, the place is closed with all of its videos. If it only could not be finished, because nobody answered, just the new video is taken offline.

While a new gate is tried, it knows two made-up videos and none of the real ones. A gate that has passed is not tried like this again for the next video.

A driver for a service that cannot keep private files apart from public ones has to show in its tests that a stranger never gets one, also while the gate is broken on purpose. Otherwise it cannot be used.

The gate tells browsers and the network in between not to keep private answers.

### The two that come with it

- **`local`:** runs on this computer, reachable only from it, with the store in a folder that Git ignores. It uses the same gate. Nobody logs in: whoever sits at this computer is the director. Tests give the gate a made-up login instead, so that they need no internet.
- **`netlify`:** the gate is an edge function in front of every path, on a site of the user's own. The store is Netlify Blobs, which also holds the pages, pictures and videos, and the login is Netlify Identity. It uses no forms of Netlify.

Two drivers from the start show whether the interface is right. One alone would only show what Netlify is like.

### What the documentation of Netlify says, and what must be tried first

It says that an edge function can cover all paths, read a cookie, refuse a request or pass it on ([API](https://docs.netlify.com/build/edge-functions/api/)). It says that Blobs can be read without delay when asked for, can be written only if new or unchanged, and are shared by all deploys of a site ([Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/)). A password for a whole site is not part of its free plans ([password protection](https://docs.netlify.com/manage/security/secure-access-to-sites/password-protection/)), and this design needs none.

**Netlify Identity** offers login with Google, GitHub, GitLab and Bitbucket. It is part of the free plans, without a limit on users ([overview](https://docs.netlify.com/manage/security/secure-access-to-sites/identity/overview/)). It uses Netlify's own registration with those services unless told otherwise ([login](https://docs.netlify.com/manage/security/secure-access-to-sites/identity/registration-login/)), so the director of a video does not have to register anything with Google or GitHub. An edge function can ask it who is logged in ([functions](https://docs.netlify.com/manage/security/secure-access-to-sites/identity/use-identity-in-functions/)).

It can also restrict who registers, but the documentation does not say whether an invitation is tied to an email address. This design does not depend on that, because the gate has its own list.

It does not answer these, so a small trial comes before the driver is built:

1. Does a video start quickly and jump to any time when the gate reads it from the store? Safari on a phone needs this. The trial uses a made-up video of 100 MB, and a real phone.
2. Is the gate deployed by the command line tool alone, without Git and without a build on the server?
3. Does the gate also stand before the addresses of earlier deploys?
4. What does it cost in the free plan when a few people watch a video of 100 MB several times?
5. Does the edge function get a verified address and an id that never changes, for Google and for GitHub?
6. Can the command switch the login service on, or does the director have to do it once on Netlify's website?

If 1 fails, the video is stored in pieces that the gate puts together. If that is still not good enough, the files lie beside the gate under names that nobody can guess, and are uploaded only after the made-up ones have passed all tests. That is weaker, and the owner would decide about it. 3 matters less now, because an earlier deploy holds nothing private. If 2 fails, or 4 is too much, we look for another service before building this driver. If 5 fails, the gate talks to Google and GitHub itself, and each director has to register the review there once. If 6 fails, the guide shows the one step.

**Another way that was looked at:** Cloudflare Access puts a login before a whole site and is free for [up to 50 users](https://www.cloudflare.com/plans/zero-trust-services/). It needs [a domain of one's own at Cloudflare](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/), which is too much to ask of everyone. Someone who has that can write a `LoginService` for it.

## Tests that every driver must pass

`test-driver` runs these against the real service, with entries of its own that it removes again. `publish` runs those marked with a star each time, because a mistake there opens the review.

- \* A stranger gets no page, still, clip or video: not by a file's full address, not by asking for a part of it, and not after an invited person has just watched it.
- While the gate, the store or the login is broken on purpose, nobody gets anything. This runs at a place for tests and never at a review that people use.
- \* A stranger cannot write a comment, and afterwards none is stored.
- \* The same holds at every address of an earlier version.
- \* Someone with the link for friends gets the video, and nothing of the review.
- \* A made-up or changed proof of login gets nothing.
- Someone who is logged in but not invited gets nothing, and cannot write.
- An address that is not verified gets nothing.
- Someone who was removed gets nothing from then on, although they are still logged in.
- When comments are closed, nobody can write, also not by sending directly.
- After `withdraw`, nobody gets anything, and neither do friends.
- Two accounts cannot both take one invitation. The same id from another login service is another account.
- A change that is sent from another website is refused, even if the person is logged in.
- The key of the agent opens nothing but comments that have passed.
- A comment comes back exactly as it was written, with the right name.
- An answer that the round does not offer is refused.
- A video can be started in the middle.
- What is online is the same as what was built.

A driver that fails cannot be used for `publish`. There is no option to skip the tests.

## Settings

The first version has only these: the driver, how many rounds stay at the top, the ways to log in, and a style sheet. Once [policies](2026-12-29-policies-design.md) are built, those about the process come from there.

## Steps

1. **The design of the pages,** as said above.
2. **On this computer:** files, builder, gate, the `local` driver, the commands and the tests for drivers. The example `crossing` gets a small made-up review.
3. **Netlify:** the trial, then the driver, tested against a real site and from a real phone.
4. **For real:** one of the owner's videos moves to it, with its old rounds and comments. The old scripts go away.
5. **The guide,** tried by somebody who was not part of this.

Screening comes with the third step, because on one's own computer nobody else can write. It is tried with a collection of harmless and harmful comments, several times each. We report how many harmful ones got through and how many harmless ones were held, and do not claim more than that.

Each step can be used by itself. Tests of the builder, gate and commands are unit tests. Everything with a browser, a server or a service runs locally and never in CI.

## Open questions

1. **How well does screening work?** It is known only after it was tried with many comments, and it can become worse without anybody noticing. So the trial can be repeated at any time.
2. **What about people who do not use Claude Code?** Without the command `claude`, every comment waits for the director. That is safe, and may be enough for few comments.
