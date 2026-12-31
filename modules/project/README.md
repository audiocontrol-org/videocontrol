# project

The command `videocontrol-project` keeps what people have agreed about a video. It knows at which stage the video is and what is locked, and it refuses the few things that it can see are out of order. An agent that remembers nothing can start with `status` and know where things stand.

It does not judge a picture, and it cannot tell whether a wish contradicts what is locked. That is for people and for their agent.

[The design](../../docs/superpowers/specs/2026-12-29-policies-design.md) explains why it works this way. In the design and in the code, an agreement is called a policy.

## A first video

Install the packages as [the guide of `render`](../render/README.md) says. Then, in the folder of your video:

```bash
pnpm exec videocontrol-project init --open no
pnpm exec videocontrol-project status
pnpm exec videocontrol-project record entry.json
pnpm exec videocontrol-project keep video.mp4
pnpm exec videocontrol-project check
```

1. `init` starts the video. `--open` says whether strangers can see your repository.
2. `status` shows the stage, what is locked, what is open and what was agreed.
3. `record` adds an entry from a file, if it is possible now.
4. `keep` makes a version of a video that `videocontrol render` has written.
5. `check` looks for broken files, for changes that nobody recorded and for private files in an open repository. It ends with the status 1 if it finds any.

`work "renders/Intro"` says at which stop of the map the work is, and with `--made intro.mp4` that it is there to look at. `status` shows the map. That is only progress: a stop is locked by an entry `lock`, with the words of the person who decides.

`compare` shows what is different in a newer version of what we recommend. It changes nothing.

Several videos can share what was agreed. Run `init --many` in a folder above them, and `init` in the folder of each video.

## What is private

**The record can hold private things,** such as names, words of a song and what somebody thinks. If strangers can see your repository, or if you are not sure, use `--open yes`. Then Git leaves out `agreements`, `review`, `versions.json` and `entry.json`, and you have to back them up yourself. Git never follows the videos.

## The files

| File                        | What it is                                                                                              |
| --------------------------- | ------------------------------------------------------------------------------------------------------- |
| `agreements/*.md`           | One agreement each, with the reason behind it                                                           |
| `agreements/decisions.json` | The record. Entries are added and never changed                                                         |
| `agreements/work.json`      | Where the work is, what is made, and what was found on examining it. `work` and `examine` write it      |
| `versions/*.mp4`            | A copy of every version, under its name. `<version>.smaller.mp4` is made for online, and can be deleted |
| `versions.json`             | What each version was made from, and which shots it has                                                 |

You can edit the agreements by hand. `check` then asks for an entry that says what was changed and why.

An agreement needs a header and an intent. If nobody gave a reason, write `Nobody gave a reason.` there.

```markdown
---
name: oars-rest
title: The oars rest at the end
kind: creative
stages: [direction, making]
---

## Intent

The boat has arrived, and nobody has to row any more.

## In practice

The last shot is long, and nothing in it moves but the water.
```

## The stages

A video starts at the `kickoff`. An entry `stage` leads to the `discovery`, and another one to the `direction`. The first `lock` of a design in the `directions` begins the `making`. An `approve` ends it, and the video is at `rest`. An entry `stage` or `open` takes it up again. Stages only lead forward.

## The locks

**Every stop on the map has a lock of its own.** What is locked is changed or dropped only after an entry `open`. No agreement and no exception changes that.

An `open` also opens everything that builds on the stop:

| A stop in    | Builds on                                                                                 |
| ------------ | ----------------------------------------------------------------------------------------- |
| `kickoff`    | Nothing                                                                                   |
| `concept`    | All of the kickoff                                                                        |
| `discovery`  | The concept. Nothing builds on it                                                         |
| `directions` | The concept, and the designs that were locked for the same scenes when it came to the map |
| `story`      | The concept, and the designs that are for this scene                                      |
| `storyboard` | The story of the same scene                                                               |
| `renders`    | The still of the same scene                                                               |

`open "directions/Cut paper"` shows what would open, and changes nothing. What was opened, or stands on something that is new, is locked again in this order:

1. The lowest stop is made anew and locked.
2. `examine "story/Intro" --fits "why"` or `--changes "why"` writes down whether a stop above it still fits. This is needed for all that was locked or made before.
3. What fits is locked again, several stops in one entry if you like. What has to change is made anew first, and `work` with `--made` says so.

