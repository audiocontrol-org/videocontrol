import {
  PIXEL_POSITION_FORMAT,
  POSITION_FORMATS,
  type Overlay,
  type OverlayOf,
  type OverlayType,
  type Theme,
  type TransitionType,
} from "@/parser/schema";

// What each template does with a project's settings. The templates, the parser
// and `pnpm cli templates` all read it, so it holds no React or Remotion code.

/** A color to take from the project's theme. */
export interface ThemeColor {
  theme: keyof Theme;
}

export interface TransitionPair {
  in: TransitionType;
  out: TransitionType;
}

interface TemplateInfo<T extends OverlayType> {
  description: string;
  /**
   * What the template uses for settings that the project leaves out, where the
   * schema cannot say it: it depends on the project's theme and defaults
   */
  defaults: {
    transitionTypes: TransitionPair;
    /** Left out if the template does not use the overlay's color */
    color?: ThemeColor;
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
const COLOR = "Text color";
const BACKGROUND = "Background color";

export const TEXT_COLOR = { theme: "text" } satisfies ThemeColor;

export const TEMPLATES = {
  title: {
    description: "Centered title text with optional subtitle",
    defaults: { transitionTypes: FADE, color: TEXT_COLOR },
    properties: {
      title: "Main title text",
      subtitle: "Text below the title",
      fontSize: FONT_SIZE,
      color: COLOR,
    },
  },
  "lower-third": {
    description: "Name/title bar, by default at the bottom of the screen",
    defaults: {
      transitionTypes: { in: "slide-up", out: "slide-down" },
      color: TEXT_COLOR,
      backgroundColor: { theme: "secondary" },
    },
    properties: {
      title: "Primary name or title, or a heading above the sections",
      subtitle: "Secondary text (role, description); not shown with sections",
      sections: "Lines that appear one after another",
      position: POSITION_FORMATS,
      fontSize: FONT_SIZE,
      color: COLOR,
      backgroundColor: BACKGROUND,
    },
  },
  callout: {
    description: "Positioned label with optional arrow pointing to target",
    defaults: {
      transitionTypes: FADE,
      color: TEXT_COLOR,
      backgroundColor: { theme: "secondary" },
    },
    properties: {
      title: "Label text",
      position: PIXEL_POSITION_FORMAT,
      arrow: "true or false, to show an arrow",
      arrow_target: `${PIXEL_POSITION_FORMAT}, where the arrow ends`,
      fontSize: FONT_SIZE,
      color: COLOR,
      backgroundColor: BACKGROUND,
    },
  },
  code: {
    description: "Syntax-highlighted code block",
    defaults: {
      transitionTypes: FADE,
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
      transitionTypes: FADE,
      color: TEXT_COLOR,
      backgroundColor: { theme: "secondary" },
    },
    properties: {
      label: "Parameter name",
      value: "Parameter value",
      unit: "Unit of measurement (e.g., dB, ms, Hz)",
      title: "Shown instead of the label",
      position: POSITION_FORMATS,
      fontSize: `${FONT_SIZE}, of the value`,
      color: COLOR,
      backgroundColor: BACKGROUND,
    },
  },
} satisfies { [T in OverlayType]: TemplateInfo<T> };

/** The transition of a lower-third with sections, instead of its usual one */
export const SECTIONS_TRANSITION = FADE;

/** Whether an overlay shows sections, instead of a title and subtitle. */
export function showsSections(overlay: {
  type: OverlayType;
  sections?: readonly unknown[];
}): boolean {
  return overlay.type === "lower-third" && Boolean(overlay.sections?.length);
}

/** The transition of an overlay when its project does not set any. */
export function templateTransition(overlay: Overlay): TransitionPair {
  return showsSections(overlay)
    ? SECTIONS_TRANSITION
    : TEMPLATES[overlay.type].defaults.transitionTypes;
}
