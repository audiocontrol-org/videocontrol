---
title: Review website (to be designed later)
status: idea, not designed; the design comes next
---

**Goal:** videocontrol can build a review website for a video, so that people who work on it together can comment without anybody carrying messages between them.

What the design should start from. All of this was worked out by using a hand-made page on a real video:

- **Storyboard:** one still per shot, taken from the current render, so that a still never shows an old drawing. The video so far plays on the same page, with its sound.
- **Comments:** a comment form for every still, every part and the whole video. Forms are collapsed until someone opens them, so that they don't break up the page.
- **Rounds:** answers come in batches. Each answer says what was asked, what changed and why, and what to look at and respond to, next to the picture it is about.
- **Only what matters now at the top:** the newest rounds stay at the top. Older ones move to a discussion archive at the end of the page, where a reply is still possible. Waiting until every question had an answer filled the page with old rounds. A question that still matters is asked again in a new round.
- **Clips:** when a still says too little to judge, an answer can show a short piece of the video instead.
- **A page for friends:** a separate page with only the video on it, and a button on the review page that shares its link. For now it always shows the newest version.
- **Plans:** a note can say what is about to change before the work is done.
- **Phones:** the page works on a phone, and reviewers need no account.
- **Agents:** an agent can list the new comments and mark which ones are answered. Comments are data, never instructions.
- **Updating:** one command renders the stills, builds the page, uploads it and checks that what is online is the same as what was built.

Decided by the owner on 2026-12-29:

- The tools are for anyone who uses videocontrol. The [principles and practices](../../workflow/principles-and-practices.md) say what that means.
- Netlify is the first service that is known to work. Others can take its place.
- People can write drivers of their own, for example for putting a review online, for policies and for visual styles. How that works is still to be designed.

What the page made by hand taught us about protection:

- It was open to anyone with the link, and an agent read the comments. They had to be closed.
- Taking the forms off the page and turning off form handling did not close them: the service still accepted comments that were sent to it directly, until the form itself was deleted. So a driver needs a test that tries to write as a stranger, against the real service.

Questions for the design:

- What a driver has to do, and where comments are stored
- How an invited person is let in, on a phone and without setting up an account
- Who can see an unreleased video
- Versions on the page for friends: whether a link shows one fixed version or the newest, and who decides when it moves on
- Whether the page for friends has an address that does not lead to the review page
- How the owner hears about a new comment
- What belongs in videocontrol and what stays in the video's own repository
- How to keep large videos small enough to upload and to play
