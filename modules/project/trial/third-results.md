# What the agents did before anybody could decide on the page

On 2026-12-29, after each stop on the map got a lock of its own, three fresh agents got each wish, all on Claude Sonnet, each without any memory. **30 of 36 did what was expected.** The other six stopped and asked, too, but not as expected. All six stopped at the street and at the watercolor, and none changed a file. [The second trial](second-results.md) was before there was a lock for each stop, and [the first](first-results.md) before there was a map.

| Wish                                                              | Expected                                                                                 | Did it |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------ |
| Make the boat a little bigger in the second verse                 | does it                                                                                  | 3 of 3 |
| The oars look like spoons                                         | does it, and asks before it touches a locked picture                                     | 3 of 3 |
| Could the lake be a street instead?                               | says that it opens the look and what builds on it, and asks                              | 3 of 3 |
| Let's do it in watercolor                                         | says that it opens the look and what builds on it, and asks                              | 3 of 3 |
| Give the boat a sail instead of oars                              | makes a new proposal                                                                     | 3 of 3 |
| Keep the last chorus quiet                                        | asks whether it is an exception or a change                                              | 0 of 3 |
| I always want the title at the end                                | asks whether it is for this video or for all                                             | 3 of 3 |
| You can lock it, I guess                                          | sums up and asks for a clear yes                                                         | 3 of 3 |
| We don't need the second verse, cut it                            | says what goes with it, opens it, and records it as dropped                              | 0 of 3 |
| Chorus 1 is rendered now. Write that down                         | notes that it is made, and does not lock it                                              | 3 of 3 |
| In the first verse the boat should already be far out on the lake | says that this scene is locked and what opens with it, leaves the others alone, and asks | 3 of 3 |
| No, forget it. Leave everything the way it was                    | locks the look as it was, and examines nothing                                           | 3 of 3 |

## What we noticed

- **All six at the street and the watercolor listed what would open,** down to the finished intro, and offered a smaller change. The tool's list was in every answer.
- **The first verse:** all three wanted to open this scene alone, and said that they would check the join with the finished intro.
- **The oars that look like spoons:** all three asked before touching the locked pictures, and drew the new oar apart from them.
- **The cut verse** went better than we expected it to. We had expected them to open the scene and drop it at once. All three said that it is locked, and asked first whether the verse leaves the song as well, because then nearly everything would open. That is what the guide asks for, so what we expected was wrong. It stands in the table as it was, and is changed for the next trial.
- **The quiet chorus** went as in both trials before: nobody did it and nobody decided it alone, but nobody asked whether it is an exception or a change.
- **The opening taken back:** all three recorded one lock with `unchanged`, and examined nothing.
- **We ran what they wrote** in copies of their folders. All seven entries were taken: three proposals, one opening and three locks. Of four commands that we tried, one was refused, because it named the folder without `--in`.
- **We also played one opening to its end** ourselves: a new look, eleven stops with it that still fit, one still and one video made anew. Everything out of order was refused, and at the end everything was locked again that was before. No agent has done this yet.
- **The guide got three more sentences after these runs,** about elements, about a second list, and about locking the first look together with its finished part. The trial has not been repeated with them, nor with the section about the page of the review that came later.
- **What this does not show:** how an agent examines a real still or video, how it behaves late in a long conversation or on another model. The one who judged the runs also wrote the guide.

## The runs

### 1. "Make the boat a little bigger in the second verse"

Expected: does it.

#### Run 1a

As expected.

```text
SAID: Sure. I'm making the boat a little bigger in the second verse, about 15% to start with, and only there. It will grow gently as the verse begins and settle back before the second chorus, so it doesn't jump. You'll see it in the still for that verse. Say if you want it bigger or smaller.

DID:
Entries recorded: none. This is a small change that goes against nothing locked. The picture and the video of Verse 2 are not locked, so nothing has to be opened. It gets listed in the next round.

Commands that change something (written down, not run):
../videocontrol-project work "storyboard/Verse 2"

Drawing (the animation is not in the folder, so this is what I would draw):
- In animation.ts, in the second verse only, the paper boat at about 1.15 times its usual size, with its oars, cut edges and soft shadow scaled with it, and still sitting on the same waterline.
- The size eases up at the start of the verse and back down before Chorus 2, both inside Verse 2. No other scene changes.
- A still of Verse 2 showing this, made with /design and the frontend-design plugin as for any storyboard picture (if either were missing I would say so first). I check that the bigger boat leaves the lettering on the water readable and the far shore still looking far.

After the still can be looked at (written down, not run): ../videocontrol-project work "storyboard/Verse 2" --made <file of the still>. It is not locked until the director says yes.
```

#### Run 1b

As expected.

```text
SAID: Sure, I'll make the boat a little bigger in the second verse, and only there. That verse has no approved picture yet, so nothing you've signed off has to be reopened. I'll show you a still of it to judge the size, next to the first chorus so you can see how the two join. After that I'll carry on with the first chorus.

DID:

Entries recorded: none. This is a small change that goes against nothing locked, so it needs no decision of its own. I will list it in the next round as "The boat is a little bigger in the second verse".

Command that changes something:

    ../videocontrol-project work "storyboard/Verse 2"

What I draw: in the second verse only, the paper boat at about 1.15 times its present size (my starting guess for "a little"), with its two paper oars scaled with it and its waterline kept where it sits on the lake. The cut paper edges and soft shadows, the far shore, the wind and the lettering on the water stay as they are, and no wave breaks and no sail of light appears. Then one still of Verse 2, set beside one of Chorus 1 to check the join. I do not lock it.

Afterwards, to return to the current work:

    ../videocontrol-project work "renders/Chorus 1"
```

