import { Lock } from '@/pages/Binding'
import { clock } from '@/film/clock'
import { timeOf } from '@/pages/times'
import { scenesOf } from '@/scenes'
import { ItemLinks, Ringed, Row, StateName, type ItemLink } from '@/pages/parts'
import { Viewable } from '@/pages/Viewable'
import { Respond } from '@/pages/Respond'
import { Stills } from '@/pages/Stills'
import { talkAbout, useTalking } from '@/pages/talking'
import { stillsOf, type Still } from '@/talk'
import { isAnswer } from '@/thumbs'
import { actText, sceneId, shotId } from '@/pages/words'
import type { About, Lockable, Review, Scene, Shot } from '@/view'

interface Doing {
  /** A shot that somebody was led to. */
  found: Shot | undefined
  watch(shot: Shot): void
  /** The items of the newest round. */
  items: readonly ItemLink[]
}

const ShotPicture = ({
  shot,
  found,
  watch,
  items,
}: Doing & { shot: Shot }): JSX.Element => {
  const about: About = { type: 'shot', shot: shot.name }
  const ringed = talkAbout(useTalking(), about).comments.some(isAnswer)
  return (
    <div
      id={shotId(shot.picture)}
      tabIndex={-1}
      className={`stop stack close shot ${shot === found ? 'found' : ''}`}
    >
      <Ringed isChosen={ringed}>
        <Viewable id={shot.picture} alt={shot.alt} loading="lazy" />
      </Ringed>
      <div>
        <b className="time">{clock(shot.from)}</b>&ensp;{shot.what}
        {shot.words !== undefined && (
          <div className="small">“{shot.words}”</div>
        )}
      </div>
      <button
        type="button"
        className="jump"
        aria-label={`Watch in video from ${clock(shot.from)}`}
        onClick={() => watch(shot)}
      >
        Watch in video
      </button>
      <ItemLinks items={items.filter((item) => item.shot === shot.name)} />
      <Respond about={about} title={`Shot at ${clock(shot.from)}`} />
    </div>
  )
}

const SceneRow = ({
  scene,
  index,
  lockable,
  stills,
  ...doing
}: Doing & {
  scene: Scene
  index: number
  lockable: readonly Lockable[]
  stills: readonly Still[]
}): JSX.Element => (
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
      {scene.shots.length > 0 ? (
        <div className="pictures">
          {scene.shots.map((shot) => (
            <ShotPicture key={shot.picture} shot={shot} {...doing} />
          ))}
        </div>
      ) : (
        stills.length > 0 && <Stills stills={stills} />
      )}
      {lockable
        .filter((one) => one.scene === scene.name && !one.isAgain)
        .map((one) => (
          <Lock key={one.title} lockable={one} />
        ))}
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
          Scene by scene, with pictures from the video, or with stills where the
          video does not show a scene yet. A yellow ring means that somebody has
          answered.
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
                lockable={review.lockable}
                stills={stillsOf(review.rounds, scene.name)}
                {...doing}
              />
            ))}
          </div>
        </div>
      ))}
    </section>
  )
}
