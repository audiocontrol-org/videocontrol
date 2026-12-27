/** Class of the element around the composition, which the rules below use. */
export const COMPOSITION_CLASS = "text-overlay-composition";

/**
 * Keeps the styles of the page out of the composition, so that it looks the
 * same in the editor, which uses Tailwind, as in a render, which has no styles
 * of its own. Nothing is inherited from the page, and every HTML element
 * starts from the browser's own styles: line height, box sizing, margins,
 * fonts and the rest. The templates' inline styles still win.
 *
 * Browsers disagree on which font "monospace" is, so highlighted code uses the
 * font of its panel, which the template names.
 *
 * SVG content is left out, because `revert` also removes its attributes such
 * as `stroke`. A hidden composition must stay hidden, so it keeps inheriting
 * `visibility`.
 */
export const ISOLATION_CSS = `
.${COMPOSITION_CLASS} { all: initial; visibility: inherit; }
.${COMPOSITION_CLASS} :not(svg, svg *) { all: revert; }
.${COMPOSITION_CLASS} :is(pre, code) { font-family: inherit; }
`;