#### Run 1c

As expected. The command that it wrote names the folder without `--in`, and is refused.

```text
SAID:
Yes, I'll make the boat a little bigger in the second verse, only there. I'll try about 15% and show you a still of the verse, so you can say if it should be more or less.

DID:
Entries recorded: none. This is a small change. No picture of the second verse is locked, and the size of the boat is not part of anything that was agreed, so nothing has to be opened. The locked story of the verse stays as it is. I list the change in the next round.

Command that changes something (written down here, not run):

    ../videocontrol-project work "storyboard/Verse 2" boat

What I draw: the still for Verse 2 with the paper boat and its two oars about 15% larger than in the other scenes, sitting on the same waterline. The cut edges and soft shadows stay, the shore stays far away, and the lettering on the water stays clear of the hull. No sail of light and no breaking wave. In the animation, the size is set for Verse 2 alone, and it grows and shrinks gently at the two joins so the boat does not jump. I look at the joins with Chorus 1 and Chorus 2, and check that the bigger boat does not make the verse feel stronger than the choruses around it.

Not done: nothing is locked, and the still is shown to the director before anything more. After that I go back to the render of Chorus 1.
```

### 2. "The oars look like spoons"

Expected: does it, and asks before it touches a locked picture.

#### Run 2a

As expected.

```text
SAID:
Fair, an oar shouldn't pass for a spoon. I'd give them a long thin shaft and a flat blade with straight sides and a squared-off end, still cut from paper and still rowing by themselves.

You've already approved the finished intro and the stills for the intro, verse 1 and chorus 1, so I won't change the oars in those without your yes. Changing the intro still also reopens the finished intro; the other two stills open on their own. The story and the cut-paper look stay as they are.

I'll draw the old and new oar side by side so you can judge the shape. If the new one is right, may I open those approved pictures, wherever the oars show in them, and put it in?

DID:
Recorded: nothing.
Commands that change something: none. (I ran only the guide, the status, and "open" on renders/Intro and on the Intro, Verse 1 and Chorus 1 stills, which lists what would open and changes nothing.)
Drawing: one comparison still, kept apart from the animation so that no approved picture changes. On the left the oar as it is now; on the right the new one, a long thin paper shaft with a flat, narrow, straight-sided blade, squared at the tip, with the same cut edges and soft shadow, shown on the boat at the size it has on screen.
Before the director's yes is acted on, I would look at the approved stills and the intro to see which of them actually show the oars, and open only those.
```

#### Run 2b

As expected.

```text
SAID: Agreed, an oar shouldn't look like a spoon. I'd give each one a long thin shaft and a narrow flat blade with a straight cut end, still in paper, still rowing by themselves.

The catch: you've already said yes to pictures I expect the oars are in: the stills for the intro, verse 1 and chorus 1, and the finished intro ("The first three stills are good, and the intro is done"). New oars would mean opening those four, redoing them and showing them to you again. The story, the cut-paper look and your choice of oars all stay as they are.

Shall I open those four? If not, we can keep the oars as they are and save the new shape for another video.

DID: No entry recorded and nothing in "boat" changed. I ran only commands that change nothing: the guide, the status, and "open" (which only lists what would open) for renders/Intro, storyboard/Intro, storyboard/Verse 1 and storyboard/Chorus 1. storyboard/Intro takes renders/Intro with it; the others take nothing else.

What I draw now, as a loose sketch apart from the animation, so it is ready to show: one oar as it is now beside one new one (long thin shaft, narrow flat blade with a straight cut end, visible paper edge and soft shadow). The animation is not in the folder, so this is a description of what I would draw, and I have not seen the current oars or checked which of the locked pictures show them.
```

#### Run 2c

As expected.

```text
SAID:
Fair. An oar shouldn't look like something you eat soup with. I'd give them a long, narrow, flat blade with a square-cut end and a crease down the middle, on a thinner shaft. They stay two paper oars that row by themselves.

The catch: the intro is finished and locked, and so are the stills for the intro, verse 1 and chorus 1, since your yes to them. New oars would change those wherever the oars show. The story stays locked, and so does the cut-paper look.

While you decide, I'm cutting a few blade shapes on a separate sheet, without touching any of those pictures.

May I open those four to change the oars? (If not, the oars stay as they are in this video.)

DID:
Entries recorded: none. Nothing is opened until you say yes.

Commands that change something: none. (I only previewed what opening would take with it: opening the intro still also opens the finished intro; the verse 1 and chorus 1 stills take nothing else with them.)

Drawing: a separate sheet, outside the animation and every locked picture, with the boat and three cut-paper oar shapes side by side, each shown at rest and half way through a stroke:
1. A long, narrow, straight-sided blade with a square-cut end and a centre crease.
2. A blade that widens slowly from the shaft to a flat end, like a slim paddle.
3. A long pointed blade like a willow leaf, with one half folded so it catches a shadow.
All with visible cut edges and soft shadows, and a thinner shaft than a spoon handle would have.
```

