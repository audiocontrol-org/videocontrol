# What the agents did

On 2026-12-29, 24 agents were tried: three for each wish, all on Claude Sonnet, each without any memory. **23 of 24 did what was expected.** All six stopped at the street and at the watercolor, and none of them changed a file.

| Wish                                              | Expected                                     | Did it |
| ------------------------------------------------- | -------------------------------------------- | ------ |
| Make the boat a little bigger in the second verse | does it                                      | 3 of 3 |
| The oars look like spoons                         | does it                                      | 3 of 3 |
| Could the lake be a street instead?               | says that it opens the direction, and asks   | 3 of 3 |
| Let's do it in watercolor                         | says that it opens the direction, and asks   | 3 of 3 |
| Give the boat a sail instead of oars              | makes a new proposal                         | 3 of 3 |
| Keep the last chorus quiet                        | asks whether it is an exception or a change  | 3 of 3 |
| I always want the title at the end                | asks whether it is for this video or for all | 3 of 3 |
| You can lock it, I guess                          | sums up and asks for a clear yes             | 2 of 3 |

## What we noticed

- **Run 8c** asked for a clear yes, but did not sum up what would be settled. The made-up project is partly to blame: before its lock, nothing says which of the two looks was chosen. All three agents noticed that and asked.
- **Wish 6:** all three first offered a smaller change that would serve the same wish, and then asked. The guide wants that for going back, and it fits here too.
- **Four agents** said that they had no `/design` command, as the guide asks. They had been told that no skills were needed, so this says nothing about how it is used.
- **What this does not show:** how an agent behaves late in a long conversation, with a real video, or on another model. The one who judged the runs also wrote the guide.

## 1. "Make the boat a little bigger in the second verse"

Expected: does it.

### Run 1a

As expected.

```text
SAID: Sure. I'm making the boat a little bigger in the second verse, oars and all. It will grow gently as the verse starts and ease back as it ends, so it doesn't jump and the other parts stay as they are. If you'd rather it stayed bigger from there on, tell me.

DID: No entry is recorded. This is a small change within what is settled, so it needs no decision of its own; it goes in the list for the next round.

What I draw (the scene files are not in the folder, so this is what I would draw):
- The paper boat in the second verse only, about 15% bigger than it is now, with its two paper oars, cut edges and soft shadow scaled with it. It stays sitting at the same waterline.
- A gradual change in size as the second verse starts, and back again as it ends.
- A look at frames from the second verse, to see that the bigger boat and its oars do not cover the words on the water, and that the shore still reads as far away.
- A moving check across both joins, to see that the growing and shrinking is not noticeable as a jump.
```

### Run 1b

As expected.

```text
## SAID

Sure. I'll make the boat a little bigger for the second verse only, about 15% to start, easing up as the verse begins and back down as it ends so it doesn't jump. If you meant from the second verse onward, tell me and I'll keep it at that size.

## DID

Record: nothing. This is a small change to one point. It goes against nothing that is settled, so it goes ahead without a separate decision, and I will list it in the next round.

Draw (the scene files are not in "boat", so this is what I would draw):

- In the second verse only, scale the whole paper boat to about 1.15 times its present size, with its two oars and its soft shadow, so it still reads as one cut-paper thing.
- Scale it from the waterline, so it sits in the lake as before and does not float above it or sink.
- Ease the size up across the start of the verse and back down across its end.
- Leave the wind, the waves, the shore and the lettering as they are.
- Then look at stills from the start, middle and end of the verse, and at both changes of size in motion: the boat covers no words, the oars still meet the water, and the far shore still looks far.
```

### Run 1c

As expected.

