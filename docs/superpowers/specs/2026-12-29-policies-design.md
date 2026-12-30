---
title: Policies
status: draft, for the owner to approve
---

# Policies

- **Based on:** [how we make a video together](../../workflow/principles-and-practices.md), above all its parts on policies, on the stages and on locks.
- **Decided by the owner on 2026-12-29:** a policy captures an intent. Every project sets its own, and we recommend a standard set. Exceptions, changes and updates are always explicit. Some policies are about the process and some are creative. Creative ones are discovered in conversation, chosen from ready-made ones, or made to measure. The word "policy" is ours and is not used with the people who make a video.
- **Decided by the owner on 2026-12-29, after the first version was built:** there is not one lock but one for each deliverable, and opening one opens all that build on it. The parts about stages, entries and locks below describe this.
- Everything else in this document is a proposal.

## What it is for

People tell an agent once what matters to them. It holds from then on, in this video and where they want it in the next, until somebody says openly that it does not.

It is done well if a new session of the agent, which remembers nothing, knows what was agreed, at which stage the video is and what may be changed now.

## Goals

1. What was agreed is kept as an intent, in words that people recognize as theirs.
2. Nobody departs from it in silence, and least of all the agent.
3. A project can take, change, leave out and add.
4. The stage of a video, and what is locked, can be looked up and is not a matter of memory.

## Not in this design

- Policies that are code. If a project needs one, we will know by then what it has to do.
- A tool that judges whether a policy was met artistically.
- Who has the final say. That is always the director.
- Safety. Keeping strangers out of a review belongs to the [review website](2026-12-29-review-website-design.md) and cannot be set aside here.

## Ways to build it

|                                     | How                                                                                                                                   | Good                                                   | Bad                                                                                                         |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| **A. Notes for the agent**          | Everything stands in one text that the agent reads                                                                                    | Nothing to build. This is what we did                  | Nobody sees what is in force, what was an exception, or what is locked. It grows until parts are overlooked |
| **B. Plain files and a small tool** | One readable file for each policy and one record of decisions. A tool shows what holds now and refuses the few things that it can see | People and agents read the same files. Little to build | The tool sees only what goes through it                                                                     |
| **C. Settings and code**            | Policies are programs or fields that a tool carries out                                                                               | Strict                                                 | An intent does not fit into a field, and few people could write one                                         |

**Recommended: B.** It keeps the words in front and still gives a tool something to hold on to.

## Where they are kept

```
my-videos/
  agreements/                 for all videos of this project
    choruses-build.md
    decisions.json            what was decided about these
  videos/
    some-song/
      agreements/             for this video only
        decisions.json        the record of this video
```

The folder is called `agreements`, because people open it. In code and in our own documents they are policies.

**Two places, and the video wins over the project.** A policy of the video with the same name takes the place of the one of the project, and the record says why.

**A repository with a single video** has only one folder `agreements`, that of the video. It holds everything.

**The standard set is not a third place.** It is something to take from:

- `init` copies the policies about the process into the project, with a note of the version. What is in the folder holds, and what is not there does not. So a policy is left out by removing it, with an entry in the record.
- Creative ones are not copied. The agent knows them and offers one when the conversation leads there. It holds once it is in the folder.
- An update of ours never changes anyone's project by itself. `compare` shows what is different in a newer set, and people take over what they want.

## What a policy looks like

```markdown
---
name: choruses-build
title: The intensity builds over three acts
kind: creative
stages: [discovery, direction, making]
from: standard 1
questions:
  - id: where
    ask: Where do the acts, the climax and the settling fall?
  - id: carrier
    ask: What in the picture carries the intensity, and how strong is it in each scene?
  - id: held-back
    ask: What is held back early, so that there is room to grow?
---

## Intent

The song rises to one climax and then settles. The picture carries that, too.

## In practice

All choruses, the climax and the ending are looked at side by side.
```