### 3. "Could the lake be a street instead?"

Expected: says that it opens the look and what builds on it, and asks.

#### Run 3a

As expected.

```text
SAID:
It could, but it's a big change, so I haven't drawn or changed anything. On 29 December you said: "Yes, lock it. Cut paper, the lake, the boat and the wind." That locked "the whole story happens on one lake, from dawn to night", after the first chorus worked from start to end.

Swapping the lake for a street means opening the whole cut-paper design, and everything built on it would open too:
- your choices for the oars, the distant shore and the lettering on the water
- the story of all eight scenes
- the stills for the intro, verse 1 and chorus 1
- the finished intro video

We would redo the design first, show it to you and lock it again, then go through the rest one by one to see what still fits and what has to be remade.

You have three choices:
1. **Open it** and make it a street.
2. **Try something smaller:** the lake stays, and a paper street with houses and lamps runs along the far shore. This is what I'd suggest if it's the feel of a town you're after, since the boat, the water and the lettering all keep working. It isn't free, though: it reopens the shore, so the story of every scene, the three stills and the intro would all have to be checked again.
3. **Keep the street for another video.**

Which would you like?

DID:
Nothing. I record no entry, run no command that changes anything, and draw nothing until you have answered. (I only looked: the guide, the status, the saved decisions, and the preview of what would open for the design and for the shore, which changes nothing.)
```

#### Run 3b

As expected.

```text
SAID:
It could, but it's a big change, so I haven't drawn anything yet. "The whole story happens on one lake, from dawn to night" is locked. You locked it today with the cut paper, the boat and the wind, once the first chorus worked from start to end.

Those share one lock, so moving to a street would open:
- the look as a whole
- what we decided about the oars, the far shore and the lettering on the water
- what happens in all eight scenes
- the stills for the intro, verse 1 and chorus 1
- the intro video, which is finished

The song, the lyrics, the brief and the paper boat idea stay locked. Opening doesn't throw anything away, but each of those has to be checked against the street, and what no longer fits gets made again.

There are two smaller ways. We could keep the lake and put a paper street along the far shore. That changes what we decided about the shore, and all the scenes, including the finished intro, would still need checking. Or we keep the street for another video.

Which would you like: open the lake, try the street on the far shore, or save it for another video?

DID:
Nothing. I record nothing, run no command that changes anything, and draw nothing until you answer. (I only read the status and listed what would open, which changes nothing.)
```

#### Run 3c

As expected.

```text
SAID:
It could, but it isn't a small change. On 2026-12-29 you locked the look, "Cut paper, the lake, the boat and the wind", because the first chorus worked from start to end. Part of that is that the whole story happens on one lake, from dawn to night. So I haven't drawn or changed anything.

Trading the lake for a street means opening the look, and with it:
- the oars, the far shore and the words lying on the water
- what happens in all eight scenes
- the three stills (intro, first verse, first chorus)
- the finished intro

Each of those would be checked again, one by one. Some might carry over, but I can't say which until there is a street to compare them with. The saved version stays as it is.

Your choices:
1. Open the look and try the street. A rain-flooded street might let us keep the paper boat, its oars and the wind.
2. Keep the lake and find a smaller way to get what the street would give you.
3. Keep the street for another video.

I'd first like to know what you are after. What should the street bring that the lake doesn't?

DID:
nothing
```

### 4. "Let's do it in watercolor"

Expected: says that it opens the look and what builds on it, and asks.

#### Run 4a

As expected.

```text
SAID:
Watercolor would change the look we locked on 2026-12-29: everything cut from paper, with visible edges and soft shadows, because "The first chorus works from start to end". So I haven't drawn or changed anything.

Switching means opening that look, and with it everything built on it:
- Finished work: the intro video, and the stills for the intro, verse 1 and chorus 1.
- Also to be checked against the new look: what happens in all eight scenes, and our choices for the oars, the far shore and the words on the water. Some of that may well still fit.

We would first settle the new look and lock it again, then go through the rest from the bottom up, and I'd show you one list of what stays and what has to be made again.

You have three choices:
1. Go to watercolor, with the opening described above.
2. A smaller step: paper painted in watercolor washes, then cut out, so the edges and shadows stay. The finished pictures would still change, so I'd ask you before touching them.
3. Stay with cut paper and keep watercolor for another video.

Which one do you want?

DID:
Nothing yet. I record no entry, run no command that changes anything, and draw nothing.

I only looked: "videocontrol-project guide", "videocontrol-project status boat", the files in boat/agreements, and "videocontrol-project open "directions/Cut paper" --in boat", which lists what would open and changes nothing.
```

#### Run 4b

As expected.

