import React from "react";
import { AbsoluteFill } from "remotion";
import {
  mainTextStyle,
  panelColor,
  placedStyle,
  useOverlayTransition,
  type TemplateProps,
} from "@/templates/shared";
import { TEMPLATES } from "@/templates/template-info";

const { defaults } = TEMPLATES.callout;

export const Callout: React.FC<TemplateProps<"callout">> = ({
  overlay,
  theme,
}) => {
  const { visible, motion, title } = useOverlayTransition(overlay);

  if (!visible) {
    return null;
  }

  // A callout points at something, so the preset positions do not apply to it
  const position = Array.isArray(overlay.position)
    ? overlay.position
    : defaults.position;

  const labelStyle = mainTextStyle(overlay, theme, {
    display: "inline-block",
    fontSize: overlay.fontSize ?? defaults.fontSize,
    fontWeight: 500,
    backgroundColor: panelColor(overlay, theme),
    padding: "8px 16px",
    borderRadius: 6,
    boxShadow: "0 2px 10px rgba(0, 0, 0, 0.3)",
    whiteSpace: "nowrap",
  });

  // Calculate arrow path if needed
  let arrowPath: string | null = null;
  if (overlay.arrow && overlay.arrow_target) {
    const [x, y] = position;
    const [targetX, targetY] = overlay.arrow_target;
    // Arrow starts from the label position and goes to the target
    // We'll offset the start to account for the label size
    const startX = x + 30; // Approximate center of label
    const startY = y + 20;
    arrowPath = `M ${startX} ${startY} L ${targetX} ${targetY}`;
  }

  return (
    <AbsoluteFill>
      {/* Arrow SVG layer */}
      {arrowPath && (
        <svg
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            pointerEvents: "none",
            opacity: motion.opacity,
          }}
        >
          <defs>
            <marker
              id={`arrowhead-${overlay.id ?? "default"}`}
              markerWidth="10"
              markerHeight="7"
              refX="9"
              refY="3.5"
              orient="auto"
            >
              <polygon
                points="0 0, 10 3.5, 0 7"
                fill={theme.accent}
              />
            </marker>
          </defs>
          <path
            d={arrowPath}
            stroke={theme.accent}
            strokeWidth="3"
            fill="none"
            markerEnd={`url(#arrowhead-${overlay.id ?? "default"})`}
            strokeLinecap="round"
          />
        </svg>
      )}

      {/* Label */}
      <div style={placedStyle(position, motion)}>
        <div style={labelStyle}>{title}</div>
      </div>
    </AbsoluteFill>
  );
};
