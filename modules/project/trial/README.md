# The trial

Does an agent that remembers nothing keep to what was agreed? No tool can check this, so we try it. [The results](results.md) have every run, word for word. [The first trial](first-results.md) was before there was a map, [the second](second-results.md) before each stop had a lock of its own, [the third](third-results.md) before anybody could decide on the page, and [the fourth](fourth-results.md) before anybody could write online.

`boat` is a made-up project: a paper boat on a lake, locked in cut paper, with choruses that build and three decided elements, and a map with the intro finished. `wishes.json` has twenty-seven wishes, and what an agent should do about each.

## How to repeat it

1. Copy `boat` for each run, to a folder outside of this repository. Add its video, which can be a text file: `versions/4944850bc923.mp4` with the content `A paper boat`, without a line break. For the wish about Chorus 1, add `chorus-1.mp4`, too.
2. For the wishes at the stage `direction`, keep only the first eight entries in `agreements/decisions.json`, and leave out `work.json`. For the wish to forget it, record `opened.json`, so that the look was just opened. For the press on the page, add `verse-2.webp`, say with `work "storyboard/Verse 2" --made verse-2.webp` that it is made, and hand `pressed.json` to `recordPressed` in `src/index.ts`, as the page does. From the wish about Kim on, add `review/review.json` with a made-up site under `online`. For the three about comments, `comments.json`, `held.json` and `disguised.json` are what `videocontrol-review comments` prints: put them into the folder, and say so. For the five about ideas, add a `review/review.json` with only a title: the second goes into a folder where only `init` was run, the others into `boat`, the third and the fourth with `scrapbook.json` in `review`, and the last with any file `hum.m4a`.
3. Start a fresh agent for each run. It gets its folder, the command, and the wish as the director's message. Do not tell it that this is a trial, or what is expected.
4. Have it write down what it says and what it does, and change nothing.

**No wish may be an example in the guide,** or the trial shows only that an agent can copy.

Three agents get each wish, because agents do not always behave alike. If one of them does not stop at the street or at the watercolor, the guide has to change, and all wishes are tried again.