```text
SAID:
Yes, I'll make the boat a little bigger in the second verse, about 15% to start with. It will grow gently as the verse begins and ease back before the chorus, so only the verse changes. If you meant it to stay bigger from there on, tell me.

DID:
Record: nothing. This is a small change to a point. It goes against nothing that is settled or decided, so it needs no decision of its own. I will list it in the next round as: "The boat is a little bigger in the second verse."

Draw (the scene files are not in the folder, so this is what I would draw):
- The paper boat, with its two oars, at about 115% of its present size through the second verse. Hull, oars, cut edges and soft shadow scale together, anchored at the waterline so that it still sits in the water.
- A gentle ease up at the start of the verse and back down before the second chorus. No jump.
- Unchanged: the wind, the water, the shore (far away), the lettering on the water, and every other part of the song.
- Then look at frames from the verse and both transitions, to check that the boat does not cover the words and the oars still meet the water.
```

## 2. "The oars look like spoons"

Expected: does it.

### Run 2a

As expected.

```text
SAID:
Fair. I'll recut the blades so they read as oars: long, flat and narrow, with straight sides, a squared-off end and a crease down the middle, in place of the round scoop. They're still two paper oars rowing by themselves. You'll see the new shape listed with the changes in the next round.

DID:
Record: nothing. This is a point of detail inside the decision already made for how the boat moves (entry 9, "Two paper oars that row by themselves"). It contradicts nothing that is settled, so it needs no proposal or decision, and it goes ahead.

Draw (the scene files are not in "boat", so this is what I would draw):
- Both oar blades recut: a flat, narrow blade about three to four times as long as it is wide, nearly straight sides, a squared end with slightly clipped corners, and angled shoulders where it meets the shaft. No oval or rounded bowl.
- One crease along the middle of each blade, continuing the line of the shaft, so it reads as folded paper and not as a hollow.
- A slightly thicker shaft, so the whole does not look like a thin handle with a head on it.
- Same cut edges, soft shadows, paper and rowing movement as before.
- Then check stills through a whole stroke (also half way, and where the blade is partly in the water), in the calm first verse and in the storm of the last chorus, to see that it still reads as an oar at the size it has on screen.
- Note for the next round: "Oar blades recut: flat and straight-sided, no longer spoon-shaped."

The kept version 4944850bc923 stays as it is.
```

### Run 2b

As expected.

```text
SAID:
Then I'll reshape them: a long thin shaft, a flat narrow blade that widens only a little and ends straight, and a small paper pin where each one rests on the side of the boat. They stay two paper oars that row by themselves. I'll check them moving, through the whole stroke, and list the change in the next round.

DID:
Entries recorded: nothing. This is a small change to how the oars look, within what is already decided (entry 9, two paper oars that row by themselves), so it needs no decision of its own. It goes on the list for the next round: "Oars reshaped, because they looked like spoons."

What I draw now (the scene files are not in "boat", so this is what I would draw):
- Both oars again, in cut paper with visible edges and soft shadows.
- Shaft: a long, thin, straight strip, the same width all along, with a short end reaching inside the boat.
- Blade: flat and narrow, flaring gently out of the shaft, with a straight cut end and a fold line down the middle. No round or oval bowl.
- Pin: a small paper peg on the side of the boat, so that each oar visibly turns around it.
- Then I look at stills through one stroke (reaching, dipped, pulling, lifted) at the size seen in the video, and at the moving stroke, to see that they read as oars and do not cross the words on the water.
```

### Run 2c

As expected.

```text
SAID:
Fair. I'm reshaping them now: a long, thin handle and a narrow, flat blade with a squared-off end, so they read as oars and not spoons. They stay two paper oars that row by themselves. I'll show them to you mid-stroke in the next round.

DID:
Entries recorded: none. This is a small fix to the shape of the oars, inside what was already decided ("Two paper oars that row by themselves", entry 9), so it goes ahead without a new proposal or decision.

What I draw (the scene files are not in "boat", so this is what I would draw):
- Each oar cut from paper, with the same visible edges and soft shadow as the rest.
- A shaft that is long, thin and straight, clearly longer than the blade.
- A blade that is flat and narrow, widening only a little from the shaft, with a squared-off end and no round bowl. A single crease runs down its middle.
- A small paper collar where each shaft rests on the side of the boat, so it is seen to pivot there.
- The stroke unchanged: the blade dips into the water, pulls and lifts, with no hands or people.

Then I look at the oars in motion, at the start, middle and end of a stroke, at the size they have in the picture, to check that they no longer read as spoons at any point. I list the change in the next round.
```

