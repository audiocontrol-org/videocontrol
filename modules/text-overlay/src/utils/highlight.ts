import {
  bundledLanguages,
  bundledThemes,
  codeToHtml,
  isSpecialLang,
  isSpecialTheme,
} from "shiki";

/** A setting of a code overlay whose value Shiki does not know. */
export interface UnknownName {
  setting: "syntax" | "theme";
  problem: string;
}

/** Find which of the names Shiki does not know. Empty if it knows both. */
export function findUnknownNames(lang: string, theme: string): UnknownName[] {
  const unknown: UnknownName[] = [];
  if (!isSpecialLang(lang) && !Object.hasOwn(bundledLanguages, lang)) {
    unknown.push({
      setting: "syntax",
      problem: `Shiki has no language "${lang}"`,
    });
  }
  if (!isSpecialTheme(theme) && !Object.hasOwn(bundledThemes, theme)) {
    unknown.push({
      setting: "theme",
      problem: `Shiki has no theme "${theme}"`,
    });
  }
  return unknown;
}

/**
 * Highlight code as HTML. Shiki's shared highlighter keeps the promise made by
 * its first call: if that call asks for an unknown name, every later call fails
 * with the same error. Unknown names are refused before Shiki sees them.
 */
export async function highlight(
  code: string,
  lang: string,
  theme: string
): Promise<string> {
  const unknown = findUnknownNames(lang, theme);
  if (unknown.length > 0) {
    throw new Error(unknown.map(({ problem }) => problem).join("; "));
  }
  return codeToHtml(code, { lang, theme });
}
