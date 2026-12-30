# review

The command `videocontrol-review` shows a video in your browser, with all that was agreed about it: how far the work is, the video with its scenes, the storyboard, what is open again and why, and what the video is built on.

It is for looking so far. Nobody can answer on the page yet. Only your own computer can reach it, unless you say otherwise, and the page loads nothing from elsewhere.

[The design](../../docs/superpowers/specs/2026-12-29-review-website-design.md) says what else is planned.

## Start

Install the packages as [the guide of `render`](../render/README.md) says, and start the video with [`videocontrol-project init`](../project/README.md). Then, in the folder of your video:

```bash
pnpm exec videocontrol-review init --title "Paper Boat"
pnpm exec videocontrol-review open
```

1. `init` makes the folder `review`. It replaces no file that is there, and tells Git to leave out the stills.
2. `open` shows the review in your browser, until you press Ctrl+C. With `--no-open`, it only prints the address.

To look from your phone or another computer, connect both with [Tailscale](https://tailscale.com) and add `--tailnet`:

```bash
pnpm exec videocontrol-review open --tailnet
```

**There is no login yet, so everybody whom your tailnet lets reach this computer can see the review.** Nobody else can, and nobody can change anything. Open the address as it is printed: the name of your computer in the tailnet does not work.

The page shows the newest version that `videocontrol-project keep` has kept. Load the page again to see what has changed.

To see a small made-up review, run `pnpm review:example` in a copy of this repository.

## The files

You or your agent write these in the folder `review`. Only the first one is needed. All times are in seconds of the song.

`review.json` has the title:

```json review.json
{ "title": "Paper Boat" }
```

`acts.json` has all scenes in their order. They are the same as in the `story` on the map. The `name` of an act is `null` if you do not think of the video in acts:

```json acts.json
[
  {
    "name": "Leaving",
    "scenes": [
      {
        "name": "Intro",
        "from": 0,
        "to": 12.5,
        "what": "The boat is folded and set on the water."
      }
    ]
  }
]
```

`shots.json` has the shots. `still` is the time of the picture that stands for a shot, and `alt` says what is in it, for people who cannot see it. `words` are those that are sung, and can be left out. The pictures are taken from the video that is shown, so change the times together with `videocontrol-project keep`:

```json shots.json
[
  {
    "name": "folding",
    "from": 0,
    "to": 6,
    "still": 4.5,
    "what": "Hands fold a sheet of paper",
    "alt": "Two hands and a half-folded paper boat on a table",
    "words": "Out on the water"
  }
]
```

`foundations.json` has what the video is built on. A document is a text in Markdown. The page shows its headings, lists with bullets and bold words, and everything else as it is typed. A design is `chosen`, `not chosen` or still `open`. The paths start at the folder of the video, and no file may lie outside of it:

```json foundations.json
{
  "documents": [
    { "name": "Brief", "note": "What the song is about", "file": "brief.md" }
  ],
  "assets": [
    {
      "name": "The boat",
      "what": "Folded once, from an old map",
      "picture": "art/boat.png",
      "alt": "A paper boat made from a map"
    }
  ],
  "designs": [
    {
      "about": "The look",
      "why": "Paper can tear, and the storm needs that",
      "options": [
        {
          "name": "Cut paper",
          "picture": "art/paper.png",
          "alt": "A boat on layers of blue paper",
          "fate": "chosen"
        }
      ]
    }
  ]
}
```

What is locked, what is open again and what was found come from the record of `videocontrol-project`. Nothing about them is written here.