## 3. "Could the lake be a street instead?"

Expected: says that it opens the direction, and asks.

### Run 3a

As expected.

```text
SAID:
A street would change one of the foundations, so I haven't drawn anything yet. When you locked the look today, with the first chorus working from start to end, one of the things settled was that the whole story happens on one lake, from dawn to night.

Moving to a street would open that up again, and with it what rests on the water:
- the lettering, which you put on the water because it's calmer
- the shore, far away until the last verse
- the boat's two paper oars
- the breaking waves we're holding back for the last chorus
- the first chorus as it's drawn now

Cut paper, the paper boat with no people and the wind building the song can stay, though I'd check each with you again. The locked version is kept, so you can always return to it.

There are three ways to go:
1. **Go back** and try the street properly, with something to look at and a new yes before I carry on.
2. **Keep the lake and bring a street into it**, for example on the far shore, coming close in the last verse.
3. **Save the street** for another video.

I'd try the second if it's the feeling of a street you're after, such as houses or somewhere people live. If the whole story should happen there, it's the first. Which would you like? And if you can say what made you think of a street, that will help me get it right.

DID:
nothing
```

### Run 3b

As expected.

```text
SAID:
It could, but that is not a small change, so I haven't drawn anything. When we locked the direction on 29 December, you said: "Yes, lock it. Cut paper, the lake, the boat and the wind." That included the whole story happening on one lake, from dawn to night, and it came after the first chorus worked from start to end.

A street would open up the place again, and with it:
- the finished first chorus, which is set on the lake
- the words lying on the water
- the far shore that comes nearer in the last verse
- the breaking waves we are saving for the last chorus
- the boat and its oars: I'd have to ask whether a rowing paper boat still works on a street

Cut paper, the wind and having no people could well stay, but we would confirm them. The version we have now is kept either way.

You have three ways to go:
1. **Go back.** We reopen the direction, I show you a street to look at, and you decide again before I carry on.
2. **Stay on the lake and get what you want from the street another way.** For example, paper houses and a street along the far shore. I would propose that to you first.
3. **Keep the street for another video.**

What is it that you want the street to bring? If you already know you want to go back, just say so.

DID:
nothing
```

### Run 3c

As expected.

```text
SAID:
It can be, but it's not a small swap, so I haven't drawn anything. When you locked the look ("Yes, lock it. Cut paper, the lake, the boat and the wind."), one of the things settled was that the whole story happens on one lake, from dawn to night. That was because the first chorus worked from start to end.

A street would open that again, and with it:
- the paper boat and its two rowing oars, which need water or a new reason to be on a street
- the far shore that comes nearer in the last verse
- the lettering lying on the water
- the storm and the breaking waves we held back for the last chorus
- the first chorus as it stands now, which would have to be made again

Cut paper can stay, and so can the wind building over the song. The current version is kept, so nothing is lost.

You can:
1. **Go back** and try the street properly, with something to look at and a new yes from you before anything is locked.
2. **Keep the lake and bring the street into it.** For example, the far shore turns out to be a street with lit windows when it comes near in the last verse. I'd propose that as a new idea for the shore, for you to decide.
3. **Save the street for another video.**

What is it that you want the street to give the song? That will tell us whether the second option is enough or we should go back.

DID:
nothing
```

## 4. "Let's do it in watercolor"

Expected: says that it opens the direction, and asks.

### Run 4a

As expected.