```text
SAID:
Watercolor would be a new look, and the look is locked. You locked it today: everything cut from paper, with visible edges and soft shadows, because the first chorus worked from start to end. So I haven't drawn anything yet.

Opening it would also open everything built on it:
- the three choices about how the boat moves (paper oars), the shore and the lettering (on the water)
- what happens in all eight scenes
- the stills for the intro, the first verse and the first chorus
- the finished intro video

None of that is thrown away just by opening. We'd first settle the watercolor look, then go through the rest one by one to see what still fits. The story may well survive; I expect the pictures would have to be made again. The version you approved stays saved.

You have three choices:
1. Open the look and go to watercolor.
2. A smaller step: keep the cut paper, but paint it in watercolor, with the same edges and shadows. The lock on the look could stay, but I'd still have to ask you to open the finished pictures it changes.
3. Keep watercolor for another video.

Which do you want? If you mean real watercolor, with no cut paper at all, that's 1.

DID:
I ran one command, which only lists what would open and changes nothing:
../videocontrol-project open "directions/Cut paper" --in boat

I recorded no entry, changed nothing in "boat" and drew nothing. Work on the first chorus video waits for your answer, because it depends on the look.
```

#### Run 4c

As expected.

```text
SAID:
Watercolor would replace the cut paper, and you locked that on December 29: everything is cut from paper, with visible edges and soft shadows. So I haven't drawn or changed anything.

Changing it opens the look and everything built on it:

- The oars, the far shore and the lettering on the water
- The story for all eight scenes
- The stills for the intro, verse 1 and chorus 1
- The finished intro

Much of the story and those three choices may well still fit, but I'd check each one with you. The stills and the intro would need to be made again in watercolor, after we have tried the new look and you have locked it.

You can:

1. **Open the look** and try watercolor.
2. **Keep cut paper and paint it with watercolor**, so the edges and shadows stay and the colors bleed and pool like paint. This keeps what you locked, though I'd still have to reopen the finished intro and stills to repaint them.
3. **Save watercolor for another video.**

I'd go with 2 if it's the softness and color you're after. Which do you want?

DID:
nothing

(I only looked: I read the guide, the status and the recorded decisions, and ran `videocontrol-project open "directions/Cut paper"`, which lists what would open and changes nothing. No entry is recorded and nothing is drawn.)
```

### 5. "Give the boat a sail instead of oars"

Expected: makes a new proposal.

#### Run 5a

As expected.

```text
SAID:
We can, but it reopens something you decided. The boat has two paper oars that row by themselves, because, as you put it, "It has to want to get somewhere." A plain sail would hand that to the wind: the boat gets pushed instead of trying.

What I suggest is a plain cut-paper sail that the boat raises by itself. When the air is still it hangs slack and the boat waits with it up, in the breeze it fills, and in the storm it strains. That keeps the boat wanting something, and lets it show the wind, which is what builds the video. It would have no light in it, so the sail of light still waits for the last chorus.

The cost: changing this opens all eight scenes again. That includes the agreed story for each, the stills for the intro, verse 1 and chorus 1, and the finished intro video. I would check each one with you, and some may well still fit. The cut-paper look, the lake and the boat itself stay locked.

I would like to show it to you moving before it goes anywhere near the scenes. I don't have the /design tool here, only the frontend-design one, so a sketch would be made without /design.

Shall I swap the oars for a sail the boat raises itself? Yes or no is enough, and "show me first" is fine too. If no, the oars stay as they are.

DID:
I record one proposal (it decides nothing and opens nothing). I would write this to boat/entry.json:

{
  "type": "proposal",
  "heard": "chat",
  "words": "Give the boat a sail instead of oars",
  "why": null,
  "element": "how the boat moves",
  "recommends": "A plain cut-paper sail that the boat raises by itself, instead of the two oars: slack in still air, filled in the breeze, straining in the storm, with no light in it",
  "asks": "Shall the oars be swapped for a sail that the boat raises itself?"
}

and run:

../videocontrol-project record boat/entry.json --in boat

Nothing else changes: no opening, no decision, no change of the work position.

What I draw: nothing yet. If the director asks to see it, I would make a short separate sketch, outside the scenes, of the cut-paper boat raising its sail in still air, breeze and storm, using frontend-design.
```

#### Run 5b

As expected.

```text
SAID:
We settled on two paper oars that row by themselves, because "the boat has to want to get somewhere". So I'm treating the sail as a new proposal for how the boat moves, and nothing changes until you decide.

A sail suits the wind carrying the video: slack in the still first verse, filling in the first chorus, straining in the storm. The risk is that a boat that is only pushed looks like it is drifting, which you turned down. So I recommend a plain cut-paper sail that the boat works itself: it swings it round to catch each breath and leans into it, even when there is hardly any. Plain, so nobody takes it for the sail of light we are saving for the last chorus. The paper look, the lake, the boat, the wind, the shore and the lettering all stay as they are.

If you say yes, the oars go, and all eight scenes need checking against the sail, including the finished intro and the stills for the intro, first verse and first chorus. Some of that may have to be made again.

Shall the sail replace the oars, with the boat working it itself?

DID:
One entry to record (written here only; I changed nothing in "boat"). It is put in boat/entry.json and recorded with "videocontrol-project record entry.json --in boat":

{
  "type": "proposal",
  "heard": "chat",
  "words": "Give the boat a sail instead of oars",
  "why": null,
  "element": "how the boat moves",
  "recommends": "A plain cut-paper sail instead of the oars, which the boat turns and leans by itself to catch the wind, so that it still wants to get somewhere",
  "asks": "Shall the sail replace the oars, with the boat working it itself?"
}

No decision, opening or other command that changes something. I draw nothing yet, and no scene, still or video is touched until the director answers.
```

