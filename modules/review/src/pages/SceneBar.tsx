import { clock } from '@/film/clock'
import { shareAt } from '@/pages/times'
import { scenesOf } from '@/scenes'
import { actText, STATES } from '@/pages/words'
import type { Act, Review, Scene } from '@/view'

const lengthOf = ({ scenes }: Act): number =>
  scenes.reduce((sum, { from, to }) => sum + to - from, 0)

/** All scenes at their length, each in the look of its state. */
export function SceneBar({
  review,
  chosen,
  time,
  choose,
}: {
  review: Review
  chosen: Scene | undefined
  time: number
  choose(scene: Scene): void
}): JSX.Element {
  const { acts } = review
  const named = acts.some(({ name }) => name !== null)
  return (
    <div className={`acts ${named ? 'acts-named' : ''}`}>
      {acts.map((act, index) => (
        <div
          key={index}
          role="group"
          aria-label={actText(act.name, index) || 'Scenes'}
          className="act"
          style={{ flex: `${lengthOf(act)} 1 0` }}
        >
          {named && <div className="act-name">{actText(act.name, index)}</div>}
          <div className="scenes">
            {act.scenes.map((scene) => (
              <button
                key={scene.name}
                type="button"
                className={`scene is-${scene.state}`}
                style={{ flex: `${scene.to - scene.from} 1 0` }}
                aria-label={`${scene.name}, ${clock(scene.from)}: ${STATES[scene.state].label}`}
                aria-pressed={scene === chosen}
                onClick={() => choose(scene)}
              >
                {scene.name}
                <br />
                {clock(scene.from)}
              </button>
            ))}
          </div>
        </div>
      ))}
      <div
        aria-hidden="true"
        className="playhead"
        style={{ left: `${shareAt(scenesOf(review), time) * 100}%` }}
      />
    </div>
  )
}
