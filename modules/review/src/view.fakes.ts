/** A review without anything in it, for tests. */
import type { Review } from '@/view'

export const EMPTY: Review = {
  ...{ title: 'Paper Boat', stage: 'Making', length: 30, video: undefined },
  ...{ acts: [], map: [], openings: [], agreed: [], documents: [] },
  ...{ assets: [], questions: [], rounds: [], lockable: [], entry: 0 },
  ...{ edition: null, scrapbook: [], keptBack: 0 },
}
