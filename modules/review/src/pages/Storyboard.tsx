import { clock, scenesOf, timeOf } from '@/pages/times'
import { fileUrl, Row, StateName } from '@/pages/parts'
import { actText, sceneId, shotId } from '@/pages/words'
import type { Review, Scene, Shot } from '@/view'

interface Doing {
  /** A shot that somebody was led to. */
  found: Shot | undefined
  watch(shot: Shot): void
}

const ShotPicture = ({
  shot,
  found,
  watch,
}: Doing & { shot: Shot }): JSX.Element => (
  <div
    id={shotId(shot.picture)}
    tabIndex={-1}
    className={`stop stack close shot ${shot === found ? 'found' : ''}`}
  >
    <img src={fileUrl(shot.picture)} alt={shot.alt} loading="lazy" />
    <div>
      <b className="time">{clock(shot.from)}</b>&ensp;{shot.what}
      {shot.words !== undefined && <div className="small">“{shot.words}”</div>}
    </div>
    <button
      type="button"
      className="jump"
      aria-label={`Watch in video from ${clock(shot.from)}`}
      onClick={() => watch(shot)}
    >
      Watch in video
    </button>
  </div>
)

const SceneRow = ({
  scene,
  index,
  ...doing
}: Doing & { scene: Scene; index: number }): JSX.Element => (
  <div id={sceneId(index)} className="stop" tabIndex={-1}>
    <Row
      name={
        <>
          <h4>{scene.name}</h4>
          <span className="time">{timeOf(scene)}</span>
          <StateName state={scene.state} />
          {scene.finding !== undefined && (
            <span className="small">{scene.finding}</span>
          )}
        </>
      }
    >
      <p>{scene.what}</p>
      {scene.shots.length > 0 && (
        <div className="pictures">
          {scene.shots.map((shot) => (
            <ShotPicture key={shot.picture} shot={shot} {...doing} />
          ))}
        </div>
      )}
    </Row>
  </div>
)

export function Storyboard({
  review,
  ...doing
}: Doing & { review: Review }): JSX.Element {
  const scenes = scenesOf(review)
  return (
    <section id="storyboard" className="stop part">
      <h2>Storyboard</h2>
      {scenes.length === 0 ? (
        <p>The scenes of the video are not agreed yet.</p>
      ) : (
        <p className="text">
          Scene by scene. Every picture comes from the video.
        </p>
      )}
      {review.acts.map((act, index) => (
        <div key={index} className="stack">
          {act.name !== null && <h3>{actText(act.name, index)}</h3>}
          <div>
            {act.scenes.map((scene) => (
              <SceneRow
                key={scene.name}
                scene={scene}
                index={scenes.indexOf(scene)}
                {...doing}
              />
            ))}
          </div>
        </div>
      ))}
    </section>
  )
}
