/** What a canvas takes as its font. It uses the first family with the letter. */
export const canvasFont = (size: number, ...families: string[]): string =>
  `${size}px ${families.map((family) => `"${family}"`).join()}`
