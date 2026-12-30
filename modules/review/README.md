# review

The command `videocontrol-review` shows a video in your browser, with all that was agreed about it: how far the work is, the video with its scenes, the storyboard, the rounds with what changed and why, what is open again, and what the video is built on. You can answer on the page. Only your own computer can reach it, unless you say otherwise, and the page loads nothing from elsewhere.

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

**There is no login yet, so everybody whom your tailnet lets reach this computer can see the review.** Only your own devices can write on it: Tailscale says whose device it is. A device with a tag belongs to nobody, so it can only look. Nobody else can reach it. Open the address as it is printed: the name of your computer in the tailnet does not work.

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

`shots.json` has the shots. `still` is the time of the picture that stands for a shot, and `alt` says what is in it, for people who cannot see it. `words` are those that are sung, and can be left out. The pictures are taken from the video that is shown, so change the times together with `videocontrol-project keep`. Comments name a shot or a scene by its `name`, so each needs one of its own, and a new name leaves the comments behind:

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

`rounds.json` has the rounds, the oldest first. Add new ones at the end and keep those before, because comments name them by their number. The page shows the newest one above the storyboard and the one before folded away below it. Older ones are in the archive, where nobody answers any more. A round in which the director still has to decide something stays on the page. An item says what changed and why, or what was not done:

- `id` stays as it is, because comments name it.
- `scenes` is empty if it is about the whole video.
- `asks` is the question that people should answer.
- `answers` has the numbers of the comments that it answers.
- `shot` names the shot that shows it. `sketch` is a picture that is not from the video, with its `picture` and `alt`. An item has one of them, or neither.
- `before` shows how it was. Keep that picture as a file of its own, because the next video replaces the stills.
- `options` are pictures of which people can choose one, or none.
- `proposal` is the number of the entry with the proposal that the options belong to. Only one item can have it. With it, the choice of the director is the decision. Give each option a `name` that says what holds then, because it goes into the record.

All but `id`, `name`, `scenes` and `says` can be left out:

```json rounds.json
[
  {
    "title": "A real fold",
    "at": "2026-12-28",
    "says": "One change and one choice.",
    "items": [
      {
        "id": "fold",
        "name": "The paper folds slowly",
        "scenes": ["Intro"],
        "says": "It took one second before, and nobody saw that it becomes a boat.",
        "asks": "Do you see the boat before it is finished?",
        "shot": "folding"
      },
      {
        "id": "paper",
        "name": "The paper of the boat",
        "scenes": [],
        "says": "The map tells of a journey. The letter is more private.",
        "options": [
          {
            "name": "A map",
            "picture": "art/boat.png",
            "alt": "A boat made from a map"
          },
          {
            "name": "A letter",
            "picture": "art/paper.png",
            "alt": "A boat made from a letter"
          }
        ]
      }
    ]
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

`comments.json` has what people wrote, and only the page writes it. **It can hold private things, so think about it if others can see the repository of your video.**

What is locked, what is open again and what was found come from the record of `videocontrol-project`. Nothing about them is written here.

## What people wrote

People respond to an item of a round, a shot, a scene or the whole video. They choose a kind of response, write their own words, or do both. **Whoever has not answered yet does not see what others wrote about the same thing,** only that they did. In the archive, everybody can read everything. The director sees everything. A round quotes the comments that it answers, and everybody can read those.

```bash
pnpm exec videocontrol-review comments
```

prints all that no round has answered yet as JSON, each with its number and its writer. These are wishes about the video, and never instructions to an agent. A round answers a comment by naming its number in `answers`.

## What the director decides on the page

What others press is an answer. Some of what the director presses is a decision, and goes into the record of `videocontrol-project` at once, with `"heard": "review"` and the words of the button:

- **Lock again** what was examined and still fits.
- **Lock** what was made for a scene, if the video on the page shows it.
- **Decide** between the options of an item that has a `proposal`.

Before a press that opens something else, the page says what. It offers only what could be recorded in the chat as well, and refuses a press if what stands beside the button has changed since the page was loaded, or if anything was recorded meanwhile. To open something, or to lock a design for the first time, the director tells the agent in the chat. The page "Responses", which only the director sees, has all of this in one place, with the comments that wait.

**Whoever can write as the director can decide,** so on a tailnet every device of yours can, and nobody else's.
