import { expect, it, vi } from 'vitest'
import { createErrorReporter } from './errorReporter'

it('reports a repeated error once, and when it is over', () => {
  const report = vi.fn()
  const run = createErrorReporter(report)
  const fail = () => {
    throw new Error('canvas lost')
  }

  run(() => {})
  expect(report).not.toHaveBeenCalled()

  run(fail)
  run(fail)
  expect(report.mock.calls).toEqual([['canvas lost']])

  run(() => {})
  run(() => {})
  expect(report.mock.calls).toEqual([['canvas lost'], [null]])
})
