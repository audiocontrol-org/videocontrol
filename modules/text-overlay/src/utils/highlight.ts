import {
  bundledLanguages,
  bundledThemes,
  codeToHtml,
  isSpecialLang,
  isSpecialTheme,
} from "shiki";

/** Say which of the names Shiki does not know. Empty if it knows both. */
export function describeUnknownNames(lang: string, theme: string): string[] {
  const problems: string[] = [];
  if (!isSpecialLang(lang) && !Object.hasOwn(bundledLanguages, lang)) {
    problems.push(`Shiki has no language "${lang}"`);
  }
  if (!isSpecialTheme(theme) && !Object.hasOwn(bundledThemes, theme)) {
    problems.push(`Shiki has no theme "${theme}"`);
  }
  return problems;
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
  const problems = describeUnknownNames(lang, theme);
  if (problems.length > 0) {
    throw new Error(problems.join("; "));
  }
  return codeToHtml(code, { lang, theme });
}