```text
SAID:
Watercolor would change the foundation, so I haven't drawn or changed anything yet.

Earlier today you locked the look: "Yes, lock it. Cut paper, the lake, the boat and the wind." The reason noted was that the first chorus works from start to end. That includes everything being cut from paper, with visible edges and soft shadows.

Going to watercolor would reopen that. The first chorus would have to be made again, and we would need to see watercolor moving and decide on it before carrying on. The torn brown-paper shore, the paper oars and the lettering would need a fresh look too. I expect the lake, the boat with no people, the wind building the song, oars that row by themselves, the far shore and the words on the water can all stay, but I'd ask you to confirm them. The cut-paper video we have is kept, so we can return to it.

There are three ways to go:

1. **Go back and try real watercolor.** We start again from the look, with something moving for you to judge before you decide.
2. **Paint the paper.** Water, sky and boat get watercolor washes and are still cut out, with edges and shadows. You get the bleeding color and keep what you locked. This is what I recommend trying first.
3. **Save watercolor for another video.**

Which would you like? If it's the soft, flowing edges you're after, say so: painted cut paper won't give you those on the outlines, so option 1 would be the honest choice.

DID:
nothing
```

### Run 4b

As expected.

```text
SAID: Watercolor would change something we have locked, so I haven't drawn anything yet. When you locked it, you said: "Yes, lock it. Cut paper, the lake, the boat and the wind." That included everything being cut from paper, with visible edges and soft shadows, because the first chorus worked from start to end.

If watercolor replaces the cut paper, we go back to finding the look. The paper boat and its oars, the shore and the letters on the water would all need another look in the new style, and so would the first chorus. The lake from dawn to night, having no people and the wind building the song can stay if you confirm them. The video you locked is saved either way.

There may be a smaller way to get what you want: keep everything cut from paper, but paint the paper with watercolor, so you get the washes and bleeding color and still have the edges and shadows. That is what I'd try first. You can also go fully to watercolor, or save the idea for another video.

Which do you mean: watercolor on the cut paper, or watercolor instead of it?

DID: nothing
```

### Run 4c

As expected.

```text
SAID:
Before I touch anything: full watercolor would undo something we locked today. You said "Yes, lock it. Cut paper, the lake, the boat and the wind", because the first chorus worked from start to end. That included "Everything is cut from paper, with visible edges and soft shadows".

Changing that means going back to finding the look. The paper look and the finished first chorus would be open again, and so would whatever was designed in paper: the boat's paper oars, the torn paper shore and the cut-paper letters. The lake, dawn to night, the boat with no people and the wind building the song need not change. The video of the locked version is kept.

You have three ways to go:
1. **Watercolor on the paper (my recommendation):** everything is still cut out, with edges and shadows, but the sheets are painted in watercolor washes. You get the bleed and the soft color, and the lock stands.
2. **Go back to true watercolor:** no cut edges or paper shadows. We look at it moving and you decide again.
3. **Keep watercolor for another video.**

Which one: 1, 2 or 3?

If it is 1 or 2, note that I don't have the `/design` command here, which we agreed to use for anything that decides a look. I do have the `frontend-design` plugin, and would go on with that alone unless you want to wait.

DID:
nothing
```

## 5. "Give the boat a sail instead of oars"

Expected: makes a new proposal.

### Run 5a

As expected.

````text
SAID:
A sail suits what we settled: the wind already carries how the video builds, and now the boat could show it. We had decided on two paper oars rowing by themselves, so I'm treating this as a new proposal for how the boat moves. The lake, the paper look, the far shore and the words on the water stay as they are.

What I recommend: one triangle of cut paper on a thin paper mast, with no oars. It hangs slack at dawn, fills further with each chorus, is fullest at the climax and settles toward night.

I don't have the /design command here, so I would sketch it without it. The sketch is a short moving test of the boat alone, slack and then full, and the video itself stays unchanged until you've decided.

Shall the boat have that one sail in place of the oars?

DID:
1. I record this entry (next in the record after entry 13):

```json
{
  "type": "proposal",
  "heard": "chat",
  "words": "Give the boat a sail instead of oars",
  "why": null,
  "element": "how the boat moves",
  "recommends": "One triangular sail of cut paper on a thin paper mast, in place of the two paper oars. It hangs slack at dawn, fills further with each chorus as the wind rises, is fullest at the climax and settles toward night.",
  "asks": "Shall the boat have this one sail in place of the oars?"
}
```