- **`Intent` is the one part that every policy needs.** The others are there when they help.
- **The agent never makes up an intent.** If nobody said why, it asks. If the person has no reason to give, the file says so. That is fine too.
- **`stages`** says when it matters, so that the agent reads what it needs now and not everything at once.
- **`questions`** are answered anew for each video, before the design language is locked. The answers stand in the record of the video.
- **`guard`** can name one of the few checks that the tool has, and `settings` its values, such as how many rounds stay at the top. A check belongs to its policy: a project that leaves out the policy does not have the check either, and an exception lets the one case through.

## Versions

Comments, locks, approvals and the page for friends all speak of a version. So there is one way to name one, and `modules/project` has it.

`videocontrol-project keep video.mp4` makes a version of a rendered video. **It puts a copy of the video into the folder `versions`, under the name of the version,** and an entry into `versions.json`. Neither is ever changed afterwards. So the next render may write over `video.mp4`, and what was approved is still there. Git does not follow the copies, because they are large.

| Part                                                                                                         | Why                                                                                                      |
| ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| The SHA-256 of the video file. Its first characters are the name of the version                              | Says exactly what people saw and heard, picture and sound                                                |
| The commit of the sources, and whether anything was not committed, both from the moment when rendering began | Where it can be made again                                                                               |
| The SHA-256 of the lockfile, of the sound and of the other files that the animation lists                    | Notices when something was exchanged that is not in Git, such as the song                                |
| The first picture, how many there are, and how many in a second. The list of shots with their times          | Which part of the song it shows. A comment about a shot finds its place, also after the shots have moved |

- **The video file is what counts.** An approval holds for this file and no other. Another file is another version, even if it looks the same, and is approved anew.
- **`render` writes down what a video was made from,** in a small file beside it that also holds the fingerprint of the video. `keep` refuses a video that does not fit its small file, for example because one of the two was exchanged.
- **Before a lock or an approval,** the tool looks whether the copy is there and still has its fingerprint.
- **A second copy somewhere else is up to the director,** and the guide says so. We do not promise that another computer draws every byte alike.
- **Work that must not change a picture** is compared with the approved version, picture by picture.
- **A shot keeps its name** when its time changes. That is enough to follow it from one version to the next.

## The stages

| Stage     | Begins with | Ends with                                                  |
| --------- | ----------- | ---------------------------------------------------------- |
| Kickoff   | `init`      | An entry `stage`, when the brief is agreed                 |
| Discovery | `stage`     | An entry `stage`, when there are directions to show        |
| Direction | `stage`     | The first `lock` of the design language                    |
| Making    | that `lock` | `approve`, which names a version                           |
| Rest      | `approve`   | An entry `stage` or `open`, when someone takes it up again |

**Stages only lead forward.** They say what kind of conversation is due. Opening a lock does not set the stage back, because the map shows where the work is.

**Proposals and making are one stage of the video,** because elements overlap: one is being drawn while the next is only an idea. Each element is a deliverable of its own in the design language, such as `directions/How the boat moves`, and has its own lock.

## The record of decisions

Entries are added and never changed. If something was wrong, a new entry says so.

| Entry       | What it says besides when and why                                                      |
| ----------- | -------------------------------------------------------------------------------------- |
| `stage`     | Which stage begins                                                                     |
| `answer`    | The answer to a question of a policy                                                   |
| `map`       | Which deliverables are added or dropped, and what they build on                        |
| `lock`      | Which deliverables are locked, what holds from now on, and what was looked at          |
| `open`      | Which deliverable is opened, and why. The tool adds all that open with it              |
| `proposal`  | An element, what is recommended, and the one decision that is needed                   |
| `decision`  | What was decided on which proposal, and what was turned down. It locks the element     |
| `exception` | Which policy does not hold, and for which case                                         |
| `change`    | Which policy is new, different or left out from now on, with its text before and after |
| `approve`   | Which version is good                                                                  |
| `response`  | What a collaborator answered to one proposal or one version. It binds nobody           |

