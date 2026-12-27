import {
  bundledLanguages,
  bundledThemes,
  codeToHtml,
  isSpecialLang,
  isSpecialTheme,
} from "shiki";

/**
 * Highlight code as HTML. Shiki keeps every name it has been asked for and
 * loads them all again on each call, so one unknown name would break all
 * highlighting after it. Unknown names are refused before Shiki sees them.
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
