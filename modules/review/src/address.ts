/** The address of a file of the review. Without an edition, on this computer. */
export const addressOf = (edition: string | null, id: string): string =>
  `/file/${edition === null ? '' : `${edition}/`}${encodeURIComponent(id)}`