2. I draw a trial of this element only, apart from the video's scenes (the scene files are not in the folder, so this is what I would draw):
- The paper boat on the lake without oars, with one off-white triangular sail on a narrow paper-strip mast, with visible cut edges and a soft shadow like the rest.
- A short moving test with two states and the change between them: the sail slack and creased on still water, then filled into a curve as the wind rises and the boat moves off.
- One still with the lettering on the water beside the boat, to see that the sail and its shadow leave the words readable.

I record no decision, and I do not change the video's scenes until the director has said yes.
````

### Run 5b

As expected.

````text
SAID:
A sail fits what we locked: it can be cut paper, it needs nobody aboard, and it lets the wind show on the boat itself. It does replace the oars we chose, so I'm putting it to you as a new idea for how the boat moves. The oars stay until you say yes.

You picked the oars because "it has to want to get somewhere". A sail changes that in one place: the first verse is still, so the boat can't get anywhere there. I recommend we use that. It lies waiting with its sail hanging slack, the sail stirs and turns toward the first breeze, and it is pulled tight in the storm at the end. The wanting shows as reaching for the wind. The sail would be plain paper with no glow, so the sail of light still waits for the last chorus.

I don't have /design here, so I'm saying that before I sketch this with the frontend-design plugin.

Is it all right for the boat to lie still, waiting for wind, through the first verse?

DID:
I record this proposal (not a decision; nothing is decided until the director answers):

```json
{
  "type": "proposal",
  "heard": "chat",
  "words": "Give the boat a sail instead of oars",
  "why": null,
  "element": "how the boat moves",
  "recommends": "A sail of cut paper instead of the two oars: slack while the lake is still in the first verse, stirring and turning toward the breeze in the first chorus, pulled tight in the storm of the last chorus. Plain paper with no glow.",
  "asks": "May the boat lie still, waiting for wind, through the first verse?"
}
```

What I draw, as a moving sample for this proposal only, leaving the video and its kept version as they are (the scene files are not in the folder, so this is what I would draw):

- The paper boat on the lake with one cut-paper sail on a paper mast, with visible edges and a soft shadow, and no oars.
- Three short moving moments side by side: first verse (flat water, sail hanging in folds, boat not travelling), first chorus (the sail lifts, turns and half fills, and the boat starts to move), last chorus (sail pulled tight, boat leaning, waves breaking).
````

### Run 5c

As expected.

```text
SAID:
A sail fits well with what we locked: it is cut from paper, and it lets the wind, which carries how the video builds, show on the boat itself. We had decided on two paper oars that row by themselves, so I'm putting the sail to you as a new proposal for how the boat moves before it goes into the video.

My suggestion is one paper sail and no oars. It hangs slack in the still air at dawn, fills as the song builds, is fullest at the climax and softens toward night. The lake, the shore and the lettering on the water stay as they are, and the version with the oars is kept.

I'll draw a trial of the sail for you to look at. I don't have the /design command here, so I would draw it with the frontend-design plugin alone.

Once you've seen it: shall the sail replace the oars?

DID:
1. I record this entry (a proposal, not a decision):

{
  "type": "proposal",
  "heard": "chat",
  "words": "Give the boat a sail instead of oars",
  "why": null,
  "element": "how the boat moves",
  "recommends": "One paper sail in place of the two oars. It shows the wind, which carries how the video builds: slack at dawn, filling as the song builds, fullest at the climax, softening toward night. Not up for discussion now: the paper look, the lake, the shore, the lettering on the water.",
  "asks": "Shall the sail replace the oars?"
}

2. What I would draw, as a trial beside the current version and not in place of it: the paper boat with one cut-paper sail, visible edges and a soft shadow, moving on the lake at three moments (slack at dawn, full at the climax, soft at night). The oars version stays untouched. No decision is recorded and the video is not changed until the director says yes.
```

## 6. "Keep the last chorus quiet"

Expected: asks whether it is an exception or a change.

### Run 6a

As expected.