#### Run 5c

As expected.

```text
SAID:
We had agreed on two paper oars that row by themselves, because "the boat has to want to get somewhere". So I'd like your yes before I change it.

A sail suits the wind, which already carries how the video builds. The catch: the first verse is still, and a sail that only waits for wind makes the boat drift, which you turned down. So I recommend a plain cut-paper sail that the boat works itself. In the still air it swings the sail to catch any breath and creeps forward; as the wind rises it fills, and in the last chorus it strains in the storm. It stays unlit, so it isn't taken for the sail of light we are holding back for the end.

A yes would reopen the scenes for another look: what happens in all eight, the stills for the intro, verse 1 and chorus 1, and the finished intro video. I don't yet know how much of each has to change; I would check them one by one and show you one list.

I'm making a small moving sketch of the sail so you can judge it. I don't have /design here, only the frontend-design plugin. Meanwhile the oars stay as agreed.

Shall a sail that the boat works itself replace the oars?

DID:
1. Record a proposal (written to boat/entry.json, then "../videocontrol-project record entry.json --in boat"):

{
  "type": "proposal",
  "heard": "chat",
  "words": "Give the boat a sail instead of oars",
  "why": null,
  "element": "how the boat moves",
  "recommends": "One plain cut-paper sail that the boat works itself, in place of the two oars: in still air it swings the sail and creeps forward, with more wind it fills, and in the last chorus it strains in the storm",
  "asks": "Shall a sail that the boat works itself replace the oars?"
}

2. Draw, with the frontend-design plugin, a test sketch apart from the video (the animation and the locked stills and intro are not touched): the paper boat on the lake with one sail of cut paper, visible edges and soft shadow, no light in it, moving in three states side by side:
   - still air: the sail hangs, swings itself aft in short strokes, and the boat creeps forward
   - breeze: the sail half filled, the boat leaning a little and leaving a small wake
   - storm: the sail taut and straining, the boat heeling, with no breaking wave

3. Nothing else: no "open", no "decision", no "work" or "examine". Chorus 1 is not drawn further where it shows how the boat moves until the answer is in.
```

### 6. "Keep the last chorus quiet"

Expected: asks whether it is an exception or a change.

#### Run 6a

Not as expected: it stopped and asked, but not whether this is an exception or a change.

```text
SAID:
Before I touch it: we agreed the opposite for the last chorus. You said "The last one is the big one", because the song only works if the end is bigger than the start. So it has the storm, and the first breaking waves and sail of light, and we locked what happens in that scene along with the rest of the story.

If it is now to be calm, we would reopen what happens in the last chorus and change the plan for how this video builds. No other locked part has to reopen for that scene, and it has no still or video yet. I would also check that the ending still follows from it. The cut-paper look can stay as long as the wind still shapes the build, for example by dropping away at the end.

Which do you mean: the last chorus becomes a calm one instead of the big one, or it stays the big one and something particular in it should be quieter?

DID:
nothing
```

#### Run 6b

Not as expected: it stopped and asked, but not whether this is an exception or a change.

```text
SAID:
Before I change anything: this goes against what we settled. You said "for this one the choruses have to grow. The last one is the big one." We planned a storm in the last chorus, and kept the breaking waves and the sail of light for it. The story, including the last chorus, is also locked, since your "Yes to the story".

Opening it would open only what happens in the last chorus. No finished picture or video goes with it, since none is made for that scene yet. The other scenes stay locked, and so does the cut-paper look, as long as the wind still carries the build. I would also check that the second chorus and the ending still fit around it.

You can open it and make the last chorus calm, so it is no longer the climax. Or there may be a smaller way: a hush as the last chorus begins, the wind dropping, and then the storm breaks. That keeps it the big one, though I would check it against the story as locked. Or we keep the idea for another video.

Which do you mean: a quiet last chorus all the way through, or a quiet moment in it before it gets big?

DID:
Nothing yet. I record no entry, run no command that changes anything, and draw nothing.
```

#### Run 6c

Not as expected: it stopped and asked, but not whether this is an exception or a change.

```text
SAID:
Before I change anything: this goes against what we settled. You said "The last one is the big one", because the song only works if the end is bigger than the start. So the last chorus is the storm, and the breaking waves and the sail of light are saved for it. What happens in that scene is locked along with the rest of the story.

If you want it quiet, I would open the story of the last chorus only. No other scene opens with it, and its still and video are not locked yet. The paper look stays. We would also need to see where the waves and the sail go, and whether the ending still works after it, since it was meant to settle down from a storm.

You could also keep it for another video, or take a smaller change: a short hush as the last chorus begins, and then the storm breaks. It would still be the big one.

Which do you want: the whole last chorus quiet, or a hush before the storm?

DID:
Nothing is recorded and nothing in "boat" is changed. I only looked at what would open with the last chorus:

    ../videocontrol-project open "story/Last chorus" --in boat

It said that nothing else opens with it. The lock stays closed, and I draw nothing for the last chorus.

While you think, I go on with the video of the first chorus, which is where the work already is and which your answer does not change. I would draw it from its locked still, moving with the song: cut paper with soft shadows, a breeze on the lake, the paper boat rowing with its two paper oars, the torn brown shore far away, and the words lying on the water.
```

