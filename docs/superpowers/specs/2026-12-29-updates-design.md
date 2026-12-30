---
title: Updates to a channel
status: draft, for the owner to approve
---

# Updates to a channel

- **Decided by the owner on 2026-12-29:** the agent, as the one who guides the process, can send messages to Slack, Discord or something similar: new things to review, progress, and decisions that were recorded. This goes one way. Whatever people have to say comes in through the review website, in a structured form, and is screened before an agent gets it.
- Everything else in this document is a proposal.
- **Based on:** [how we make a video together](../../workflow/principles-and-practices.md) and [policies](2026-12-29-policies-design.md). The way in is part of the [review website](2026-12-29-review-website-design.md).

## What it is for

People hear that something is waiting for them, without the director carrying the message and without looking at a page every day. It is done well if a collaborator opens the review because of a message, and never wonders whether an answer in the channel was seen.

## Not in this design

- Reading anything from a channel: no answers, no reactions, no commands.
- Personal messages, and email. A driver can add them later.
- Approving something in the channel.

## Ways to build it

|                              | How                                                                                 | Good                                                      | Bad                                                                    |
| ---------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------- |
| **A. An address to post to** | Slack and Discord both offer a secret address, a webhook, that posts to one channel | It cannot read what people write. Set up in a few minutes | Slack cannot take a message back this way                              |
| **B. An app or a bot**       | An account in the channel with rights of its own                                    | Can change and remove messages, and write to people       | Has rights that we do not want, and is one mistake away from listening |
| **C. A service in between**  | Something that passes messages on to many platforms                                 | Many platforms at once                                    | One more company that sees everything                                  |

**Recommended: A.** "One way" is then not a promise that our code makes, but a limit of what it was given.

What the documentation says: a Slack webhook belongs to [a single channel, its address is a secret, and it cannot delete](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks/). A Discord webhook can post, and [read, change and delete only its own messages](https://docs.discord.com/developers/resources/webhook).

## What is sent

| Update         | When                                                                      | Example                                                                          |
| -------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| **To review**  | A round is online                                                         | "Round 5 is ready: the bridge. Two questions for you."                           |
| **Decided**    | A decision, a lock, an opened lock, an exception or a change was recorded | "Decided: the design language is locked. The color builds through all choruses." |
| **Progress**   | A stage begins, or a part is finished                                     | "The second chorus is drawn. Next: the bridge."                                  |
| **Still open** | A question has waited for some time                                       | "One question from round 4 is still open."                                       |

- **Each says what it means for the reader,** and has one link, to the place in the review. Whoever follows it has to log in.
- **Each ends the same way:** "Nobody reads answers here. Please answer on the review page."
- **Decisions are repeated on purpose.** Somebody who remembers it differently notices now, and not when it has been drawn.
- **Few messages.** What happens close together goes into one. Which kinds are sent, and how often an open question may be repeated, is a policy, `updates-worth-reading`: whoever gets a message has a reason to read it.

## What is not sent

- **No pictures and no videos,** and previews of links are off. They would show an unreleased video to everyone in the channel.
- **No text from comments.** What an outsider wrote does not travel on under our name, and names of people are left out unless a project wants them.
- **Nothing that calls everybody,** such as `@everyone`. The driver makes every text harmless before it is sent.

**Messages are full:** they say enough to be understood without opening anything, as in the examples above, and link to the review for the details. The owner decided this on 2026-12-29. People in the channel may not all be invited to the review, so `init` says that everyone there can read what was decided. A project that does not want that can choose `short`, which says only that there is something new and where.

## Who sends

- The agent writes the messages, from what stands in the record and in the rounds.
- `videocontrol-project tell` sends one. With `--show` it only shows what would be sent.
- **The director says once, for each project and each channel, which kinds may be sent without asking.** Until then the agent shows each one first. A message cannot always be taken back. Another channel is another audience, so there the question is asked again.
- **Each update has a name that follows from what it is about,** such as a round or an entry of the record. The project notes it before sending and again after. What has gone out is not sent again.
- **Sometimes nobody can know whether a message arrived,** for example when the connection breaks at the wrong moment. Then the command says so and does not try again by itself. A person looks at the channel and decides. We do not promise that nothing ever arrives twice.
- If the platform says "too many", the command waits as long as it is told to, once.
- A round is announced only after it is open and its tests have passed.
- If sending fails, the command says so. The round is online all the same.

## Drivers

```ts
interface Messenger {
  readonly name: string
  /** Checks the settings. Sends nothing. */
  check(): Promise<readonly string[]>
  send(update: Update): Promise<void>
}

interface Update {
  readonly kind: 'review' | 'decided' | 'progress' | 'open'
  readonly title: string
  readonly lines: readonly string[]
  readonly link?: string
}
```

There is no function that receives. `slack` and `discord` come with the package, and people can write others. An `Update` is plain text. Each driver has to escape it for its platform, and one set of tests with nasty texts runs on all of them.

The secret address is kept outside the project, in the environment of the director's computer. `check` refuses to go on if it finds one in a file of the project.

## Tests

- **Unit tests:** what an update says, the short form, escaping, putting several into one, nothing twice.
- **Local tests:** a made-up server that takes the messages, one that says "too many", and one that takes a message and then breaks the connection.
- **Once by hand:** a real channel on each platform, seen on a phone.

## Steps

It comes after [policies](2026-12-29-policies-design.md), whose record it reads, and after the first working review website, which it links to.

1. Updates, the command, and `slack`.
2. `discord`, which shows whether the interface fits a second platform.
