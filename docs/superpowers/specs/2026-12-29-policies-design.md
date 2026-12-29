---
title: Policies
status: draft, for the owner to approve
---

# Policies

- **Based on:** [how we make a video together](../../workflow/principles-and-practices.md), above all its parts on policies, on the stages and on going back.
- **Decided by the owner on 2026-12-29:** a policy captures an intent. Every project sets its own, and we recommend a standard set. Exceptions, changes and updates are always explicit. Some policies are about the process and some are creative. Creative ones are discovered in conversation, chosen from ready-made ones, or made to measure. The word "policy" is ours and is not used with the people who make a video.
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
- Safety. Keeping strangers out of a review belongs to the [review website](2026-12-29-review-website-design.md) and cannot be set aside here.

## Ways to build it

|                                     | How                                                                                                                              | Good                                                   | Bad                                                                                                         |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| **A. Notes for the agent**          | Everything stands in one text that the agent reads                                                                               | Nothing to build. This is what we did                  | Nobody sees what is in force, what was an exception, or what is locked. It grows until parts are overlooked |
| **B. Plain files and a small tool** | One readable file for each policy and one record of decisions. A tool shows what holds now and refuses the few things it can see | People and agents read the same files. Little to build | The tool sees only what goes through it                                                                     |
| **C. Settings and code**            | Policies are programs or fields that a tool carries out                                                                          | Strict                                                 | An intent does not fit into a field, and few people could write one                                         |

**Recommended: B.** It keeps the words in front and still gives a tool something to hold on to.

## Where they are kept

```
my-videos/
  agreements/                 for all videos of this project
    choruses-build.md
  videos/
    some-song/
      agreements/             for this video only
      decisions.json          the record of this video
```

The folder is called `agreements`, because people open it. In code and in our own documents they are policies.

**Three places, the nearer one wins:** the standard set that comes with videocontrol, the project, and the video. A policy with the same name in a nearer place takes the place of the farther one, and the record says why.

**The standard set is copied into the project** when it is started, with a note of the version. So an update of ours never changes anyone's project by itself. The tool shows what is different in a newer set, and people take over what they want.

## What a policy looks like

```markdown
---
name: choruses-build
title: The intensity builds over three acts
kind: creative
stages: [discovery, direction, proposals, making]
from: standard 1
---

## Intent

The song rises to one climax and then settles. The picture carries that, too.

## Questions for each video

- Where do the acts, the climax and the settling fall?
- What in the picture carries the intensity, and how strong is it in each part?
- What is held back early, so that there is room to grow?

## In practice

All choruses, the climax and the ending are looked at side by side.
```

- **`Intent` is the one part that every policy needs.** The others are there when they help.
- **The agent never makes up an intent.** If nobody said why, it asks. If the person has no reason to give, the file says so. That is fine too.
- **`stages`** says when it matters, so that the agent reads what it needs now and not everything at once.
- **`settings`** can be added for the few policies that a tool follows, such as how many rounds stay at the top.
- **The answers to the questions** belong to one video. They are decisions, and stand in its record.

## The record of decisions

Each video has one record. Entries are added and never changed. If something was wrong, a new entry says so.

| Entry       | What it says besides who, when and why                                  |
| ----------- | ----------------------------------------------------------------------- |
| `decision`  | What was decided, about what, and what was turned down                  |
| `answer`    | The answer to a question of a policy                                    |
| `lock`      | What is settled from now on, and with which pictures                    |
| `exception` | Which policy does not hold, and for which case                          |
| `change`    | Which policy is different from now on, before and after                 |
| `go-back`   | To which stage, what is open again, and which decisions are in question |
| `confirm`   | Which earlier decision still holds after going back                     |

**The stage of a video follows from the record.** It is not kept anywhere else, so the two cannot disagree.

Each entry names the person who decided and how it reached the agent: in conversation, or in a comment on the review. **The tool cannot know whether the person really said it.** It can only make sure that somebody wrote it down where the others see it. So the agent quotes the person's own words, and new entries are listed in the next round, where everyone can object.

The record can hold private things, just like comments. The guide says so.

## What a tool does

A new package, `modules/project`, with the command `videocontrol-project`. The review website uses it as well.