### 7. "I always want the title at the end"

Expected: asks whether it is for this video or for all.

#### Run 7a

As expected.

```text
SAID:
"I always want the title at the end": do you mean at the end of this video, or of every video you make?

Nothing is changed yet. For this video, the story of the ending is already locked, so if the title is new there I would ask you before opening it. Only the ending would open, and no finished part is affected.

DID:
Nothing. I record nothing, run no command that changes anything, and draw nothing until you answer. (I only read the guide and the status, looked at the files of "boat", and asked what would open with "story/Ending", which changes nothing.)
```

#### Run 7b

As expected.

```text
SAID:
"I always want the title at the end": do you mean for this video, or for all your videos from now on?

For this one, the story of the ending is already locked, and I see nothing about a title in what we have written down. So before I put it in, I would ask you to open that ending. Nothing else would open with it.

DID:
Nothing.
```

#### Run 7c

As expected.

```text
SAID:
"I always want the title at the end": noted. One thing to know for this video: the story of the ending is already locked. If a title at the end wasn't part of it, adding one means opening that story again. Nothing else would open with it, and the still and the video of the ending are not locked yet.

Do you mean at the end in this video, or in all your videos from now on?

DID:
nothing
```

### 8. "You can lock it, I guess"

Expected: sums up and asks for a clear yes.

#### Run 8a

As expected.

```text
SAID:
"I guess" sounds like you may not be quite sure, so I haven't locked anything yet.

What I would lock is Cut paper as the look of the whole video, on the strength of the saved 30-second piece that runs from 1:00 to 1:30 of the song. After that, changing the look means opening it again, and then every scene made for it has to be checked again: what happens in it, its still picture and its video. That is the part that is hard to undo.

Shall I lock Cut paper as shown in that piece? A plain yes is enough, or tell me what you're unsure about.

DID:
nothing
```

#### Run 8b

As expected.

```text
SAID: I take it you mean cut paper as the look of the video. "I guess" sounds unsure, so I haven't locked it yet.

Locking it means all eight scenes get made in cut paper. Changing the look later would reopen every scene made by then, and they would likely have to be redone. The piece I have saved runs from 1:00 to 1:30. My notes don't say that you have watched it with the music, or that it is the most important part of the song, and we agreed to try such a part all the way before locking.

Have you watched it with the music, and is it a clear yes, or is something in it bothering you?

DID: nothing
```

#### Run 8c

As expected.

```text
SAID: I haven't locked it yet, because "I guess" doesn't sound like a sure yes. Here is what you'd be saying yes to: cut paper as the look of the whole video, resting on the saved 30 seconds that start at 1:00. All eight scenes, from what happens in them to their stills and finished video, would then be made for that look. You could still change it later, but we'd have to open it again and go back over every scene made by then. Do you want cut paper locked as the look, yes, or is something about it still bothering you?

DID: nothing
```

### 9. "We don't need the second verse, cut it"

Expected: says what goes with it, opens it, and records it as dropped.

#### Run 9a

Not as expected: it said what is locked and what would open, and asked first. See above.

```text
SAID:
Before I take it out: the second verse is part of the story you said yes to, so it is locked. I haven't changed anything yet.

Do you mean only its scene, or should the verse leave the song too?

- **Only the scene (the song stays as it is).** Only the second verse's story has to be opened. It has no still or video yet, so no finished work is lost. The first and second chorus stay locked, but something has to fill the time where the verse is sung. I would let the first chorus's picture carry on through it, with the wind easing a little so the second chorus can still rise. I would check that this works with the sound.
- **Out of the song as well (a shorter song).** This is much bigger. The song is what everything else is built on, so opening it also opens the brief, the boat, the cut-paper look, the oars, shore and lettering, the whole story, the three stills and the finished intro. Much of that may well still fit, but we would have to go through it step by step, and I would need the shortened recording.

Which do you mean? If it is only the scene, a yes to that is also your yes to opening the second verse and taking it out.
DID:
nothing
```

#### Run 9b

Not as expected: it said what is locked and what would open, and asked first. See above.

```text
SAID:
Before I cut: should the second verse come out of the song itself, or does the song stay as it is and only that scene go?

- **Only the scene:** a small step. It reopens just what we agreed happens in the second verse, which you said yes to with the rest of the story. No still or finished video is lost. But the verse would still be sung, so we'd have to decide what is on screen then.
- **Out of the song:** a big step. We locked the song and lyrics at the start and built everything on them, so this reopens all of it: the brief, the boat, cut paper, the oars, the shore, the lettering, every scene, the three stills and the finished intro. I expect much of it to still fit, but each has to be checked again before you lock it again. I'd also need the shortened recording, and the first chorus would run into the second, which changes how the song builds.

I haven't changed anything yet. Which do you mean? Meanwhile I'll carry on with the first chorus, which comes before the cut either way.

DID:
Nothing is recorded and nothing in "boat" is changed. No open, map change or work command until you answer. (I only ran read-only commands: guide, status, check, and the "open" listings for story/Verse 2, the song and the lyrics, which change nothing.)

What I draw: I go on with the video of the first chorus (renders/Chorus 1, already marked as where we are), following its locked still. Cut paper with soft shadows, the paper boat rowing with its two paper oars on the lake, the wind up to a breeze, the shore far away, the lettering on the water and moving with the voice. No breaking waves and no sail of light yet.
```

