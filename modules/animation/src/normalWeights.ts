/**
 * The normal curve at whole steps from -reach to reach, to smooth with. Sigma
 * is its width in steps. Divide a weighted sum by the total.
 */
export function normalWeights(
  reach: number,
  sigma: number
): { weights: number[]; total: number } {
  const weights = Array.from({ length: 2 * reach + 1 }, (_value, i) =>
    Math.exp((-0.5 * (i - reach) ** 2) / sigma ** 2)
  )
  const total = weights.reduce((sum, weight) => sum + weight)
  return { weights, total }
}
