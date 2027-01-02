import { beforeEach, describe, expect, it } from 'vitest'
import { comment, KEY, MIKA, OARS, ROBIN, SAM, STORM } from '@/comments.fakes'
import { createGate, type ReviewPlace } from '@/gate'
import type { Account, Comment, Item, Review } from '@/view'
import { EMPTY } from '@/view.fakes'

const item = (id: string, options: string[] = []): Item => ({
  ...{ id, name: id, scenes: [], says: '', asks: undefined, answers: [] },
  ...{ shot: undefined, now: undefined, before: undefined },
  options: options.map((name) => ({ name, picture: '', alt: '' })),
  ...{ element: undefined, decision: undefined },
})
const REVIEW: Review = {
  ...EMPTY,
  video: { from: 0, to: 30, version: 'version-3' },
  acts: [
    {
      name: null,
      scenes: [
        {
          ...{ name: 'Intro', from: 0, to: 30, what: '', state: 'review' },
          finding: undefined,
          shots: [
            {
              ...{ name: 'dawn', from: 0, to: 30, still: 1, what: '', alt: '' },
              ...{ words: undefined, picture: 'still-1.jpg' },
            },
          ],
        },
      ],
    },
  ],
  rounds: [
    {
      ...{ number: 1, title: '', at: '', says: '' },
      items: [item('oars'), item('storm', ['Torn', 'Folded'])],
    },
  ],
}

let kept: Comment[]
beforeEach(() => {
  kept = [comment(1, MIKA, OARS, { text: 'Like a machine' })]
})
const place: ReviewPlace = {
  review: async () => REVIEW,
  comments: async () => kept,
  pressed: async () => [],
  takes: {
    add: async (one) => {
      kept = [...kept, { id: kept.length + 1, ...one }]
      return 'kept'
    },
    record: async () => true,
  },
  file: async () => undefined,
  page: async () => undefined,
}
const ORIGIN = 'http://review.test'
const gateFor = (who: Account | undefined) =>
  createGate({ login: { whoIs: async () => who }, place })

const send = (
  body: unknown,
  { who = SAM, origin = ORIGIN }: { who?: Account; origin?: string } = {}
) =>
  gateFor(who)(
    new Request(`${ORIGIN}/comments`, {
      method: 'POST',
      headers: origin === '' ? {} : { origin },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    ''
  )
const like = {
  ...{ about: OARS, kind: 'like', option: null, text: '' },
  ...{ version: 'version-3', edition: null, key: KEY },
}

describe('the gate and comments', () => {
  it('keeps what was sent, and adds who, when and which version', async () => {
    const before = new Date().toISOString()
    expect((await send({ ...like, text: 'It rows' })).status).toBe(200)
    expect(kept[1]).toMatchObject({
      ...{ about: OARS, kind: 'like', text: 'It rows', key: KEY },
      version: 'version-3',
      by: { id: 'sam', name: 'Sam', isDirector: false },
    })
    expect(kept[1].at >= before).toBe(true)
  })

  it('shows what others wrote only with the answer to it', async () => {
    const response = await gateFor(SAM)(
      new Request(`${ORIGIN}/review.json`),
      ''
    )
    const shown = await response.text()
    expect(shown).not.toContain('Like a machine')
    expect(JSON.parse(shown)).toMatchObject({
      ...{ me: SAM, comments: [], hidden: [{ about: OARS, names: ['Mika'] }] },
    })
    expect(await (await send(like)).json()).toMatchObject({
      comments: [{ text: 'Like a machine' }, { by: { id: 'sam' } }],
      hidden: [],
    })
  })

  it('takes a choice that is offered', async () => {
    const choice = { ...like, about: STORM, kind: 'choice', option: 'Torn' }
    expect((await send(choice)).status).toBe(200)
    const neither = { ...like, about: STORM, kind: 'neither' }
    expect((await send(neither)).status).toBe(200)
    for (const about of [
      { type: 'shot', shot: 'dawn' },
      { type: 'scene', scene: 'Intro' },
      { type: 'video' },
    ])
      expect((await send({ ...like, about })).status).toBe(200)
    expect(kept).toHaveLength(6)
  })

  it('takes a time that the video shows', async () => {
    const at = (moment: number) =>
      send({
        ...{ ...like, about: { type: 'video' }, kind: 'text', text: 'Late' },
        moment,
      })
    expect((await at(31)).status).toBe(409)
    expect((await at(30)).status).toBe(200)
    expect(kept.at(-1)).toMatchObject({ text: 'Late', moment: 30 })
  })

  it('takes the second in which the video begins', async () => {
    const begun = { ...REVIEW, video: { from: 12.4, to: 30, version: 'v' } }
    const answer = await createGate({
      login: { whoIs: async () => SAM },
      place: { ...place, review: async () => begun },
    })(
      new Request(`${ORIGIN}/comments`, {
        ...{ method: 'POST', headers: { origin: ORIGIN } },
        body: JSON.stringify({
          ...{ ...like, about: { type: 'video' }, kind: 'text', text: 'Now' },
          ...{ version: 'v', moment: 12 },
        }),
      }),
      ''
    )
    expect(answer.status).toBe(200)
  })

  it('keeps nothing else', async () => {
    const refused = async (
      status: number,
      body: unknown,
      how: Parameters<typeof send>[1] = {}
    ) => {
      expect((await send(body, how)).status).toBe(status)
      expect(kept).toHaveLength(1)
    }
    await refused(403, like, { origin: 'http://elsewhere.test' })
    await refused(403, like, { origin: '' })
    await refused(403, like, { who: { ...ROBIN, mayWrite: false } })
    await refused(400, 'no JSON')
    await refused(400, { ...like, by: ROBIN })
    await refused(400, { ...like, key: '../now' })
    for (const change of [
      { about: { type: 'item', round: 2, item: 'oars' } },
      { about: { type: 'item', round: 1, item: 'sail' } },
      { about: { type: 'shot', shot: 'dusk' } },
      { about: { type: 'scene', scene: 'Bridge' } },
      { about: STORM, kind: 'choice', option: 'Flat' },
      { kind: 'neither' },
      { version: 'version-2' },
      { version: null },
      { edition: 'another' },
      { about: { type: 'video' }, kind: 'neither' },
      { about: { type: 'shot', shot: 'dawn' }, kind: 'neither' },
      { about: { type: 'scene', scene: 'Intro' }, kind: 'neither' },
    ])
      await refused(409, { ...like, ...change })
    const unknown = await gateFor(undefined)(
      new Request(`${ORIGIN}/comments`, { method: 'POST' }),
      ''
    )
    expect(unknown.status).toBe(401)
  })
})