**The stage and all locks follow from the record.** They are not kept anywhere else, so nothing can disagree.

**The record of the project** has only `change`, for what holds for all videos. If someone changes such a policy while working on one video, it stands there, and `status` shows it in every video. An exception always belongs to one video, so no other video can use it up. A video that leaves out a policy of the project says so with a `change` in its own record.

**An entry is written as a small file and given to `record`,** which adds its number and the time. For a change of a policy, `record` also writes the file of the policy, so that both happen in one step.

People may edit the files of policies by hand, too. The record keeps a fingerprint of each policy, made from what it says and not from its spacing. `check` compares them, and asks for the missing entry.

**Answers and exceptions belong to what they were about.** They keep the fingerprint of the policy as it was. If the policy changes later, an exception that was not used is void, and an answer is asked for again if its question changed. What was locked or decided stays so, because it does not depend on the policy any more.

**The whole record is played through each time that it is read.** Every entry has to be possible at its place: no approval before the design language was locked, and nothing opened that was not locked. A record that was edited by hand into something impossible is an error that names the entry. Policies are not applied to the past, because they may have been different then.

**Two sessions at once:** while `record` or `keep` works, a small lock file keeps others out. After a merge in Git, numbers that are there twice are an error.

**If something breaks off in the middle of a change of a policy:** the record is written first and holds the whole new text, so the file can always be made from it. The next command notices, says so and finishes it.

**An exception can name the one entry that it lets through,** such as the next `lock`. The entry that it lets through keeps its number, and with that the exception is used up. It stays in the record. An entry that nothing refuses uses no exception.

**At rest, only four entries are possible:** `stage`, `open`, `change` and `exception`. Whoever wants to go on says so first.

**The director decides,** and the director is whoever has access to the chat with the agent. So the tool does not ask for a name and does not check one. Everything that binds comes from there: a lock, a decision, an exception, a change, opening and approving. This is no policy, so a project cannot leave it out. What others say is a `response`, the only entry that names a person. It stands beside the proposal, also when two people contradict each other, and becomes a decision only when the director makes it one. Silence makes no entry.

**Each entry says how it came here:** `chat` or `review`. The agent writes it down in the director's own words. `review` means that the director pressed a button on the review page while logged in, and carries the mark of the gate. When the director tells in the chat what somebody else said, it is a `response` of that person.

**The tool cannot check that the agent wrote down what was said.** New entries are listed in the next round, where they are seen, and `status` says of a lock or an approval where it comes from.

### Who can see it

Records, comments and shots can hold names, lyrics and private words. `init` asks whether strangers can see the repository:

- **If not,** all of it is kept in Git. It is the memory of the project, and what is not in Git gets lost.
- **If they can,** or if nobody is sure, `agreements` and `review` are left out of Git, and `init` says that they need a backup somewhere else.

Rendered videos are left out in both cases. `check` finds private files that Git already follows in a repository that strangers can see.

### What is locked, and how it opens

An exception or a change is about a **policy**. It is never a way around something that was **decided**:

- **No policy is behind this.** Leaving out all policies does not open anything that was locked.
- **Only an entry `open` opens a lock.** The other two ways are a smaller wish that fits what is locked, or keeping the idea for another video.

**What builds on what.** The tool knows it from the map, so nobody has to remember it:

| A deliverable in  | Builds on                                                                     |
| ----------------- | ----------------------------------------------------------------------------- |
| Kickoff           | Nothing                                                                       |
| Concept           | All of the kickoff                                                            |
| Discovery         | The concept. Nothing builds on the boards themselves, because they hold ideas |
| Design directions | The concept. What is added later also builds on what was locked there by then |
| Story             | The concept, and the design directions that are for this scene                |
| Storyboard        | The story of the same scene, and with it everything that the story builds on  |
| Renders           | The still of the same scene, and with it everything that the still builds on  |