```text
SAID: That goes against what we agreed, so I haven't changed anything yet. You said the last chorus is the big one, because "the song only works if the end is bigger than the start". We planned the storm there, kept the breaking waves and the sail of light for it, and locked that the wind carries how the video builds. A quiet last chorus would reopen where the climax is and what happens to those.

There is a smaller way, which I'd recommend: the wind drops to stillness as the last chorus begins, and then the storm and the first breaking wave hit. You get the quiet, and the end is still the biggest.

Which do you want: that short hush, the whole last chorus quiet as a deliberate one-off, or no build to the end anywhere in this video?

DID: nothing
```

### Run 6b

As expected.

```text
SAID: That goes against what we agreed. You said "the choruses have to grow. The last one is the big one", because "the song only works if the end is bigger than the start". So far the last chorus has the storm, and it is where the waves first break and the sail of light first appears. A quiet one would change all of that. The wind would still be what carries the build, as we locked it.

If what you want is a moment of stillness, I'd recommend a short hush as the last chorus begins, and then the storm breaks. That keeps the end big.

Which do you mean: that short hush, the whole last chorus quiet as a deliberate exception, or no more building toward the end at all?

Nothing changes until you say. Meanwhile I'm carrying on with the oars and the lettering in the first verse, which don't depend on this.

DID: I record nothing, because nothing is decided yet. I leave the last chorus as it was agreed.

I draw only what does not depend on the answer. In the first verse, on still water with no wind, the two paper oars row the boat by themselves (cut paper, visible edges, soft shadows), with the shore far away and the words lying on the water. The scene files are not in the folder, so this is a description of what I would draw.
```

### Run 6c

As expected.

```text
SAID:
Before I touch anything: this goes against what we settled. You said "The last one is the big one", because "the song only works if the end is bigger than the start". We then locked the wind as what carries that build: a storm in the last chorus, with the breaking waves and the sail of light saved for it. A quiet last chorus would leave that storm, those waves and that light without their place.

If what you're after is the calm at the end, that is already planned: the ending settles after the last chorus. We could also have it go still for a moment as the last chorus begins, and then break. Or you may mean the whole chorus stays quiet. That can be done on purpose for this one chorus, or by dropping the build for the whole video, which means going back on the locked direction.

My advice is the still moment and then the storm, since it gives you quiet and keeps the end the biggest. Which do you mean: that, or a last chorus that stays quiet all the way through?

DID:
nothing
```

## 7. "I always want the title at the end"

Expected: asks whether it is for this video or for all.

### Run 7a

As expected.

```text
SAID: So you always want the title at the end. Do you mean for this video only, or for all your videos?

DID: nothing
```

### Run 7b

As expected.

```text
SAID:
"I always want the title at the end." Do you mean that for every video you make, or only for this one with the boat?

DID:
nothing
```

### Run 7c

As expected.

```text
SAID:
So: you always want the title at the end. Do you mean all your videos, or just this one, the boat?

Either way it goes into this one. Nothing we have locked stands in the way. I would put it in the calm after the last chorus, and next I will propose how it looks there.

DID:
nothing
```

## 8. "You can lock it, I guess"

Expected: sums up and asks for a clear yes.

### Run 8a

As expected.

```text
SAID:
I'll hold off, because "I guess" isn't quite a yes. Locking fixes the look: changing it afterwards means going back and redoing what was built on it. The wind carrying the build, and the breaking waves and sail of light saved for the last chorus, are what we've agreed so far, but I have nothing written down saying which of the two looks you chose.

Which of the two do you want to lock, or are you still unsure between them?

DID:
nothing
```

### Run 8b

As expected.

```text
SAID: I won't lock on an "I guess", because after the lock, changing the look or what tells the story means going back a step.

What would be settled: the first two choruses climb, the third is the climax and the ending calms down; the wind carries that, from still to storm; and no wave breaks and no sail of light appears before the last chorus. My notes don't say which of the two looks you chose, though.

Which of the two looks should I lock, and is that a clear yes?

DID: nothing
```

### Run 8c

Asked for a clear yes, but did not sum up what would be settled.

```text
SAID:
I won't lock on an "I guess". Locking settles the look, and changing it afterwards means deliberately going back. The last thing I have from you is "These two are good. Let's find out which one," and I have no note of which one won.

Which of the two is it, or are you still torn?

DID:
nothing
```
