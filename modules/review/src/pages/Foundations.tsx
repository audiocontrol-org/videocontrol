import { Fragment, useState } from 'react'
import { timeOf } from '@/pages/times'
import { fileUrl, Row, StateName } from '@/pages/parts'
import { actText, blocksOf, dayText, FATES } from '@/pages/words'
import type { Fate, Review } from '@/view'

const LOOP =
  'M118 9C78 1 20 9 10 40C3 72 56 87 102 82C146 77 157 49 143 25C131 7 92 3 52 13'

/** A wax pencil's mark around what was chosen. */
const Ring = (): JSX.Element => (
  <svg aria-hidden="true" viewBox="0 0 160 90" preserveAspectRatio="none">
    <path
      d={LOOP}
      fill="none"
      stroke="#1b1d20"
      strokeWidth="2.6"
      opacity=".55"
    />
    <path d={LOOP} fill="none" stroke="#ffd22e" strokeWidth="1.7" />
  </svg>
)

/** Text in which "**" marks what is important. */
const Marked = ({ text }: { text: string }): JSX.Element => (
  <>
    {text
      .split('**')
      .map((part, index) =>
        index % 2 === 1 ? (
          <b key={index}>{part}</b>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        )
      )}
  </>
)

const Document = ({ text }: { text: string }): JSX.Element => (
  <div className="stack">
    {blocksOf(text).map((block, index) => {
      if (block.kind === 'list')
        return (
          <ul key={index} className="bullets text">
            {block.items.map((item) => (
              <li key={item}>
                <Marked text={item} />
              </li>
            ))}
          </ul>
        )
      return block.kind === 'heading' ? (
        <h4 key={index}>{block.text}</h4>
      ) : (
        <p key={index} className="text">
          <Marked text={block.text} />
        </p>
      )
    })}
  </div>
)

const FILTERS = ['chosen', 'not chosen', 'open'] as const

function Designs({ questions }: Pick<Review, 'questions'>): JSX.Element {
  const [only, setOnly] = useState<Fate>()
  const shown = questions
    .map((question) => ({
      ...question,
      designs: question.designs.filter(
        ({ fate }) => only === undefined || fate === only
      ),
    }))
    .filter(({ designs }) => designs.length > 0)
  return (
    <>
      <div role="group" aria-label="Which designs to show" className="controls">
        {[undefined, ...FILTERS].map((fate) => (
          <button
            key={fate ?? 'all'}
            type="button"
            className="solid"
            aria-pressed={only === fate}
            onClick={() => setOnly(fate)}
          >
            {fate === undefined ? 'All' : FATES[fate]}
          </button>
        ))}
      </div>
      {shown.map(({ about, why, designs }) => (
        <article key={about} className="stack">
          <h3>{about}</h3>
          <p className="text">{why}</p>
          <div className="pictures">
            {designs.map(({ name, alt, fate, picture }) => (
              <figure key={name} className="stack close">
                <div className={fate === 'chosen' ? 'chosen' : ''}>
                  <img src={fileUrl(picture)} alt={alt} />
                  {fate === 'chosen' && <Ring />}
                </div>
                <figcaption>
                  <b>{name}</b>
                  <br />
                  {FATES[fate]}
                </figcaption>
              </figure>
            ))}
          </div>
        </article>
      ))}
    </>
  )
}

/** What the video is built on, sorted by what it is about and not by time. */
export function Foundations({ review }: { review: Review }): JSX.Element {
  const { agreed, acts, documents, assets, questions } = review
  return (
    <>
      <div className="stack">
        <h1>Foundations</h1>
        <p className="lead">
          What this video is built on, and every design we looked at on the way,
          chosen or not.
        </p>
      </div>
      <section id="locked" className="stop part">
        <h2>What is locked</h2>
        {agreed.length === 0 && <p>Nothing is locked yet.</p>}
        {agreed.map(({ entry, holds, words, at }) => (
          <div key={entry} className="stack">
            <ul className="holds">
              {holds.map((one) => (
                <li key={one}>{one}</li>
              ))}
            </ul>
            <p className="small">
              The director, {dayText(at)}: “{words}”
            </p>
          </div>
        ))}
      </section>
      <section id="scenes" className="stop part">
        <h2>Acts and scenes</h2>
        {acts.length === 0 && <p>They are not agreed yet.</p>}
        {acts.map((act, index) => (
          <div key={index} className="stack">
            {act.name !== null && <h3>{actText(act.name, index)}</h3>}
            <div>
              {act.scenes.map((scene) => (
                <Row
                  key={scene.name}
                  name={
                    <>
                      <b>{scene.name}</b>
                      <span className="time">{timeOf(scene)}</span>
                    </>
                  }
                >
                  <div className="wrap">
                    <p style={{ flex: '3 1 260px' }}>{scene.what}</p>
                    <div style={{ flex: '1 1 120px' }}>
                      <StateName state={scene.state} />
                    </div>
                  </div>
                </Row>
              ))}
            </div>
          </div>
        ))}
      </section>
      <section id="documents" className="stop part">
        <h2>Documents</h2>
        {documents.length === 0 && <p>None are listed yet.</p>}
        <div>
          {documents.map(({ name, note, text }, index) => (
            <details key={name} open={index === 0}>
              <summary>
                {name}
                {note !== undefined && <span className="small">{note}</span>}
              </summary>
              <Document text={text} />
            </details>
          ))}
        </div>
      </section>
      <section id="assets" className="stop part">
        <h2>Assets</h2>
        <p>
          {assets.length === 0
            ? 'None are listed yet.'
            : 'The pieces that the video is made from, as they are now.'}
        </p>
        <div className="pictures">
          {assets.map(({ name, what, alt, picture }) => (
            <figure key={name} className="stack close">
              <img src={fileUrl(picture)} alt={alt} />
              <figcaption>
                <b>{name}</b>
                <br />
                {what}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
      <section id="designs" className="stop part">
        <h2>Every design we looked at</h2>
        {questions.length === 0 ? (
          <p>None are listed yet.</p>
        ) : (
          <>
            <p>
              Sorted by what it is about. A yellow ring marks what was chosen.
            </p>
            <Designs questions={questions} />
          </>
        )}
      </section>
    </>
  )
}
