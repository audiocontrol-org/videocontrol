import { useCurrentFrame, useVideoConfig } from "remotion";
import type { ParsedOverlay, ParsedOverlayOf } from "@/parser/parse";
import type {
  OverlayType,
  Position,
  PositionPreset,
  Theme,
} from "@/parser/schema";
import { TEMPLATES, TEXT_COLOR, type ThemeColor } from "@/templates/template-info";
import {
  combineMotions,
  getEntryMotion,
  getExitMotion,
  getTypedText,
  type Motion,
} from "@/transitions";

/** What every template is given. */
export interface TemplateProps<T extends OverlayType> {
  overlay: ParsedOverlayOf<T>;
  theme: Theme;
}

/** How an overlay looks on the current frame, because of its transition. */
interface OverlayState {
  visible: boolean;
  motion: Motion;
  /** As much of the overlay's title as there is on this frame */
  title: string;
}

/** Work out an overlay's transition on the current frame. */
export function useOverlayTransition(overlay: ParsedOverlay): OverlayState {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { inFrame, outFrame, transition, transitionInFrames } = overlay;

  const motion = combineMotions(
    getEntryMotion(transition.in, frame, inFrame, transitionInFrames),
    getExitMotion(transition.out, frame, outFrame, transitionInFrames)
  );
  return {
    visible: frame >= inFrame && frame < outFrame && motion.opacity > 0,
    motion,
    title: getTypedText({
      text: overlay.title ?? "",
      transitionIn: transition.in,
      frame,
      startFrame: inFrame,
      fps,
    }),
  };
}

/** Styles that apply a motion to an element, after any transform of its own. */
export function motionStyle(
  { opacity, x, y }: Motion,
  ownTransform?: React.CSSProperties["transform"]
): React.CSSProperties {
  const movement =
    x !== 0 || y !== 0 ? `translate(${x}px, ${y}px)` : undefined;
  const transform = [ownTransform, movement].filter(Boolean).join(" ");
  return { opacity, transform: transform || undefined };
}

/** Distance of the preset positions from the edges of the video, in pixels */
const MARGIN = 80;

const PRESET_STYLES: Record<PositionPreset, React.CSSProperties> = {
  "bottom-left": { left: MARGIN, bottom: MARGIN },
  "bottom-center": {
    left: "50%",
    bottom: MARGIN,
    transform: "translateX(-50%)",
  },
  "bottom-right": { right: MARGIN, bottom: MARGIN },
  "top-left": { left: MARGIN, top: MARGIN },
  "top-center": { left: "50%", top: MARGIN, transform: "translateX(-50%)" },
  "top-right": { right: MARGIN, top: MARGIN },
  center: { left: "50%", top: "50%", transform: "translate(-50%, -50%)" },
};

/** Styles that put an element at a position and apply a motion to it. */
export function placedStyle(
  position: Position,
  motion: Motion
): React.CSSProperties {
  const place = Array.isArray(position)
    ? { left: position[0], top: position[1] }
    : PRESET_STYLES[position];
  return {
    position: "absolute",
    ...place,
    ...motionStyle(motion, place.transform),
  };
}

/**
 * Default font styles
 */
const defaultFontStyles: React.CSSProperties = {
  fontFamily: "Inter, system-ui, -apple-system, sans-serif",
  fontWeight: 500,
  letterSpacing: "-0.02em",
};

/**
 * Monospace font styles for code
 */
export const monoFontStyles: React.CSSProperties = {
  fontFamily: "JetBrains Mono, Menlo, Monaco, Consolas, monospace",
  fontWeight: 400,
  letterSpacing: "0",
};

/** The color a setting names, or the theme color it refers to. */
function resolveColor(color: string | ThemeColor, theme: Theme): string {
  return typeof color === "string" ? color : theme[color.theme];
}

/** The color behind an overlay's text: its own, or its template's. */
export function panelColor(
  overlay: Exclude<ParsedOverlay, { type: "title" }>,
  theme: Theme
): string {
  const { backgroundColor } = TEMPLATES[overlay.type].defaults;
  return resolveColor(overlay.backgroundColor ?? backgroundColor, theme);
}

/** Styles of an overlay's main text. The overlay's own `style` comes last. */
export function mainTextStyle(
  overlay: ParsedOverlay,
  theme: Theme,
  templateStyle: React.CSSProperties
): React.CSSProperties {
  return {
    ...defaultFontStyles,
    color: overlay.color ?? resolveColor(TEXT_COLOR, theme),
    ...templateStyle,
    ...overlay.style,
  };
}

/** Styles of the smaller, dimmed text beside the main text, such as a unit. */
export function secondaryTextStyle(
  overlay: ParsedOverlay,
  theme: Theme,
  templateStyle: React.CSSProperties
): React.CSSProperties {
  return {
    ...defaultFontStyles,
    fontWeight: 400,
    color: overlay.color ?? resolveColor(TEXT_COLOR, theme),
    opacity: 0.7,
    ...templateStyle,
  };
}
