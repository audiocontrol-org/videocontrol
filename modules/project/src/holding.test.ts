import { describe, expect, it } from 'vitest'
import { recordOf, type Body } from '@/entries.fakes'
import { holding } from '@/holding'
import { policyOf } from '@/policy.fakes'

const rests = policyOf({ name: 'oars-rest' })
const folds = policyOf({ name: 'one-fold' })
const project = {
  record: recordOf([], 'project'),
  policies: [rests, folds],
}
const video = (policies = [rests], ...bodies: Body[]) => ({
  record: recordOf(bodies),
  policies,
})
const leaveOut = (policy: string): Body => ({
  type: 'change',
  agreement: policy,
  in: 'video',
  before: null,
  after: null,
})
const names = (...of: Parameters<typeof holding>) =>
  holding(...of).map(({ name }) => name)

describe('holding', () => {
  it('works for a video without a project', () => {
    expect(names(video(), undefined)).toEqual(['oars-rest'])
  })

  it('takes those of the project, and of two with one name that of the video', () => {
    const own = { ...rests, intent: 'They rest, but the boat drifts.' }
    expect(holding(video([own]), project)).toEqual([own, folds])
  })

  it('leaves out for one video what still holds in another', () => {
    const one = video([], leaveOut('oars-rest'))
    expect(names(one, project)).toEqual(['one-fold'])
    expect(names(video([]), project)).toEqual(['oars-rest', 'one-fold'])
  })

  it('takes it back when the video has it again', () => {
    const again: Body = {
      ...{ type: 'change', agreement: 'oars-rest', in: 'video' },
      ...{ before: null, after: 'text' },
    }
    const back = video([rests], leaveOut('oars-rest'), again)
    expect(names(back, project)).toEqual(['oars-rest', 'one-fold'])
  })
})