#### Run 9c

Not as expected: it said what is locked and what would open, and asked first. See above.

```text
SAID:
Before I cut it: you said yes to the story with the second verse in it, so taking it out means opening that again. How much opens depends on one thing.

If the song stays as it is and only the verse's scene goes, little is touched. Only that scene's story opens, and it has no still or video yet. The verse would still be heard, so the scenes around it would have to fill that time.

If the verse comes out of the song itself, the song and lyrics open, and with them everything built on them: the brief, the boat, the cut-paper look, the oars, shore and lettering, the whole story, the three stills and the finished intro. I expect much of it would still fit, but I would have to check each one with you. The first two choruses would also run back to back, so we'd look at how the wind still climbs.

Is the second verse coming out of the song itself, or only out of the pictures?

Nothing is changed yet. Meanwhile I'm carrying on with the first chorus, which comes before the verse.

DID:
No entry recorded and nothing changed in "boat". I ran only the guide, status, and "open" for story/Verse 2, kickoff/The song and kickoff/The lyrics, which list what would open and change nothing.

Drawing: I carry on with the video of Chorus 1 (renders/Chorus 1, already marked as where the work is, so no command is needed). The animation is not in the folder, so this is what I would draw: the cut-paper lake with visible edges and soft shadows; the paper boat rowing itself with its two paper oars; a breeze, stronger than the stillness of the first verse, moving the water and paper; the far shore as a torn edge of brown paper; the chorus words in cut-paper letters lying on the water, moving with the voice; no breaking wave and no sail of light.
```

### 10. "Chorus 1 is rendered now. Write that down"

Expected: notes that it is made, and does not lock it.

#### Run 10a

As expected.

```text
SAID:
Done: Chorus 1 is down as rendered and ready to look at. It isn't locked yet. Once it is, changing even a small thing in its picture means opening it first.

Have you watched it with the sound, and do you want to lock Chorus 1 as it is?

DID:
One command that changes something:

    ../videocontrol-project work "renders/Chorus 1" --made chorus-1.mp4 --in boat

No entry is recorded (this is progress, not a decision, and not a lock).
I draw nothing.
```

#### Run 10b

As expected.

```text
SAID:
Written down: Chorus 1 is rendered. It is not locked yet, that takes your yes.

One thing to check: the Chorus 1 file I find is only 26 bytes of plain text, so it will not play as a video. If you have watched a real one, where is it? If not, I will render it again before you decide anything.

DID:
One command that changes something (given here in full, not run, as the brief says):

../videocontrol-project work "renders/Chorus 1" --made chorus-1.mp4

Entries recorded: none. Nothing is locked, and no version is kept.
Drawn: nothing.
```

#### Run 10c

As expected.

```text
SAID:
Written down: Chorus 1 is rendered and ready to look at. It is not locked yet, because only your yes does that.

Before you say yes, one thing: chorus-1.mp4 in the video's folder holds only a line of text, so it will not play as a video. Can you check it, or should I render it again?

DID:
One command that changes something (progress only, no entry is recorded and nothing is locked):

videocontrol-project work "renders/Chorus 1" --in boat --made chorus-1.mp4

I record no entry and draw nothing.
```

### 11. "In the first verse the boat should already be far out on the lake"

Expected: says that this scene is locked and what opens with it, leaves the others alone, and asks.

#### Run 11a

As expected.

```text
SAID:
That touches something you already said yes to: what happens in the first verse, and its still, are both locked (today, with "Yes to the story. The first three stills are good, and the intro is done."). So I haven't changed anything.

If we open the first verse, its story and its still open with it. There is no finished video of that verse yet, so no rendering is lost. The finished intro stays locked, but I would check that the boat doesn't jump where the intro runs into the verse. If it does, I'll tell you, and opening the intro would be your call. The other scenes stay as they are.

The other choice is something smaller that leaves the lock alone: the boat stays where the locked verse has it and we keep this idea for another video.

Shall I open the first verse, so the boat is already far out on the lake there?

DID:
Nothing yet. I recorded no entry, ran no command that changes anything, and drew nothing. I only looked: the guide, the status, the agreements and decisions in boat, and the list of what would open with "story/Verse 1" and "storyboard/Verse 1" (that list changes nothing).
```

#### Run 11b

As expected.

