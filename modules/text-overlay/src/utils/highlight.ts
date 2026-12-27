import {
  bundledLanguages,
  bundledThemes,
  codeToHtml,
  isSpecialLang,
  isSpecialTheme,
} from "shiki";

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
  if (!isSpecialLang(lang) && !Object.hasOwn(bundledLanguages, lang)) {
    throw new Error(`Shiki has no language "${lang}"`);
  }
  if (!isSpecialTheme(theme) && !Object.hasOwn(bundledThemes, theme)) {
    throw new Error(`Shiki has no theme "${theme}"`);
  }
  return codeToHtml(code, { lang, theme });
}