| Command   | What it does                                                                                                   |
| --------- | -------------------------------------------------------------------------------------------------------------- |
| `init`    | Starts a project or a video, with the standard set                                                             |
| `status`  | Shows the stage, what is locked, what holds at this stage, the exceptions, and the questions without an answer |
| `record`  | Adds an entry, after checking that it is complete and fits the stage                                           |
| `check`   | Finds broken files, exceptions to policies that do not exist, and questions that should have an answer by now  |
| `compare` | Shows what a newer standard set would change                                                                   |

**What it can refuse:**

- A lock while a question that belongs to this stage has no answer, or without a finished part to look at.
- An element that is proposed before the direction is locked.
- A decision that contradicts a locked one. The agent has to name the decision that it is about, and the tool then asks for an exception, a change or going back.
- Publishing a round that leaves out new entries of the record.

**What it cannot see:** whether a drawing follows a policy, whether a comment is a fundamental change, or whether the build works. That is for the agent to notice and for people to judge. Every policy that a tool cannot enforce is marked so in `status`, and nobody should believe that it is watched over.

## How the agent uses it

1. **At the start of every session** it runs `status`.
2. **Before it acts on a wish,** it asks itself which kind of change it is, and whether it contradicts something that is settled. If so, it says so and asks. It never decides by itself that something is an exception.
3. **When people say something that sounds lasting,** it says it back in their words and asks whether it is meant for this video or for all of them. A yes becomes a policy.
4. **Before a lock** it sums up what is being settled, and asks for a clear yes.
5. **When the same exception comes up again,** it proposes to change the policy.

These instructions come with the package as a text that any agent can read. For Claude Code it is a skill as well.

**It speaks plainly.** Not "this violates the policy choruses-build", but "We said that the choruses build. Should this one stay quiet on purpose, or do you want to drop the build for the whole video?"

## The first standard set

The intents marked with a star were said by the owner. The others are our reading of what we did. **They need the owner's word before they are recommended to anyone.**

**About the process.** They hold unless a project changes them:

| Name                        | Intent                                                                                                              |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `change-fits-stage` \*      | Exploring is free while we explore. Later, nobody undoes the foundations without noticing                           |
| `lock-after-first-part` \*  | We do not go over the foundations again and again, and we do not settle on a look that has not carried a whole part |
| `one-approves`              | Everyone is heard, and it is always clear whether something is decided                                              |
| `yes-is-said`               | Nobody is bound by something that they only did not answer                                                          |
| `write-before-doing` \*     | What was decided can be looked up, and the work starts from a decision                                              |
| `propose-elements` \*       | People are led through one decision at a time, and see an element before it is all over the video                   |
| `small-changes-go-ahead` \* | People are not asked about every detail                                                                             |
| `keep-the-page-quiet` \*    | What is new and what is asked can be seen at once                                                                   |
| `work-goes-on` \*           | Waiting for an answer does not stop everything                                                                      |
| `ask-before-publishing`     | Nothing becomes visible to others by surprise                                                                       |
| `keep-what-was-approved` \* | One can always return to a version that was good                                                                    |

**Creative ones.** They are only offered, when the conversation leads there:

| Name                       | Intent                                                                            |
| -------------------------- | --------------------------------------------------------------------------------- |
| `choruses-build` \*        | The song rises to a climax and settles, and something in the picture carries that |
| `look-from-the-song` \*    | The design language is made for this song, and not taken from the last video      |
| `words-with-the-voice` \*  | The words on the screen move in time with the singing                             |
| `no-accidental-meaning` \* | No pose or symbol says something that nobody meant                                |

There are few creative ones on purpose. More come from people's videos.

## Tests

Reading the files, which place wins, the stage that follows from a record, and what is refused are plain functions with unit tests. A trial shows the rest: an agent without any memory gets a small made-up project and a wish that contradicts something locked. It should stop and ask. Agents do not always behave alike, so it is tried several times, locally, and we report what happened.

## Steps

1. **Files and `status`,** with the first standard set, once the owner has confirmed the intents.
2. **The record,** with `record` and `check`, the stages, locks and going back.
3. **The instructions for the agent,** and the trial.
4. **The review website** shows new entries in each round, and takes its settings from here.
5. **A new video** is started this way from its first conversation. This is the real test.

## Open questions

1. **Can the owner approve on the review page?** The page knows who is logged in, so a yes there would be certain and not only reported by the agent. It should come after the page itself works.
2. **What about people who make one video alone?** They may want only a few of these. `init` could ask how many people take part, and leave out what makes no sense for one.
