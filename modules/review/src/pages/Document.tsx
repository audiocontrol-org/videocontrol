import { Fragment } from 'react'
import { blocksOf } from '@/pages/words'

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

/** A text in Markdown, below its `name`. */
export const Document = ({
  text,
  name,
  heading: Heading = 'h4',
}: {
  text: string
  name: string
  heading?: 'h2' | 'h4'
}): JSX.Element => (
  <div className="stack">
    {blocksOf(text, name).map((block, index) => {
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
      if (block.kind === 'table')
        return (
          <div key={index} className="table">
            <table>
              <thead>
                <tr>
                  {block.head.map((cell, column) => (
                    <th key={column}>
                      <Marked text={cell} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, line) => (
                  <tr key={line}>
                    {row.map((cell, column) => (
                      <td key={column}>
                        <Marked text={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      return block.kind === 'heading' ? (
        <Heading key={index}>{block.text}</Heading>
      ) : (
        <p key={index} className="text">
          <Marked text={block.text} />
        </p>
      )
    })}
  </div>
)

/** The story has a page of its own, because all that is made starts from it. */
const STORY = 'The story'
export const Story = ({ text }: { text: string | undefined }): JSX.Element => (
  <div className="stack">
    <h1>{STORY}</h1>
    {text === undefined ? (
      <p>Nobody has written it yet.</p>
    ) : (
      <Document text={text} name={STORY} heading="h2" />
    )}
  </div>
)
