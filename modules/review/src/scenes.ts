/** The scenes and shots of all acts. */
interface InActs<OneScene> {
  acts: readonly { scenes: readonly OneScene[] }[]
}

export const scenesOf = <OneScene>({
  acts,
}: InActs<OneScene>): readonly OneScene[] =>
  acts.flatMap(({ scenes }) => scenes)

export const shotsOf = <OneShot>(
  review: InActs<{ shots: readonly OneShot[] }>
): readonly OneShot[] => scenesOf(review).flatMap(({ shots }) => shots)
