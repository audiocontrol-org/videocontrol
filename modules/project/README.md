# project

The command `videocontrol-project` keeps what people have agreed about a video. It knows at which stage the video is and what is settled, and it refuses the few things that it can see are out of order. An agent that remembers nothing can start with `status` and know where things stand.

It does not judge a picture, and it cannot tell whether a wish contradicts what was settled. That is for people and for their agent.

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
2. `status` shows the stage, what is settled, what is open and what was agreed.
3. `record` adds an entry from a file, if it is possible now.
4. `keep` makes a version of a video that `videocontrol render` has written.
5. `check` looks for broken files, for changes that nobody recorded and for private files in an open repository. It ends with the status 1 if it finds any.

`work "renders/Intro"` says at which stop of the map the work is, and with `--made intro.mp4` that it is there to look at. `status` shows the map. That is only progress: a stop is settled by an entry `map`, with the words of the person who decides.

`compare` shows what is different in a newer version of what we recommend. It changes nothing.

Several videos can share what was agreed. Run `init --many` in a folder above them, and `init` in the folder of each video.

## What is private

**The record can hold private things,** such as names, words of a song and what somebody thinks. If strangers can see your repository, or if you are not sure, use `--open yes`. Then Git leaves out `agreements`, `review`, `versions.json` and `entry.json`, and you have to back them up yourself. Git never follows the videos.

## The files

| File                        | What it is                                              |
| --------------------------- | ------------------------------------------------------- |
| `agreements/*.md`           | One agreement each, with the reason behind it           |
| `agreements/decisions.json` | The record. Entries are added and never changed         |
| `agreements/work.json`      | Where the work is, and what is made. `work` writes it   |
| `versions/*.mp4`            | A copy of every version, under its name                 |
| `versions.json`             | What each version was made from, and which shots it has |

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

A video starts at the `kickoff`. An entry `stage` leads to the `discovery`, and another one to the `direction`. A `lock` settles the direction, and the `making` begins. An `approve` ends it, and the video is at `rest`. An entry `stage` or `go-back` takes it up again.

A locked direction opens only with `go-back`. No agreement and no exception changes that.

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

The direction is locked. `version` is the one in which an important part is finished:

```json
{
  "type": "lock",
  "settled": ["Everything is cut from paper", "The boat never turns back"],
  "version": "3f0c9a1b22de",
  "heard": "chat",
  "words": "Yes, lock it.",
  "why": "The chorus works from start to end"
}
```

An element is proposed:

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

It is decided. `proposal` is the number of the newest proposal for this element, or `null` if there was none:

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

People go back to an earlier stage. `opens` names the answers and decisions that no longer hold:

```json
{
  "type": "go-back",
  "to": "direction",
  "opens": [7],
  "heard": "chat",
  "words": "Yes, go back. Paper is wrong for this.",
  "why": "The storm does not look dangerous"
}
```

One of those still holds after all:

```json
{
  "type": "confirm",
  "confirms": 7,
  "heard": "chat",
  "words": "The mast stays as it is.",
  "why": null
}
```

The map of the work changes. A stop is something that has to be made, and is named by its neighborhood and its name. A beat that is added to the `story` brings its still and its render, and takes them along when it is dropped:

```json
{
  "type": "map",
  "adds": [{ "area": "story", "name": "Verse 2", "before": "Last chorus" }],
  "drops": ["storyboard/Title"],
  "settles": ["directions/Cut paper", "renders/Intro"],
  "reopens": ["renders/Verse 1"],
  "heard": "chat",
  "words": "Yes to the second verse, and the intro is done. Verse 1 needs another look.",
  "why": null
}
```

Each of the four lists can be left out. The neighborhoods are `kickoff`, `concept`, `discovery`, `directions`, `story`, `storyboard` and `renders`.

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
