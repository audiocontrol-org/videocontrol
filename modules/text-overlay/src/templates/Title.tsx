import React from "react";
import { AbsoluteFill } from "remotion";
import {
  mainTextStyle,
  motionStyle,
  secondaryTextStyle,
  useOverlayTransition,
  type TemplateProps,
} from "@/templates/shared";
import { TEMPLATES } from "@/templates/template-info";

const { defaults } = TEMPLATES.title;

export const Title: React.FC<TemplateProps<"title">> = ({ overlay, theme }) => {
  const { visible, motion, title } = useOverlayTransition(overlay);

  if (!visible) {
    return null;
  }

  const fontSize = overlay.fontSize ?? defaults.fontSize;

  const containerStyle: React.CSSProperties = {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    ...motionStyle(motion),
  };

  const titleStyle = mainTextStyle(overlay, theme, {
    fontSize,
    fontWeight: 700,
    textAlign: "center",
    lineHeight: 1.1,
    textShadow: "0 4px 20px rgba(0, 0, 0, 0.3)",
  });

  const subtitleStyle = secondaryTextStyle(overlay, theme, {
    fontSize: fontSize * 0.4,
    opacity: 0.8,
    marginTop: 20,
    textAlign: "center",
  });

  return (
    <AbsoluteFill style={containerStyle}>
      <div style={titleStyle}>{title}</div>
      {overlay.subtitle && <div style={subtitleStyle}>{overlay.subtitle}</div>}
    </AbsoluteFill>
  );
};