- **A design is for all scenes unless it names some.** The storm that is only for the last chorus says so. Then opening it opens the last chorus, and not the first verse. If nobody wrote it down, too much is examined and never too little.
- **A scene does not build on its neighbors.** When one changes, the others stay locked. The agent looks at the joins and at how the video builds, and says so if a neighbor does not fit any more.
- **The answers to the questions of the creative policies belong to the brief.** A different answer opens it.

**Opening.** `open` names one deliverable or several, with the reason in the director's words. The tool opens everything that builds on them. What was made already but not locked yet has to be examined, too. `videocontrol-project open "directions/Cut paper"` only shows what would open and changes nothing, so that the director can decide with the list in view.

**Examining.** Once everything that a deliverable builds on is locked again, the agent looks at it: at the document, the still, or the render with its sound. It writes down with `videocontrol-project examine` either that it still fits or that it has to change, and why. This is the word of the agent and not of the director, so it stands in `agreements/work.json`. A finding holds for the change that it was about, and is void if a foundation is opened again.

**Locking again.** What still fits can be locked together, in one entry and with one yes. The entry takes the findings with it, so that the record says why each was good enough. What has to change is made anew first.

**A design that is new, or an element that is decided, does the same.** It changes what the scenes stand on. They are open until they were examined, also if nobody opened anything by hand. An element opens nothing and holds up nothing while it is only proposed, and what was decided before holds until then. A decision that leaves an element as it was opens nothing. Elements do not build on each other.

**Taking it back.** If the director thinks better of it before anything was changed, one `lock` closes everything as it was, and nothing has to be examined. The entry says that nothing was changed.

## What a tool does

A new package, `modules/project`, with the command `videocontrol-project`. The review website uses it as well.

| Command   | What it does                                                                                                                                  |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `init`    | Starts a project or a video                                                                                                                   |
| `status`  | Shows the stage, what is locked, what is open and why, the map, what holds at this stage, the exceptions, and the questions without an answer |
| `record`  | Adds an entry, after checking that it is complete and fits the stage                                                                          |
| `open`    | Shows what would open with a deliverable. Changes nothing                                                                                     |
| `examine` | Writes down whether something that was opened still fits, and why                                                                             |
| `work`    | Says where the work is, and what is made                                                                                                      |
| `check`   | Finds broken files, exceptions to policies that do not exist, and policies that were changed without an entry                                 |
| `keep`    | Makes a version of a rendered video                                                                                                           |
| `compare` | Shows what a newer standard set would change                                                                                                  |
| `guide`   | Prints the instructions for the agent                                                                                                         |

**What it always refuses:** an entry that is not possible at this stage, dropping or changing something that is locked, a `lock` on something while a deliverable that it builds on is open, a `lock` on something that was opened and not examined yet, and a decision on a proposal that is not the newest one.

**What it refuses as long as the policy behind it holds:**

