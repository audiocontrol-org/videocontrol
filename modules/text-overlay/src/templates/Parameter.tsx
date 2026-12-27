import React from "react";
import { AbsoluteFill } from "remotion";
import {
  mainTextStyle,
  monoFontStyles,
  panelColor,
  placedStyle,
  secondaryTextStyle,
  useOverlayTransition,
  type TemplateProps,
} from "@/templates/shared";
import { TEMPLATES } from "@/templates/template-info";

const { defaults } = TEMPLATES.parameter;

/** Sizes of the label and the unit, compared with the value */
const LABEL_RATIO = 7 / 15;
const UNIT_RATIO = 0.6;

export const Parameter: React.FC<TemplateProps<"parameter">> = ({
  overlay,
  theme,
}) => {
  const { visible, motion } = useOverlayTransition(overlay);

  if (!visible) {
    return null;
  }

  const fontSize = overlay.fontSize ?? defaults.fontSize;

  const wrapperStyle: React.CSSProperties = {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    backgroundColor: panelColor(overlay, theme),
    borderRadius: 10,
    padding: "16px 24px",
    boxShadow: "0 4px 20px rgba(0, 0, 0, 0.3)",
    borderLeft: `4px solid ${theme.accent}`,
  };

  const labelStyle = secondaryTextStyle(overlay, theme, {
    fontSize: fontSize * LABEL_RATIO,
    textTransform: "uppercase",
    letterSpacing: "0.1em",
    marginBottom: 4,
  });

  const valueContainerStyle: React.CSSProperties = {
    display: "flex",
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
  };

  const valueStyle = mainTextStyle(overlay, theme, {
    ...monoFontStyles,
    fontSize,
    fontWeight: 600,
  });

  const unitStyle = secondaryTextStyle(overlay, theme, {
    fontSize: fontSize * UNIT_RATIO,
  });

  return (
    <AbsoluteFill>
      <div style={placedStyle(overlay.position ?? defaults.position, motion)}>
        <div style={wrapperStyle}>
          <div style={labelStyle}>{overlay.title ?? overlay.label}</div>
          <div style={valueContainerStyle}>
            <div style={valueStyle}>{overlay.value}</div>
            {overlay.unit && <div style={unitStyle}>{overlay.unit}</div>}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
