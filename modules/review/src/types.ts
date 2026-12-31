/** The kinds of files that the pages can show, by the endings of their names. */

export const PICTURE_TYPES: Readonly<Record<string, string>> = {
  ...{ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' },
  ...{ webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml' },
  avif: 'image/avif',
}

export const FILM_TYPES: Readonly<Record<string, string>> = {
  ...{ mp4: 'video/mp4', webm: 'video/webm' },
}

export const SOUND_TYPES: Readonly<Record<string, string>> = {
  ...{ mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav' },
}

/** What the files of a review can be. */
export const FILE_TYPES: Readonly<Record<string, string>> = {
  ...{ ...PICTURE_TYPES, ...FILM_TYPES, ...SOUND_TYPES },
}

/** What the pages themselves consist of. */
export const PAGE_TYPES: Readonly<Record<string, string>> = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  svg: 'image/svg+xml',
  woff2: 'font/woff2',
}

export const endingOf = (name: string): string =>
  name.slice(name.lastIndexOf('.') + 1).toLowerCase()

/** Such as ".mp4, .webm". */
export const endingsOf = (types: Readonly<Record<string, string>>): string =>
  Object.keys(types)
    .map((one) => `.${one}`)
    .join(', ')
