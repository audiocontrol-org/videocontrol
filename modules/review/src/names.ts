/** Names for files and addresses, made from what a person wrote. */

/** Small letters and digits, with "-" between words. Can be empty. */
export const plainName = (written: string): string =>
  written
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** The name, with a number at the end if it is taken. */
export function freeName(
  name: string,
  isTaken: (name: string) => boolean,
  longest = Infinity
): string {
  for (let count = 1; ; count += 1) {
    const end = count === 1 ? '' : `-${count}`
    const free = `${name.slice(0, longest - end.length)}${end}`
    if (!isTaken(free)) return free
  }
}
