import {
  POSITION_FORMATS,
  type Overlay,
  type OverlayOf,
  type OverlayType,
  type Position,
  type Theme,
  type TransitionType,
} from "@/parser/schema";

// What each template does with a project's settings. The templates, the parser
// and `pnpm cli templates` all read it, so it holds no React or Remotion code.

/** A color to take from the project's theme. */
export interface ThemeColor {
  theme: keyof Theme;
}

interface TransitionPair {
  in: TransitionType;
  out: TransitionType;
}

interface TemplateInfo<T extends OverlayType> {
  description: string;
  /** What the template uses for settings that the project leaves out */
  defaults: {
    fontSize: number;
    transition: TransitionPair;
    position?: Position;
    backgroundColor?: string | ThemeColor;
  };
  /**
   * The settings of this template and what they do. One that a project may
   * have but the template ignores is left out.
   */
  properties: Partial<Record<keyof OverlayOf<T>, string>>;
}

const FADE = { in: "fade", out: "fade" } satisfies TransitionPair;
const FONT_SIZE = "Font size in pixels";
const BACKGROUND = "Background color";

export const TEXT_COLOR = { theme: "text" } satisfies ThemeColor;

export const TEMPLATES = {
  title: {
    description: "Centered title text with optional subtitle",
    defaults: { fontSize: 120, transition: FADE },
    properties: {
      title: "Main title text",
      subtitle: "Text below the title",
      fontSize: FONT_SIZE,
    },
  },
  "lower-third": {
    description: "Name/title bar, by default at the bottom of the screen",
    defaults: {
      fontSize: 32,
      transition: { in: "slide-up", out: "slide-down" },
      position: "bottom-left",
      backgroundColor: { theme: "secondary" },
    },
    properties: {
      title: "Primary name or title, or a heading above the sections",
      subtitle: "Secondary text (role, description); not shown with sections",
      sections: "Lines that appear one after another",
      position: POSITION_FORMATS,
      fontSize: FONT_SIZE,
      backgroundColor: BACKGROUND,
    },
  },
  callout: {
    description: "Positioned label with optional arrow pointing to target",
    defaults: {
      fontSize: 24,
      transition: FADE,
      position: [100, 100],
      backgroundColor: { theme: "secondary" },
    },
    properties: {
      title: "Label text",
      position: "[x, y] in pixels",
      arrow: "true or false, to show an arrow",
      arrow_target: "[x, y] in pixels, where the arrow ends",
      fontSize: FONT_SIZE,
      backgroundColor: BACKGROUND,
    },
  },
  code: {
    description: "Syntax-highlighted code block",
    defaults: {
      fontSize: 18,
      transition: FADE,
      position: "center",
      backgroundColor: "rgba(30, 30, 30, 0.95)",
    },
    properties: {
      title: "Code content",
      syntax: "Language for highlighting",
      theme: "Shiki theme name",
      position: POSITION_FORMATS,
      fontSize: FONT_SIZE,
      backgroundColor: BACKGROUND,
    },
  },
  parameter: {
    description: "Key-value-unit display for showing measurements or settings",
    defaults: {
      fontSize: 36,
      transition: FADE,
      position: "center",
      backgroundColor: { theme: "secondary" },
    },
    properties: {
      label: "Parameter name",
      value: "Parameter value",
      unit: "Unit of measurement (e.g., dB, ms, Hz)",
      title: "Shown instead of the label",
      position: POSITION_FORMATS,
      fontSize: `${FONT_SIZE}, of the value`,
      backgroundColor: BACKGROUND,
    },
  },
} satisfies { [T in OverlayType]: TemplateInfo<T> };

/** The transition of a lower-third with sections, instead of its usual one */
export const SECTIONS_TRANSITION = FADE;

/** The transition of an overlay when its project does not set any. */
export function templateTransition({ type, sections }: Overlay): TransitionPair {
  return type === "lower-third" && sections?.length
    ? SECTIONS_TRANSITION
    : TEMPLATES[type].defaults.transition;
}