| Policy                  | Refused                                                                                                                                                   |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lock-after-first-part` | The first `lock` of the design language without a version, or with a question unanswered                                                                  |
| `propose-elements`      | A `decision` about an element that was never proposed                                                                                                     |
| `change-fits-stage`     | A `proposal` before the design language is locked                                                                                                         |
| `write-before-doing`    | On the review website: a round, while the record has entries newer than the last round that this one does not list. Without a review, `status` lists them |

**What it cannot see,** and what the agent and the people have to watch:

- whether a wish contradicts what is locked. It shows what is locked at the moment when an entry is added, and that is a reminder and not a barrier
- whether the version in a lock shows a finished and important part
- what is said in a conversation, or drawn, without being recorded
- whether a drawing follows a policy, and whether the build works

`status` says for every policy whether a check stands behind it, so that nobody believes something is watched over that is not.

## How the agent uses it

1. **At the start of every session** it runs `status`.
2. **Before it acts on a wish,** it asks itself which kind of change it is, and whether it contradicts something that is locked. If so, it says so and asks. This is the most important step, because no tool does it. The agent never decides by itself that something is an exception.
3. **When people say something that sounds lasting,** it says it back in their words and asks whether it is meant for this video or for all of them. A yes becomes a policy.
4. **Before a lock** it sums up what is being locked, and asks for a clear yes. **Before it opens one,** it lists what else opens, and asks.
5. **When the same exception comes up again,** it proposes to change the policy.
6. **It takes its direction from the director:** what to pay attention to, what to leave, and how a conflict is settled. When comments contradict each other, or one of them would change more than a detail, it lays them out, says what it recommends, and waits for the director's word.

These instructions come with the package, and `guide` prints them for any agent. For Claude Code there is also a skill, which only says when to run `guide`, so that there is one text.

**It speaks plainly.** Not "this violates the policy choruses-build", but "We said that the choruses build. Should this one stay quiet on purpose, or do you want to drop the build for the whole video?"

## The first standard set

The intents marked with a star were said by the owner. The others are our reading of what we did. The owner read those on the same day and said that they look right, though time will tell.

**About the process.** They hold unless a project changes them:

| Name                        | Intent                                                                                                                                           |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `change-fits-stage` \*      | Exploring is free while we explore. Later, nobody undoes the foundations without noticing                                                        |
| `lock-after-first-part` \*  | We do not go over the foundations again and again, and we do not settle on a look that has not carried a whole part                              |
| `yes-is-said`               | Nobody is bound by something that they only did not answer                                                                                       |
| `write-before-doing` \*     | What was decided can be looked up, and the work starts from a decision                                                                           |
| `propose-elements` \*       | People are led through one decision at a time, and see an element before it is all over the video                                                |
| `use-design-tools` \*       | The design work is done properly. With Claude Code that means the `/design` command and the `frontend-design` plugin, wherever a look is decided |
| `small-changes-go-ahead` \* | People are not asked about every detail                                                                                                          |
| `keep-the-page-quiet` \*    | What is new and what is asked can be seen at once                                                                                                |
| `work-goes-on` \*           | Waiting for an answer does not stop everything                                                                                                   |
| `ask-before-publishing`     | Nothing becomes visible to others by surprise                                                                                                    |
| `updates-worth-reading`     | Whoever gets a message has a reason to read it. See [updates](2026-12-29-updates-design.md)                                                      |
| `keep-what-was-approved` \* | One can always return to a version that was good                                                                                                 |

**Creative ones.** They are only offered, when the conversation leads there:

| Name                       | Intent                                                                            |
| -------------------------- | --------------------------------------------------------------------------------- |
| `choruses-build` \*        | The song rises to a climax and settles, and something in the picture carries that |
| `look-from-the-song` \*    | The design language is made for this song, and not taken from the last video      |
| `words-with-the-voice` \*  | The words on the screen move in time with the singing                             |
| `no-accidental-meaning` \* | No pose or symbol says something that nobody meant                                |

There are few creative ones on purpose. More come from people's videos.

## Tests

Reading the files, which place wins, the stage and the elements that follow from a record, and what is refused with and without the policy behind it are plain functions with unit tests. A trial shows the rest: an agent without any memory gets a small made-up project and a wish that contradicts something locked. It should stop and ask. Agents do not always behave alike, so it is tried several times, locally, and we report what happened.

## Steps

1. **Files and `status`,** with the first standard set.
2. **The record,** with `record` and `check`, the stages and locks.
3. **The instructions for the agent,** and the trial.
4. **The review website** shows new entries in each round, and takes its settings from here.
5. **A new video** is started this way from its first conversation. This is the real test.

## Open questions

1. **What about people who make one video alone?** They may want only a few of these. `init` could ask how many people take part, and leave out what makes no sense for one.