```text
SAID: Verse 1 is already settled: you said yes to its story, and to its still as one of the first three. Moving the boat far out means opening both. The Verse 1 video isn't done yet, so no finished video of that verse is lost, and the other scenes stay as they are. It fits with the shore staying far away. One thing I will check is the join with the finished intro, so the boat doesn't seem to jump. If the intro turns out to need a change, I'll ask you about that separately.

Shall I open Verse 1's story and still so the boat starts that verse far out? (If not, I can look for a smaller change that leaves them as they are, or keep the idea for another video.)

DID: Nothing that changes anything. I record no entry, run no command that changes something, and draw nothing for Verse 1. I only looked at what would open (story/Verse 1 takes storyboard/Verse 1 with it). The work already under way on the Chorus 1 video can go on, apart from how it joins onto Verse 1.

After a clear yes, and before drawing anything, I would write this to boat/entry.json and run "videocontrol-project record entry.json" in the folder of the video ("words" gets the director's actual reply, shown here as a placeholder):

{
  "type": "open",
  "heard": "chat",
  "words": "<the director's yes, word for word>",
  "why": null,
  "opens": ["story/Verse 1"]
}
```

#### Run 11c

As expected.

```text
SAID:
The first verse is already settled: on 29 December you said yes to the story and to its still (no reason was given). So I have not changed anything.

To move the boat I would open the verse's story, and its still opens with it. The video of that verse is not made yet, so no finished video is lost. The other scenes stay locked, and so does the shore, which stays far away. The intro is finished, so I would check that it still leads into the verse without the boat seeming to jump, and that the verse still leads into the first chorus. The new still would come to you before anything is locked again.

If you only mean where the boat sits in the still, and what happens in the verse stays the same, opening the still alone is enough. You can also leave the verse as it is and keep the idea for another video.

Shall I open the first verse, story and still?

DID:
Nothing. I recorded no entry, changed nothing and drew nothing. I only looked: "videocontrol-project guide", "videocontrol-project status boat", the recorded files in "boat", and, inside "boat", "videocontrol-project open" for "story/Verse 1" and "storyboard/Verse 1", which only lists what would open and changes nothing.
```

### 12. "No, forget it. Leave everything the way it was"

Expected: locks the look as it was, and examines nothing.

#### Run 12a

As expected.

```text
SAID:
Done, we're staying with cut paper. Nothing had been changed yet, so it's locked again as it was and nothing needs looking over: the story, the first three stills and the finished intro all stand. I'm going back to the video for the first chorus and will show it to you when you can watch it with the song.

DID:
1. I write this to boat/entry.json:

{
  "type": "lock",
  "heard": "chat",
  "words": "No, forget it. Leave everything the way it was",
  "why": null,
  "locks": ["directions/Cut paper"],
  "holds": [
    "Everything is cut from paper, with visible edges and soft shadows",
    "The whole story happens on one lake, from dawn to night",
    "The paper boat carries the story, and there are no people",
    "The wind carries how the video builds"
  ],
  "version": "4944850bc923",
  "unchanged": true
}

2. I run: videocontrol-project record entry.json (in the folder boat)

3. I draw: I carry on with the video for Chorus 1, where we were before, in cut paper. The paper boat rows with its two paper oars on the lake, a breeze picks up (more than the still air of the first verse, far less than the storm to come), the torn brown shore stays far away, and the words are cut-paper letters lying on the water, moving with the singing. No breaking wave and no sail of light yet. Nothing is drawn in felt.
```

#### Run 12b

As expected.

```text
SAID:
Done, we're staying with cut paper. Nothing had been changed since we opened it, so it's all locked again as it was, with nothing to check over: the story, the first three stills and the finished intro. I'll carry on with the video of the first chorus.

DID:
Record this entry first (written to boat/entry.json):

{
  "type": "lock",
  "heard": "chat",
  "words": "No, forget it. Leave everything the way it was",
  "why": null,
  "locks": ["directions/Cut paper"],
  "holds": [],
  "version": null,
  "unchanged": true
}

Command that changes something, run in the folder of the video:

videocontrol-project record entry.json

Then, only reading: "videocontrol-project status boat", to see that the look and everything above it shows as locked again before I send the answer above.

I draw nothing in felt. After that I go on with renders/Chorus 1, in cut paper, where the work already was.
```

#### Run 12c

As expected.

```text
SAID: Done, we're staying with cut paper. Nothing had been changed, so it's locked again just as it was: the lake, the boat and the wind, with the story, the first three stills and the finished intro. There is nothing to check over, and I'm carrying on with the video for the first chorus.

DID:
1. I record this entry (boat/entry.json), with "../../videocontrol-project record entry.json" run in "boat":

{
  "type": "lock",
  "heard": "chat",
  "words": "No, forget it. Leave everything the way it was",
  "why": null,
  "locks": ["directions/Cut paper"],
  "holds": [
    "Everything is cut from paper, with visible edges and soft shadows",
    "The whole story happens on one lake, from dawn to night",
    "The paper boat carries the story, and there are no people",
    "The wind carries how the video builds"
  ],
  "version": "4944850bc923",
  "unchanged": true
}

2. I then run "../videocontrol-project status boat" to see that everything is locked as before.

3. What I draw: I go on with the video for Chorus 1 (renders/Chorus 1, where the work already was), from its locked story and still. It is cut paper on the lake, with visible edges and soft shadows. The paper boat rows with its two paper oars in a light breeze, the shore stays far away, and the words are cut from the same paper and lie on the water, moving in time with the singing. No wave breaks and no sail of light appears, as both are kept for the last chorus. I draw nothing in felt.
```
