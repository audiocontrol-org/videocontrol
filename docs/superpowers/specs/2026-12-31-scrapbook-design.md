# A scrapbook for each video

Date: 2026-12-31. The owner agreed to the idea and to the drawing, which is on the canvas "Scrapbook page". The [plan](../plans/2026-12-31-scrapbook.md) says how it is built. Nothing is built yet.

## Why

Everything that the review page can show today is on its way into the video: it is kept as a version, checked, and in the end locked. Ideas have no place there. When the first looks for a video moved and had sound, the page could show them only as still pictures, and the films went to the director in the chat.

The owner: "we need a scrapbook area to put things that won't be in the final product so we can freely do ideation separate from the actual video assets".

## What it is

A page of its own for each video, beside "Foundations" in the menu, called "Scrapbook".

- **Films, pictures, sounds and notes.** Films and sounds play on the page, with sound. Pictures and films can be as large as the screen.
- **Nothing in it counts.** A scrap has no version, no lock and no check. It is never on the map, and never shown as the video. It needs no stage: a scrapbook can begin before anything else is agreed.
- **Loose groups,** such as "Four looks", with the newest at the top. A group has a name and can have a sentence about it. A scrap needs only a name.
- **Each scrap can be answered,** like an item of a round.
- **A round can point into it.** An option of a round, or what an item shows, can be a scrap instead of a picture. "Which look feels right?" then shows films.
- **An idea leaves it only when the director decides so.** The design that was chosen is then listed in the foundations and points to its scrap. The scrap stays, so that one can always see where something came from.

## Who sees it

- **The director sees everything,** on their computer and on their own devices in the tailnet.
- **Other people in the tailnet count as guests.** They can look at the pages there, so the gate holds the rest back on this computer as well.
- **Guests see only what a round shows them, or what the director has marked to be shown.** They are not told that there is more.
- **What guests may not see is never sent online.** Then no mistake in the gate can show it. The price is that the director, too, sees the whole scrapbook only at home or through the tailnet.
- What a round showed stays visible to guests in the archive, like the rest of that round.

## How it works

- `review/scrapbook.json` lists the groups and their scraps. The files are in `review/scrapbook/`.
- `videocontrol-review scrap <file> --group "Four looks" --name "Charcoal"` copies a file there and adds it to the list. With `--note` it adds words, with or without a file. It takes any film, picture or sound that a browser can play, also one that `videocontrol render` did not make, and refuses the rest with a hint on how to convert it.
- **The list is in Git, and the files are not:** films are too large, and a repository of videos holds no recordings. The command says so. What made a scrap, such as code, is committed as always.
- **A file that is missing never takes the page down.** The scrap says that its file is not on this computer. This is different from a round, where a missing picture is a mistake.
- Films are sent online as the smaller copy that a video can have already, and scraps go through the same gate as every other file.
- Comments name a scrap by an id that never changes. Taking away a scrap that somebody has answered keeps the answer.
- The agent adds scraps freely. It takes one away only if the director says so.

## Not now

- Adding something straight from a phone. It is a good second step, for the director only.
- Guests adding files. What others send needs the same care as what they write.
- Sorting, tags and search.

## What it needs

1. A drawing of the page with `/design`, on a phone and on a large screen. It also shows a round with films as options.
2. A plan. The parts are the list and the command, the page, films in a round, and what is sent online with the attempts to get at the rest.
3. A change to the guide for agents, which says that ideas belong in the scrapbook until the director chooses. The trial of the guide is repeated after that.

## How to tell that it works

- The four looks of the current video play in its scrapbook with sound, and a round asks about them there.
- A guest who asks for a scrap that was not shown gets the same answer as for one that does not exist, and the check before publishing tries that.
- A video with a scrapbook gives the same map, the same stage and the same locks as without it.
