/**
 * A tiny font that has the same empty glyph for every character there is. Behind
 * another font, it shows which characters that one lacks.
 */

const UNITS = 1000
const LAST_CHARACTER = 0x10ffff

type Field = readonly [bytes: 1 | 2 | 4, value: number]

const u8 = (value: number): Field => [1, value]
const u16 = (value: number): Field => [2, value]
const u32 = (value: number): Field => [4, value]
const zeros = (count: number): Field[] =>
  Array.from({ length: count }, () => u16(0))

function pack(fields: readonly Field[]): Uint8Array {
  const bytes = fields.flatMap(([size, value]) =>
    Array.from(
      { length: size },
      (_v, i) => (value >>> (8 * (size - 1 - i))) & 255
    )
  )
  return Uint8Array.from(bytes)
}

const text = (value: string): Field[] =>
  Array.from(value, (letter) => u8(letter.charCodeAt(0)))

/** Glyph 0 stands for missing characters, and glyph 1 for all others. */
const GLYPHS = 2

function tablesFor(advance: number): Record<string, Field[]> {
  const name = 'Probe'
  const wide = Array.from(name).flatMap((c) => [u8(0), ...text(c)])
  const names = [1, 2, 3, 4, 6]
  return {
    // Glyph 1 is a letter, also where it stands for a mark. A mark would get no
    // width, and nobody could see that it is used
    GDEF: [
      ...[u16(1), u16(0), u16(12), u16(0), u16(0), u16(0)],
      ...[u16(2), u16(1), u16(1), u16(1), u16(1)],
    ],
    'OS/2': [
      ...[u16(4), u16(advance), u16(400), u16(5)],
      ...zeros(11), // embedding rights, places of small letters, strikeout, class
      ...zeros(5), // panose
      ...zeros(8), // unicode ranges
      ...text('NONE'),
      ...[u16(0x40), u16(0), u16(0xffff)],
      ...[u16(800), u16(0x10000 - 200), u16(0), u16(800), u16(200)],
      ...zeros(4), // code pages
      ...[u16(0), u16(0), u16(0), u16(32), u16(0)],
    ],
    // One range over all characters, which all have glyph 1 (format 13)
    cmap: [
      ...[u16(0), u16(1), u16(3), u16(10), u32(12)],
      ...[u16(13), u16(0), u32(28), u32(0), u32(1)],
      ...[u32(0), u32(LAST_CHARACTER), u32(1)],
    ],
    glyf: [u16(0)],
    head: [
      ...[u32(0x10000), u32(0), u32(0), u32(0x5f0f3cf5), u16(0), u16(UNITS)],
      ...zeros(8), // dates
      ...zeros(4), // bounds
      ...[u16(0), u16(8), u16(2), u16(0), u16(0)],
    ],
    hhea: [
      ...[u32(0x10000), u16(800), u16(0x10000 - 200), u16(0), u16(advance)],
      ...zeros(3),
      ...zeros(8),
      u16(GLYPHS),
    ],
    hmtx: [u16(advance), u16(0), u16(advance), u16(0)],
    loca: zeros(GLYPHS + 1),
    maxp: [u32(0x10000), u16(GLYPHS), ...zeros(13)],
    name: [
      ...[u16(0), u16(names.length), u16(6 + 12 * names.length)],
      ...names.flatMap((id) => [
        ...[u16(3), u16(1), u16(0x409), u16(id), u16(wide.length), u16(0)],
      ]),
      ...wide,
    ],
    post: [u32(0x30000), ...zeros(14)],
  }
}

/** The bytes of the font as a TrueType file. Advance is in letter sizes. */
export function probeFont(advance: number): ArrayBuffer {
  const tables = Object.entries(tablesFor(advance * UNITS)).map(
    ([tag, fields]) => ({ tag, bytes: pack(fields) })
  )
  const count = tables.length
  const power = Math.floor(Math.log2(count))
  const range = 16 * 2 ** power
  const header = [
    u32(0x10000),
    u16(count),
    u16(range),
    u16(power),
    u16(16 * count - range),
  ]

  let end = 12 + 16 * count
  const places = tables.map(({ bytes }) => {
    const place = end
    end += Math.ceil(bytes.length / 4) * 4
    return place
  })
  const directory = tables.flatMap(({ tag, bytes }, i) => [
    ...text(tag),
    // Browsers do not look at the checksum
    ...[u32(0), u32(places[i]), u32(bytes.length)],
  ])
  const file = new Uint8Array(end)
  file.set(pack([...header, ...directory]))
  tables.forEach(({ bytes }, i) => file.set(bytes, places[i]))
  return file.buffer
}