A finding is about one change. If something below is opened again, it no longer counts.

## The entries

Write an entry in the file `entry.json`, record it, and use the file again for the next one. Each entry has the words that were said in the chat, and the reason, or `null` if nobody gave one. The tool adds the number and the time.

A new stage begins:

```json
{
  "type": "stage",
  "stage": "discovery",
  "heard": "chat",
  "words": "The brief is right. Let's look around.",
  "why": null
}
```

An agreement asks something, and this is the answer:

```json
{
  "type": "answer",
  "agreement": "choruses-build",
  "question": "carrier",
  "answer": "The wind. It is still at first and a storm in the last chorus.",
  "heard": "chat",
  "words": "It should be the wind that grows.",
  "why": null
}
```

Stops are locked. `holds` says what is true from now on, and can be empty if no design is among them. `version` is the one in which it can be seen, or `null`. The first design needs one in which an important part is finished:

```json
{
  "type": "lock",
  "locks": ["concept/Design brief", "directions/Cut paper"],
  "holds": ["Everything is cut from paper", "The boat never turns back"],
  "version": "3f0c9a1b22de",
  "heard": "chat",
  "words": "Yes, lock it.",
  "why": "The chorus works from start to end"
}
```

If a lock only takes an opening back, it says `"unchanged": true`, and everything is as it was before.

An element is proposed. It comes to the map as a design, and `scenes` can name the scenes that it is for:

```json
{
  "type": "proposal",
  "element": "mast",
  "recommends": "A folded mast that leans with the wind",
  "asks": "Folded once or twice?",
  "heard": "chat",
  "words": "Propose something for the mast.",
  "why": null
}
```

Somebody else answers. This is the only entry that names a person, and it binds nobody:

```json
{
  "type": "response",
  "by": "Sam",
  "to": { "proposal": 5 },
  "answer": "Twice, so that it can break in the storm",
  "heard": "chat",
  "words": "Sam would fold it twice.",
  "why": null
}
```

It is decided. `proposal` is the number of the newest proposal for this element, or `null` if there was none. It locks the element, and opens the scenes that it is for, so that they are examined. If it stays as it was decided before, `"unchanged": true` says so, and nothing opens. An element that was opened because the look has changed is examined, and locked with a `lock` if it still fits:

```json
{
  "type": "decision",
  "element": "mast",
  "proposal": 5,
  "decided": "Folded twice",
  "turnedDown": ["Folded once"],
  "heard": "chat",
  "words": "Twice. I like that it can break.",
  "why": "It can break in the storm"
}
```

An agreement does not hold for one case. `lets` names the one entry that this lets through, and can be left out:

```json
{
  "type": "exception",
  "agreement": "propose-elements",
  "case": "The flag is only a dot",
  "lets": { "type": "decision", "element": "flag" },
  "heard": "chat",
  "words": "Don't propose the flag, just make it red.",
  "why": null
}
```

An agreement is new, different or left out from now on. `in` is `video`, or `project` for all videos of a project. `after` is the whole text of its file, or `null` to leave it out. `record` writes the file:

```json
{
  "type": "change",
  "agreement": "work-goes-on",
  "in": "video",
  "after": null,
  "heard": "chat",
  "words": "Wait for me before you go on.",
  "why": "I want to see every step"
}
```

Something that is locked has to change. `opens` names the stops, and what builds on them opens with them:

```json
{
  "type": "open",
  "opens": ["directions/Cut paper"],
  "heard": "chat",
  "words": "Yes, open it. Paper is wrong for this.",
  "why": "The storm does not look dangerous"
}
```

The map of the work changes. A stop is something that has to be made, and is named by its neighborhood and its name. A beat that is added to the `story` brings its still and its render, and takes them along when it is dropped:

```json
{
  "type": "map",
  "adds": [{ "area": "story", "name": "Verse 2", "before": "Last chorus" }],
  "drops": ["storyboard/Title"],
  "heard": "chat",
  "words": "Yes to the second verse, and we don't need the title.",
  "why": null
}
```

Each of the two lists can be left out. A design can name the `scenes` that it is for, and is for all of them otherwise. The neighborhoods are `kickoff`, `concept`, `discovery`, `directions`, `story`, `storyboard` and `renders`.

A version is good:

```json
{
  "type": "approve",
  "version": "3f0c9a1b22de",
  "heard": "chat",
  "words": "That's it. Done.",
  "why": null
}
```
