/** What a scene will look like, until the video shows it. */
import { aboutItem } from '@/pages/places'
import { Respond } from '@/pages/Respond'
import { talkAbout, useTalking } from '@/pages/talking'
import { SeenThing } from '@/pages/Thing'
import { isAnswer } from '@/thumbs'
import type { Still } from '@/talk'

function StillPicture({ still }: { still: Still }): JSX.Element {
  const talking = useTalking()
  const { item, round } = still
  const about = aboutItem(round, item)
  return (
    <div className="stack close">
      {item.now && (
        <SeenThing
          seen={item.now}
          isChosen={talkAbout(talking, about).comments.some(isAnswer)}
        />
      )}
      <b>{item.name}</b>
      <p>{item.says}</p>
      {item.asks !== undefined && (
        <p>
          <b>{item.asks}</b>
        </p>
      )}
      <Respond about={about} title={item.name} />
    </div>
  )
}

export const Stills = ({
  stills,
}: {
  stills: readonly Still[]
}): JSX.Element => (
  <div className="pictures">
    {stills.map((still) => (
      <StillPicture
        key={`${still.round.number} ${still.item.id}`}
        still={still}
      />
    ))}
  </div>
)
