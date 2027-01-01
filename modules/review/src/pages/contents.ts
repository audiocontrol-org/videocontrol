/** What the menu lists for each page. */
import { cameIn, heldIn } from '@/pages/Held'
import type { MenuItem } from '@/pages/Menu'
import { openingCount, openingId, openingTitle } from '@/pages/Openings'
import { aboutItem, documentId, groupId, itemId, roundId } from '@/pages/places'
import type { PagePath } from '@/paths'
import { openDecisions, waitingText } from '@/pages/Responses'
import { commentsText, firstTitle } from '@/pages/words'
import { hasWritten, roundsInArchive, roundsOnPage } from '@/talk'
import type { Round, Shown } from '@/view'

export interface PageLink {
  path: PagePath
  label: string
  note?: string
}

/** The pages that somebody can open. */
export function pagesFor(shown: Shown): readonly PageLink[] {
  const waits = shown.me.isDirector ? waitingText(shown) : ''
  return [
    { path: './', label: 'Review' },
    ...(shown.story === undefined
      ? []
      : [{ path: 'story' as const, label: 'The story' }]),
    // Others do not hear of it while there is nothing for them
    ...(shown.me.isDirector || shown.scrapbook.length > 0
      ? [{ path: 'scrapbook' as const, label: 'Scrapbook' }]
      : []),
    { path: 'foundations', label: 'Foundations' },
    { path: 'archive', label: 'Archive' },
    ...(shown.me.isDirector
      ? [
          {
            path: 'responses' as const,
            ...{ label: 'Responses', note: waits || undefined },
          },
        ]
      : []),
  ]
}

const foundationItems = ({ documents }: Shown): MenuItem[] => [
  { id: 'documents', label: 'Documents' },
  ...documents.map(({ name }, index) => ({
    ...{ id: documentId(index), label: name, isInner: true },
  })),
  { id: 'locked', label: 'What is locked' },
  { id: 'scenes', label: 'Acts and scenes' },
  { id: 'assets', label: 'Assets' },
  { id: 'designs', label: 'Every design we looked at' },
]

const labelOf = ({ number }: Round): string => `Round ${number}`

/** A round and its items, and which of them one has answered. */
function roundItems(round: Round, { me, comments }: Shown): MenuItem[] {
  const items = round.items.map((item) => ({
    ...{ id: itemId(round, item), label: item.name, isInner: true },
    note: item.decision?.decided
      ? 'Decided'
      : hasWritten(comments, me, aboutItem(round, item))
        ? 'Answered'
        : undefined,
  }))
  const answered = items.filter(({ note }) => note !== undefined).length
  return [
    {
      ...{ id: roundId(round), label: labelOf(round) },
      note: me.mayWrite ? `${answered} of ${items.length} answered` : undefined,
    },
    ...items,
  ]
}

function reviewItems(shown: Shown): MenuItem[] {
  const [newest, ...earlier] = roundsOnPage(shown.rounds)
  return [
    { id: 'video', label: firstTitle(shown) },
    ...shown.openings.map((opening) => ({
      id: openingId(opening),
      label: openingTitle(opening),
      note: openingCount(opening),
    })),
    ...(newest ? roundItems(newest, shown) : []),
    { id: 'storyboard', label: 'Storyboard' },
    ...earlier.map((round) => ({
      ...{ id: roundId(round), label: labelOf(round), note: 'Earlier' },
    })),
  ]
}

export function itemsOf(page: PagePath, shown: Shown): readonly MenuItem[] {
  switch (page) {
    case './':
      return reviewItems(shown)
    case 'story':
      return []
    case 'scrapbook':
      return shown.scrapbook.map((group) => ({
        ...{ id: groupId(group, shown), label: group.name },
      }))
    case 'foundations':
      return foundationItems(shown)
    case 'archive':
      return roundsInArchive(shown.rounds).map((round) => ({
        ...{ id: roundId(round), label: labelOf(round), note: round.title },
      }))
    case 'responses': {
      const { lockable } = shown
      const held = heldIn(shown).length
      const came = cameIn(shown).length
      return [
        ...openDecisions(shown).map(({ round, item }) => ({
          id: `decide-${itemId(round, item)}`,
          ...{ label: 'Your decision', note: item.name },
        })),
        ...(lockable.length > 0
          ? [{ id: 'lock', label: 'Ready to lock' }]
          : []),
        ...(held > 0
          ? [
              {
                ...{ id: 'held', label: 'Not passed on yet' },
                note: commentsText(held),
              },
            ]
          : []),
        {
          ...{ id: 'came', label: 'What the agent has' },
          note: commentsText(came),
        },
      ]
    }
  }
}
