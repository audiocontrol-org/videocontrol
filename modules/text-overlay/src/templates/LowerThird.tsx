import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import type { ParsedSection } from "@/parser/parse";
import {
  mainTextStyle,
  motionStyle,
  panelColor,
  placedStyle,
  secondaryTextStyle,
  useOverlayTransition,
  type TemplateProps,
} from "@/templates/shared";
import { TEMPLATES } from "@/templates/template-info";
import { getEntryMotion, getTypedText } from "@/transitions";

const { defaults } = TEMPLATES["lower-third"];

/** Size of the lines below the first, compared with it */
const SECONDARY_RATIO = 0.6;

interface SectionProps extends TemplateProps<"lower-third"> {
  section: ParsedSection;
  /** Whether the section is the first line of the panel */
  isFirst: boolean;
}

/**
 * One line of a panel. It enters by itself, but leaves with the whole panel.
 * Its space is there from the start, so that the panel does not grow.
 */
const Section: React.FC<SectionProps> = ({
  section,
  isFirst,
  overlay,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { text, inFrame, transition, transitionInFrames } = section;

  const fontSize = overlay.fontSize ?? defaults.fontSize;
  const style: React.CSSProperties = {
    ...mainTextStyle(overlay, theme, {
      display: "block",
      position: "relative",
      fontSize: isFirst ? fontSize : fontSize * SECONDARY_RATIO,
      fontWeight: isFirst ? 600 : 400,
      lineHeight: 1.4,
      marginTop: isFirst ? 0 : 4,
    }),
    ...section.style,
    // Last, so that no style can stop the transition
    ...motionStyle(
      getEntryMotion(transition.in, frame, inFrame, transitionInFrames)
    ),
  };

  const typed = getTypedText({
    text,
    transitionIn: transition.in,
    frame,
    startFrame: inFrame,
    fps,
  });
  const untyped = text.slice(typed.length);

  return (
    <div style={style}>
      {typed}
      {untyped && <span style={{ visibility: "hidden" }}>{untyped}</span>}
    </div>
  );
};

export const LowerThird: React.FC<TemplateProps<"lower-third">> = ({
  overlay,
  theme,
}) => {
  const { visible, motion, title } = useOverlayTransition(overlay);

  if (!visible) {
    return null;
  }

  const sections = overlay.sections ?? [];
  const hasSections = sections.length > 0;
  const fontSize = overlay.fontSize ?? defaults.fontSize;

  const wrapperStyle: React.CSSProperties = {
    display: "inline-flex",
    flexDirection: "row",
    alignItems: "stretch",
    justifyContent: "flex-start",
    borderRadius: 8,
    boxShadow: "0 4px 20px rgba(0, 0, 0, 0.3)",
  };

  const accentBarStyle: React.CSSProperties = {
    width: 6,
    backgroundColor: theme.accent,
    borderRadius: "8px 0 0 8px",
  };

  const contentStyle: React.CSSProperties = {
    backgroundColor: panelColor(overlay, theme),
    padding: "16px 24px",
    borderRadius: "0 8px 8px 0",
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    justifyContent: "flex-start",
  };

  const titleStyle = mainTextStyle(overlay, theme, {
    fontSize,
    fontWeight: 600,
    lineHeight: 1.2,
    marginBottom: hasSections ? 8 : 0,
  });

  const subtitleStyle = secondaryTextStyle(overlay, theme, {
    fontSize: fontSize * SECONDARY_RATIO,
    marginTop: 4,
  });

  const lines = hasSections ? (
    <>
      {/* A heading is there from the start: only the sections are typed */}
      {overlay.title && <div style={titleStyle}>{overlay.title}</div>}
      {sections.map((section, index) => (
        <Section
          key={index}
          section={section}
          isFirst={index === 0 && !overlay.title}
          overlay={overlay}
          theme={theme}
        />
      ))}
    </>
  ) : (
    <>
      <div style={titleStyle}>{title}</div>
      {overlay.subtitle && <div style={subtitleStyle}>{overlay.subtitle}</div>}
    </>
  );

  return (
    <AbsoluteFill>
      <div style={placedStyle(overlay.position ?? defaults.position, motion)}>
        <div style={wrapperStyle}>
          <div style={accentBarStyle} />
          <div style={contentStyle}>{lines}</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
